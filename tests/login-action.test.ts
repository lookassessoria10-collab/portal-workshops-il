import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  class RedirectSignal extends Error {
    constructor(public url: string) {
      super(`redirect:${url}`);
    }
  }
  return {
    RedirectSignal,
    signIn: vi.fn(),
    signOut: vi.fn(),
    profile: { data: null as unknown, error: null as unknown },
    update: vi.fn(),
    cookieSet: vi.fn()
  };
});

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new mocks.RedirectSignal(url);
  }
}));
vi.mock("next/headers", () => ({ cookies: async () => ({ set: mocks.cookieSet }) }));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    auth: { signInWithPassword: mocks.signIn, signOut: mocks.signOut },
    from: () => {
      const chain = {
        select: () => chain,
        eq: () => chain,
        maybeSingle: async () => mocks.profile,
        update: (values: unknown) => {
          mocks.update(values);
          return { eq: async () => ({ error: null }) };
        }
      };
      return chain;
    }
  })
}));

import { loginAction } from "@/app/actions/auth";
import { safePanelRedirect } from "@/lib/domain/safe-redirect";

function form(next?: string) {
  const data = new FormData();
  data.set("email", "Equipe@IL.com.br ");
  data.set("password", "senha-forte");
  if (next !== undefined) data.set("next", next);
  return data;
}

async function redirectOf(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    if (error instanceof mocks.RedirectSignal) return error.url;
    throw error;
  }
  throw new Error("esperava redirecionamento");
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.signIn.mockResolvedValue({ data: { user: { id: "user-1" } }, error: null });
  mocks.profile = { data: { id: "user-1", isActive: true }, error: null };
});

describe("destino seguro após o login do painel", () => {
  it.each([
    ["/painel", "/painel"],
    ["/painel/inscricoes", "/painel/inscricoes"],
    ["/painel/workshops?status=published", "/painel/workshops?status=published"],
    ["/painel#topo", "/painel#topo"]
  ])("aceita %s", (input, expected) => {
    expect(safePanelRedirect(input)).toBe(expected);
  });

  it.each([
    "//site-malicioso.com",
    "//site-malicioso.com/painel",
    "/\\site-malicioso.com",
    "/painel\\..\\..",
    "https://site-malicioso.com/painel",
    "javascript:alert(1)",
    "/painelfalso",
    "/workshops",
    "/painel/\nSet-Cookie:x=1",
    " /painel",
    "",
    undefined,
    null,
    42
  ])("recusa %s", (input) => {
    expect(safePanelRedirect(input)).toBe("/painel");
  });
});

describe("loginAction", () => {
  it("leva a equipe ao destino seguro e marca o navegador como equipe", async () => {
    expect(await redirectOf(loginAction(form("/painel/inscricoes")))).toBe("/painel/inscricoes");
    expect(mocks.signIn).toHaveBeenCalledWith({ email: "equipe@il.com.br", password: "senha-forte" });
    expect(mocks.update).toHaveBeenCalledWith({ lastLoginAt: expect.any(String) });
    expect(mocks.cookieSet).toHaveBeenCalledWith("il_aud_staff", "1", expect.objectContaining({ httpOnly: true }));
    expect(mocks.signOut).not.toHaveBeenCalled();
  });

  it("ignora destino externo (redirecionamento aberto)", async () => {
    expect(await redirectOf(loginAction(form("//site-malicioso.com")))).toBe("/painel");
    expect(await redirectOf(loginAction(form("/\\site-malicioso.com")))).toBe("/painel");
  });

  it("credenciais inválidas não consultam perfil nem marcam cookie", async () => {
    mocks.signIn.mockResolvedValue({ data: { user: null }, error: { message: "Invalid login" } });
    const url = await redirectOf(loginAction(form()));
    expect(url).toContain("/login?erro=");
    expect(mocks.cookieSet).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("conta sem perfil de equipe é desconectada e não recebe a marca de equipe", async () => {
    mocks.profile = { data: null, error: null };
    const url = await redirectOf(loginAction(form("/painel/inscricoes")));
    expect(decodeURIComponent(url)).toContain("não tem acesso ao painel");
    expect(mocks.signOut).toHaveBeenCalledOnce();
    expect(mocks.cookieSet).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("perfil inativo também é desconectado", async () => {
    mocks.profile = { data: { id: "user-1", isActive: false }, error: null };
    await redirectOf(loginAction(form()));
    expect(mocks.signOut).toHaveBeenCalledOnce();
    expect(mocks.cookieSet).not.toHaveBeenCalled();
  });
});
