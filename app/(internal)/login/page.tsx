import Image from "next/image";
import { loginAction, recoverPasswordAction } from "@/app/actions/auth";
import { safePanelRedirect } from "@/lib/domain/safe-redirect";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";

export const metadata = {
  title: "Login",
  robots: { index: false, follow: false }
};

export default async function LoginPage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const params = await searchParams;
  return (
    <main className="relative isolate grid min-h-screen place-items-center p-4">
      <div aria-hidden className="lg-ambient" />
      <section className="lg-panel lg-sheen w-full max-w-md rounded-[2rem] p-6 sm:p-8">
        <div className="mb-6 flex items-center gap-3 font-black">
          <Image src="/il-logo-black.png" alt="" width={454} height={566} priority className="h-10 w-auto" />
          <span className="text-xl uppercase">IL Distribuidora</span>
        </div>
        {params.erro && <div className="mb-4 rounded-2xl bg-white/80 p-3 text-sm font-semibold text-il-black ring-1 ring-white">{params.erro}</div>}
        {params.aviso && <div className="mb-4 rounded-2xl bg-white/80 p-3 text-sm font-semibold text-il-black ring-1 ring-white">{params.aviso}</div>}
        <form action={loginAction} className="grid gap-4">
          <input type="hidden" name="next" value={safePanelRedirect(params.next)} />
          <Field label="E-mail">
            <Input name="email" type="email" required autoComplete="email" />
          </Field>
          <Field label="Senha">
            <Input name="password" type="password" required autoComplete="current-password" />
          </Field>
          <Button type="submit">Entrar</Button>
        </form>
        <form action={recoverPasswordAction} className="mt-6 border-t border-white/80 pt-5">
          <p className="mb-3 text-sm text-neutral-600">Informe o e-mail acima para receber recuperação de senha.</p>
          <Field label="E-mail de recuperação">
            <Input name="email" type="email" required />
          </Field>
          <Button type="submit" variant="secondary" className="mt-3 w-full">Recuperar senha</Button>
        </form>
      </section>
    </main>
  );
}
