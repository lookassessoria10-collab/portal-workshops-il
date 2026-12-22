import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const cookieJar = new Map<string, string>();
  return {
    cookieJar,
    cookieStore: {
      get: (name: string) => (cookieJar.has(name) ? { name, value: cookieJar.get(name)! } : undefined),
      set: vi.fn((name: string, value: string) => void cookieJar.set(name, value)),
      delete: vi.fn((arg: { name: string }) => void cookieJar.delete(arg.name))
    },
    auth: {
      getUser: vi.fn(),
      signUp: vi.fn(),
      signInWithPassword: vi.fn(),
      resetPasswordForEmail: vi.fn(),
      updateUser: vi.fn()
    },
    from: vi.fn(),
    rpc: vi.fn(),
    redirect: vi.fn((path: string) => {
      throw new Error(`REDIRECT:${path}`);
    }),
    adminClient: vi.fn()
  };
});

vi.mock("next/headers", () => ({ cookies: async () => mocks.cookieStore }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({ auth: mocks.auth, from: mocks.from, rpc: mocks.rpc }),
  createSupabaseAdminClient: mocks.adminClient
}));

import {
  completeEducationProfileAction,
  educationRecoverAction,
  educationSignInAction,
  educationSignUpAction,
  redeemEducationInvitationAction
} from "@/app/actions/education-auth";

function form(values: Record<string, string | string[]>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) {
    for (const item of Array.isArray(value) ? value : [value]) data.append(key, item);
  }
  return data;
}

// Estes testes cobrem o fluxo com o cadastro aberto; o fechamento está em education-signup-gate.
vi.stubEnv("EDUCATION_SIGNUP_ENABLED", "true");

function profileTable(existing: unknown = null) {
  const chain = {
    select: vi.fn(),
    eq: vi.fn(),
    maybeSingle: vi.fn().mockResolvedValue({ data: existing, error: null }),
    insert: vi.fn().mockResolvedValue({ error: null }),
    update: vi.fn()
  };
  chain.select.mockReturnValue(chain);
  chain.eq.mockImplementation(() => chain);
  chain.update.mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) });
  mocks.from.mockReturnValue(chain);
  return chain;
}

const user = { id: "20000000-0000-4000-8000-00000000000a", email: "aluna@exemplo.test" };
const termsId = "00000000-0000-4000-8000-0000000000aa";
const onboarding = {
  fullName: "Aluna Exemplo",
  profession: "Biomédica(o)",
  state: "BA",
  city: "Salvador",
  acceptTerms: "on",
  termsVersionIds: termsId
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.cookieJar.clear();
  mocks.auth.getUser.mockResolvedValue({ data: { user } });
  mocks.rpc.mockResolvedValue({ data: null, error: null });
});

