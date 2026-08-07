import { PublicShell } from "@/components/public/public-shell";

export const metadata = {
  title: "Política de Privacidade",
  robots: { index: true, follow: true }
};

export default function PrivacyPage() {
  return (
    <PublicShell>
      <main className="container-page max-w-4xl py-12">
        <h1 className="text-3xl font-black">Política de privacidade</h1>
        <div className="prose prose-neutral mt-6 max-w-none rounded-lg border border-il-line bg-white p-6">
          <p>
            A IL Distribuidora utiliza os dados informados nos formulários de workshops para registrar
            inscrições, confirmar participação pelo WhatsApp, organizar presença e manter histórico
            operacional do evento.
          </p>
          <p>
            O aceite da política é necessário para a inscrição. A autorização para comunicações
            promocionais é opcional e separada. CPF e data de nascimento permanecem desativados por
            padrão e devem ser usados apenas quando houver finalidade legítima.
          </p>
          <p>
            Solicitações de correção, anonimização ou dúvidas sobre tratamento de dados devem ser
            direcionadas aos canais oficiais cadastrados pela IL.
          </p>
        </div>
      </main>
    </PublicShell>
  );
}
