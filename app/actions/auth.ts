"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { STAFF_COOKIE_MAX_AGE_SECONDS, audienceCookieNames } from "@/lib/audience/config";
import { safePanelRedirect } from "@/lib/domain/safe-redirect";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const INVALID_LOGIN_MESSAGE = "E-mail ou senha inválidos.";
const NO_PANEL_ACCESS_MESSAGE = "Esta conta não tem acesso ao painel. Fale com um administrador.";

export async function loginAction(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "").trim();
  const next = safePanelRedirect(formData.get("next"));
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) redirect(`/login?erro=${encodeURIComponent(INVALID_LOGIN_MESSAGE)}`);

  // Só a equipe (perfil ativo em `profiles`) entra no painel. Outras contas do Supabase Auth
  // (ex.: alunos da área educacional) são desconectadas e não recebem a marca de equipe.
  const { data: profile } = await supabase
    .from("profiles")
    .select("id,isActive")
    .eq("id", data.user.id)
    .maybeSingle();
  if (!profile || !profile.isActive) {
    await supabase.auth.signOut();
    redirect(`/login?erro=${encodeURIComponent(NO_PANEL_ACCESS_MESSAGE)}`);
  }

  await supabase.from("profiles").update({ lastLoginAt: new Date().toISOString() }).eq("id", profile.id);
  // Marca o navegador da equipe para não entrar na audiência pública, mesmo após sair do painel.
  try {
    (await cookies()).set(audienceCookieNames.staff, "1", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: STAFF_COOKIE_MAX_AGE_SECONDS
    });
  } catch {
    // Sem impacto no login.
  }
  redirect(next);
}

export async function logoutAction() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function recoverPasswordAction(formData: FormData) {
  const email = String(formData.get("email") ?? "");
  const supabase = await createSupabaseServerClient();
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"}/login`
  });
  redirect("/login?aviso=Se o e-mail estiver cadastrado, enviaremos as instruções de recuperação.");
}
