import { AudienceOptOutToggle } from "@/components/public/audience-tracker";
import { PublicShell } from "@/components/public/public-shell";

export const metadata = {
  title: "Política de Privacidade",
  robots: { index: true, follow: true }
};

export default function PrivacyPage() {
  return (
    <PublicShell audience={{ pageType: "privacy" }}>
      <main className="container-page max-w-4xl py-12">
        <h1 className="text-3xl font-black">Política de privacidade</h1>
        <div className="lg-panel-strong prose prose-neutral mt-6 grid max-w-none gap-3 rounded-[1.75rem] p-6 leading-7 sm:p-8">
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
        <section className="lg-panel-strong mt-6 rounded-[1.75rem] p-6 sm:p-8" aria-labelledby="medicao-audiencia">
          <h2 id="medicao-audiencia" className="text-xl font-black">Medição de audiência do portal</h2>
          <div className="mt-3 grid gap-3 text-sm leading-6 text-neutral-700">
            <p>
              Para saber quantas pessoas conhecem os workshops, o portal conta de forma agregada as
              páginas abertas, as sessões de navegação, o início do preenchimento do formulário e as
              inscrições concluídas. A medição é própria da IL, não usa serviços de publicidade e não
              cruza dados com outros sites.
            </p>
            <p>
              Usamos dois cookies técnicos: um identificador aleatório de sessão, que expira após 30
              minutos sem atividade, e um identificador aleatório do navegador, válido por até 13 meses,
              usado apenas para estimar visitantes únicos. Não registramos endereço IP, nome, telefone,
              e-mail, protocolo, respostas do formulário nem o endereço completo das páginas. Da origem
              da visita guardamos somente o domínio do site anterior e os parâmetros de campanha
              (utm_source, utm_medium e utm_campaign).
            </p>
            <p>
              Navegadores com o sinal Global Privacy Control ou &quot;Não rastrear&quot; ativo são contados
              apenas como visualização agregada, sem identificadores. Os identificadores ficam guardados
              por até 13 meses e depois são apagados; os totais agregados são mantidos para histórico.
            </p>
          </div>
          <AudienceOptOutToggle />
        </section>
      </main>
    </PublicShell>
  );
}