describe("cadastro e login educacionais", () => {
  it("não revela se o e-mail já existe", async () => {
    mocks.auth.signUp.mockResolvedValueOnce({ error: null });
    const first = await educationSignUpAction(null, form({ email: "nova@exemplo.test", password: "senha-segura", passwordConfirmation: "senha-segura" }));
    mocks.auth.signUp.mockResolvedValueOnce({ error: { message: "User already registered", status: 422 } });
    const second = await educationSignUpAction(null, form({ email: "existe@exemplo.test", password: "senha-segura", passwordConfirmation: "senha-segura" }));
    expect(first).toEqual(second);
    expect(mocks.auth.signUp).toHaveBeenCalledWith(
      expect.objectContaining({ options: { emailRedirectTo: expect.stringContaining("/educacao/confirmar") } })
    );
  });

  it("cadastro não grava metadados de autorização nem toca em profiles", async () => {
    mocks.auth.signUp.mockResolvedValue({ error: null });
    await educationSignUpAction(null, form({ email: "nova@exemplo.test", password: "senha-segura", passwordConfirmation: "senha-segura" }));
    const options = mocks.auth.signUp.mock.calls[0][0].options;
    expect(options.data).toBeUndefined();
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("valida antes de chamar o Auth", async () => {
    const result = await educationSignUpAction(null, form({ email: "x", password: "1", passwordConfirmation: "2" }));
    expect(result.ok).toBe(false);
    expect(result.fieldErrors?.email).toBeTruthy();
    expect(mocks.auth.signUp).not.toHaveBeenCalled();
  });

  it("login com erro usa mensagem genérica e não define cookie de equipe", async () => {
    mocks.auth.signInWithPassword.mockResolvedValue({ error: { message: "Invalid login credentials" } });
    const result = await educationSignInAction(null, form({ email: "a@exemplo.test", password: "x" }));
    expect(result).toEqual({ ok: false, message: expect.stringContaining("inválidos") });
    expect(mocks.cookieStore.set).not.toHaveBeenCalled();
  });

  it("login bem-sucedido redireciona apenas para a área educacional", async () => {
    mocks.auth.signInWithPassword.mockResolvedValue({ error: null });
    await expect(educationSignInAction(null, form({ email: "a@exemplo.test", password: "x", next: "//malicioso.test" }))).rejects.toThrow(
      "REDIRECT:/educacao/inicio"
    );
    await expect(educationSignInAction(null, form({ email: "a@exemplo.test", password: "x", next: "/painel/inscricoes" }))).rejects.toThrow(
      "REDIRECT:/educacao/inicio"
    );
    expect(mocks.cookieStore.set).not.toHaveBeenCalled();
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("recuperação responde igual para qualquer e-mail", async () => {
    mocks.auth.resetPasswordForEmail.mockResolvedValue({ error: null });
    const result = await educationRecoverAction(null, form({ email: "qualquer@exemplo.test" }));
    expect(result.ok).toBe(true);
    expect(result.message).toContain("Se o e-mail estiver cadastrado");
  });
});

describe("perfil educacional e termos", () => {
  it("cria perfil com o id da sessão, sem status, e registra o aceite", async () => {
    const table = profileTable(null);
    await expect(completeEducationProfileAction(null, form({ ...onboarding, id: "outro-id", status: "active" }))).rejects.toThrow(
      "REDIRECT:/educacao/inicio"
    );
    expect(mocks.from).toHaveBeenCalledWith("educationProfiles");
    expect(mocks.from).not.toHaveBeenCalledWith("profiles");
    const inserted = table.insert.mock.calls[0][0];
    expect(inserted.id).toBe(user.id);
    expect(inserted).not.toHaveProperty("status");
    expect(mocks.rpc).toHaveBeenCalledWith("education_accept_terms", { p_terms_version_id: termsId });
  });

  it("exige aceite dos termos", async () => {
    profileTable(null);
    const result = await completeEducationProfileAction(null, form({ ...onboarding, acceptTerms: "" }));
    expect(result.ok).toBe(false);
    expect(result.fieldErrors?.acceptTerms).toBeTruthy();
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("aluno suspenso não reativa o perfil ao reenviar o formulário", async () => {
    const table = profileTable({ id: user.id, status: "suspended" });
    const result = await completeEducationProfileAction(null, form(onboarding));
    expect(result.ok).toBe(false);
    expect(table.update).not.toHaveBeenCalled();
    expect(table.insert).not.toHaveBeenCalled();
  });

  it("sem sessão não grava nada", async () => {
    mocks.auth.getUser.mockResolvedValue({ data: { user: null } });
    const result = await completeEducationProfileAction(null, form(onboarding));
    expect(result.ok).toBe(false);
    expect(mocks.from).not.toHaveBeenCalled();
  });
});

describe("resgate de convite", () => {
  const token = "AbCdEfGhIjKlMnOpQrStUvWxYz0123456789_-abcde";

  it("valida o formato antes de consultar o banco", async () => {
    const result = await redeemEducationInvitationAction("<script>");
    expect(result.status).toBe("invalid");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("sem sessão guarda o convite em cookie httpOnly e pede login", async () => {
    mocks.auth.getUser.mockResolvedValue({ data: { user: null } });
    const result = await redeemEducationInvitationAction(token);
    expect(result.status).toBe("unauthenticated");
    expect(mocks.cookieStore.set).toHaveBeenCalledWith("il_edu_convite", token, expect.objectContaining({ httpOnly: true, path: "/educacao" }));
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("resgata pela função do banco e limpa o convite pendente", async () => {
    mocks.cookieJar.set("il_edu_convite", token);
    mocks.rpc.mockResolvedValue({ data: { status: "ok", grantId: "g" }, error: null });
    const result = await redeemEducationInvitationAction();
    expect(mocks.rpc).toHaveBeenCalledWith("education_redeem_invitation", { p_token: token });
    expect(result.status).toBe("ok");
    expect(mocks.cookieJar.has("il_edu_convite")).toBe(false);
    expect(mocks.adminClient).not.toHaveBeenCalled();
  });

  it("falha do banco vira mensagem genérica", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { message: "boom" } });
    const result = await redeemEducationInvitationAction(token);
    expect(result.status).toBe("invalid");
    expect(result.message).not.toMatch(/boom/);
  });
});
