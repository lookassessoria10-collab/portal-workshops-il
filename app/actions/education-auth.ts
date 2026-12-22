"use server";

// Autenticação e perfil da IL Educação. Mesmo Supabase Auth do portal, porém:
//  * não grava nem lê "profiles" (usuários internos);
//  * não marca o cookie de equipe da audiência;
//  * mensagens genéricas para não revelar se um e-mail está cadastrado;
//  * autorização sempre por tabelas com RLS, nunca por user_metadata.
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  educationNewPasswordSchema,
  educationOnboardingSchema,
  educationRecoverySchema,
  educationSignInSchema,
  educationSignUpSchema,
  safeEducationRedirect,
  studyPreferencesSchema
} from "@/lib/education/schemas";
import { isEducationSignupOpen, signupClosedMessage } from "@/lib/education/signup";
import { normalizeInvitationToken, parseRedeemResult, redeemMessages, type RedeemStatus } from "@/lib/education/invitations";

export type EducationFormState = { ok: boolean; message: string; fieldErrors?: Record<string, string> };

const PENDING_INVITE_COOKIE = "il_edu_convite";
const PENDING_INVITE_MAX_AGE = 60 * 60; // 1 hora

function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

function fieldErrors(issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>) {
  const result: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "form");
    result[key] ??= issue.message;
  }
  return result;
}

const genericSignUpMessage =
  "Se este e-mail puder ser usado, enviaremos um link de confirmação. Abra o link para ativar sua conta.";
const genericRecoveryMessage = "Se o e-mail estiver cadastrado, enviaremos as instruções de recuperação.";

export async function educationSignUpAction(_prev: EducationFormState | null, formData: FormData): Promise<EducationFormState> {
  if (!isEducationSignupOpen()) return { ok: false, message: signupClosedMessage };
  const parsed = educationSignUpSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    passwordConfirmation: formData.get("passwordConfirmation")
  });
  if (!parsed.success) return { ok: false, message: "Revise os campos destacados.", fieldErrors: fieldErrors(parsed.error.issues) };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: { emailRedirectTo: `${siteUrl()}/educacao/confirmar?next=${encodeURIComponent("/educacao/boas-vindas")}` }
  });
  // Erros de "usuário já existe" não são revelados. Erros de senha fraca são do próprio usuário.
  if (error && /password/i.test(error.message)) {
    return { ok: false, message: "Escolha uma senha mais forte.", fieldErrors: { password: "Senha considerada fraca." } };
  }
  if (error && error.status === 429) return { ok: false, message: "Muitas tentativas. Aguarde alguns minutos." };
  return { ok: true, message: genericSignUpMessage };
}

export async function educationSignInAction(_prev: EducationFormState | null, formData: FormData): Promise<EducationFormState> {
  const parsed = educationSignInSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) return { ok: false, message: "Informe e-mail e senha." };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { ok: false, message: "E-mail ou senha inválidos, ou e-mail ainda não confirmado." };
  const pending = (await cookies()).get(PENDING_INVITE_COOKIE)?.value;
  redirect(pending ? "/educacao/convite" : safeEducationRedirect(formData.get("next")));
}

