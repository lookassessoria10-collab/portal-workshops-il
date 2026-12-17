// Confirmação de e-mail e links de recuperação da IL Educação.
// Aceita os dois formatos do Supabase Auth:
//  * ?code=...                      (fluxo PKCE padrão do @supabase/ssr, mesmo navegador)
//  * ?token_hash=...&type=...       (modelo de e-mail personalizado; funciona entre dispositivos)
import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { safeEducationRedirect } from "@/lib/education/schemas";

const otpTypes: readonly EmailOtpType[] = ["signup", "email", "recovery", "invite", "magiclink", "email_change"];

export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const fallback = type === "recovery" ? "/educacao/nova-senha" : "/educacao/boas-vindas";
  const next = safeEducationRedirect(url.searchParams.get("next"), fallback);

  const supabase = await createSupabaseServerClient();
  let ok = false;
  if (code) {
    ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  } else if (tokenHash && type && otpTypes.includes(type)) {
    ok = !(await supabase.auth.verifyOtp({ type, token_hash: tokenHash })).error;
  }

  // clone() preserva o basePath configurado (NEXT_PUBLIC_BASE_PATH).
  const destination = ok ? next : "/educacao/entrar?erro=link";
  const [pathname, search = ""] = destination.split("?");
  const target = request.nextUrl.clone();
  target.pathname = pathname;
  target.search = search ? `?${search}` : "";
  return NextResponse.redirect(target);
}
