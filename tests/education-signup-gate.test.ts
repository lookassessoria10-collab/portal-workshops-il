import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const signUp = vi.hoisted(() => vi.fn());
vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: async () => ({ auth: { signUp } }) }));

import { educationSignUpAction } from "@/app/actions/education-auth";
import { isEducationSignupOpen, signupClosedMessage } from "@/lib/education/signup";

function validForm() {
  const data = new FormData();
  data.set("email", "nova@exemplo.test");
  data.set("password", "senha-segura");
  data.set("passwordConfirmation", "senha-segura");
  return data;
}

describe("abertura do cadastro educacional", () => {
  beforeEach(() => signUp.mockReset().mockResolvedValue({ error: null }));
  afterEach(() => vi.unstubAllEnvs());

  it("fica fechado sem a variável ou com qualquer valor diferente de true", () => {
    for (const value of [undefined, "", "false", "1", "sim"]) expect(isEducationSignupOpen({ EDUCATION_SIGNUP_ENABLED: value })).toBe(false);
    expect(isEducationSignupOpen({ EDUCATION_SIGNUP_ENABLED: " TRUE " })).toBe(true);
  });

  it("fechado: a ação recusa no servidor sem criar conta", async () => {
    vi.stubEnv("EDUCATION_SIGNUP_ENABLED", "");
    expect(await educationSignUpAction(null, validForm())).toEqual({ ok: false, message: signupClosedMessage });
    expect(signUp).not.toHaveBeenCalled();
  });

  it("aberto: a ação cria a conta", async () => {
    vi.stubEnv("EDUCATION_SIGNUP_ENABLED", "true");
    expect((await educationSignUpAction(null, validForm())).ok).toBe(true);
    expect(signUp).toHaveBeenCalledOnce();
  });
});