export async function educationRecoverAction(_prev: EducationFormState | null, formData: FormData): Promise<EducationFormState> {
  const parsed = educationRecoverySchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) return { ok: false, message: "Informe um e-mail válido." };
  const supabase = await createSupabaseServerClient();
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${siteUrl()}/educacao/confirmar?next=${encodeURIComponent("/educacao/nova-senha")}`
  });
  return { ok: true, message: genericRecoveryMessage };
}

export async function educationUpdatePasswordAction(_prev: EducationFormState | null, formData: FormData): Promise<EducationFormState> {
  const parsed = educationNewPasswordSchema.safeParse({
    password: formData.get("password"),
    passwordConfirmation: formData.get("passwordConfirmation")
  });
  if (!parsed.success) return { ok: false, message: "Revise os campos destacados.", fieldErrors: fieldErrors(parsed.error.issues) };
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { ok: false, message: "O link de recuperação expirou. Solicite um novo." };
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { ok: false, message: "Não foi possível atualizar a senha. Tente outra senha." };
  return { ok: true, message: "Senha atualizada." };
}

export async function educationSignOutAction() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/educacao");
}

function readOnboarding(formData: FormData) {
  return {
    fullName: formData.get("fullName"),
    profession: formData.get("profession"),
    state: formData.get("state") ?? "",
    city: formData.get("city") ?? "",
    preferences: {
      interestCategoryIds: formData.getAll("interestCategoryIds").map(String),
      preferredFormats: formData.getAll("preferredFormats").map(String),
      weeklyGoalMinutes: null
    },
    marketingOptIn: formData.get("marketingOptIn") === "on",
    acceptTerms: formData.get("acceptTerms") === "on",
    termsVersionIds: formData.getAll("termsVersionIds").map(String)
  };
}

/** Cria ou atualiza o perfil educacional do usuário autenticado e registra o aceite dos termos. */
export async function completeEducationProfileAction(_prev: EducationFormState | null, formData: FormData): Promise<EducationFormState> {
  const parsed = educationOnboardingSchema.safeParse(readOnboarding(formData));
  if (!parsed.success) return { ok: false, message: "Revise os campos destacados.", fieldErrors: fieldErrors(parsed.error.issues) };

  const supabase = await createSupabaseServerClient();
  const { data: userData } = await supabase.auth.getUser();
  const user = userData.user;
  if (!user) return { ok: false, message: "Sua sessão expirou. Entre novamente." };

  const values = parsed.data;
  const row = {
    fullName: values.fullName,
    profession: values.profession,
    state: values.state,
    city: values.city,
    preferences: values.preferences,
    marketingOptInAt: values.marketingOptIn ? new Date().toISOString() : null
  };

  const { data: existing } = await supabase.from("educationProfiles").select("id,status").eq("id", user.id).maybeSingle();
  if (existing && (existing as { status: string }).status !== "active") {
    return { ok: false, message: "Seu acesso educacional está suspenso. Fale com a equipe da IL." };
  }
  // O id vem da sessão validada; status não é enviado (o banco não permite ao aluno defini-lo).
  const write = existing
    ? await supabase.from("educationProfiles").update(row).eq("id", user.id)
    : await supabase.from("educationProfiles").insert({ id: user.id, ...row });
  if (write.error) return { ok: false, message: "Não foi possível salvar seu perfil. Tente novamente." };

  for (const termsVersionId of values.termsVersionIds) {
    const { error } = await supabase.rpc("education_accept_terms", { p_terms_version_id: termsVersionId });
    if (error) return { ok: false, message: "A versão dos termos mudou. Recarregue a página e aceite novamente." };
  }

  const pending = (await cookies()).get(PENDING_INVITE_COOKIE)?.value;
  redirect(pending ? "/educacao/convite" : "/educacao/inicio");
}

export async function updateStudyPreferencesAction(_prev: EducationFormState | null, formData: FormData): Promise<EducationFormState> {
  const parsed = studyPreferencesSchema.safeParse({
    interestCategoryIds: formData.getAll("interestCategoryIds").map(String),
    preferredFormats: formData.getAll("preferredFormats").map(String),
    weeklyGoalMinutes: formData.get("weeklyGoalMinutes") ? Number(formData.get("weeklyGoalMinutes")) : null
  });
  if (!parsed.success) return { ok: false, message: "Preferências inválidas." };
  const supabase = await createSupabaseServerClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return { ok: false, message: "Sua sessão expirou. Entre novamente." };
  const { error } = await supabase.from("educationProfiles").update({ preferences: parsed.data }).eq("id", userData.user.id);
  if (error) return { ok: false, message: "Não foi possível salvar as preferências." };
  return { ok: true, message: "Preferências salvas." };
}

export async function requestEducationAccountDeletionAction(): Promise<EducationFormState> {
  const supabase = await createSupabaseServerClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return { ok: false, message: "Sua sessão expirou. Entre novamente." };
  const { error } = await supabase.rpc("education_request_account_deletion");
  if (error) return { ok: false, message: "Não foi possível registrar o pedido. Tente novamente." };
  return { ok: true, message: "Pedido de exclusão registrado. A equipe da IL dará andamento conforme a política de retenção." };
}

/** Guarda o token (em cookie httpOnly de curta duração) enquanto a pessoa entra ou se cadastra. */
export async function rememberPendingInvitation(rawToken: unknown) {
  const token = normalizeInvitationToken(rawToken);
  if (!token) return false;
  (await cookies()).set(PENDING_INVITE_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/educacao",
    maxAge: PENDING_INVITE_MAX_AGE
  });
  return true;
}

/** Resgata o convite informado ou o pendente em cookie. Toda a validação ocorre no banco. */
export async function redeemEducationInvitationAction(rawToken?: unknown): Promise<{ status: RedeemStatus; message: string }> {
  const store = await cookies();
  const token = normalizeInvitationToken(rawToken ?? store.get(PENDING_INVITE_COOKIE)?.value);
  if (!token) return { status: "invalid", message: redeemMessages.invalid };

  const supabase = await createSupabaseServerClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) {
    await rememberPendingInvitation(token);
    return { status: "unauthenticated", message: redeemMessages.unauthenticated };
  }
  const { data, error } = await supabase.rpc("education_redeem_invitation", { p_token: token });
  const status = error ? "invalid" : parseRedeemResult(data);
  if (status === "profileRequired") await rememberPendingInvitation(token);
  else store.delete({ name: PENDING_INVITE_COOKIE, path: "/educacao" });
  return { status, message: redeemMessages[status] };
}
