"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { STAFF_COOKIE_MAX_AGE_SECONDS, audienceCookieNames } from "@/lib/audience/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function loginAction(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "").trim();
  const next = String(formData.get("next") ?? "/painel");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) redirect(`/login?erro=${encodeURIComponent("E-mail ou senha inválidos.")}`);
  await supabase.from("profiles").update({ lastLoginAt: new Date().toISOString() }).eq("email", email.toLowerCase());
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
  redirect(next.startsWith("/") ? next : "/painel");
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
