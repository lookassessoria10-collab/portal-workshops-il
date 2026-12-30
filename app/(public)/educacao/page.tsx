import Link from "next/link";
import { ArrowDown } from "lucide-react";
import { DemoExperience } from "@/components/education/demo-experience";
import { FormatMosaic } from "@/components/education/format-mosaic";
import { LensField } from "@/components/education/lens-field";
import { PublicEducationShell } from "@/components/education/public-education-shell";
import { isEducationSignupOpen } from "@/lib/education/signup";
import { cn } from "@/lib/utils";

export const metadata = {
  title: "IL Educação",
  description:
    "Central de experiências educacionais da IL Distribuidora: simulações fictícias, exploração visual e desafios curtos para profissionais da estética."
};

const promises = [
  { title: "Continua o workshop", text: "Reveja o que viu no encontro presencial e chegue ao próximo com mais repertório." },
  { title: "Feito para a prática", text: "Situações fictícias e desafios curtos, pensados para a rotina de quem trabalha com estética." },
  { title: "Fica só com você", text: "Seu progresso é privado: sem ranking público e sem dados de pacientes." }
];

export default function EducationLandingPage() {
  const signupOpen = isEducationSignupOpen();
  const access = [
    { title: "Conta gratuita", text: signupOpen ? "Cadastre-se com e-mail e senha para acessar os conteúdos gratuitos publicados." : "Em breve, você poderá se cadastrar com e-mail e senha para acessar os conteúdos gratuitos publicados." },
    { title: "Convite de workshop", text: "Participantes podem receber da equipe da IL um convite individual, com acesso temporário a conteúdos selecionados." },
    { title: "Identidade confirmada", text: "Confirmamos o seu e-mail e o convite recebido. Nenhuma conta é vinculada automaticamente por nome ou telefone." }
  ];
  return (
    <PublicEducationShell trackAudience>
      <div className="[container-type:inline-size]">
      <section className="grid lg:min-h-[min(44rem,calc(100dvh-4.5rem))] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.12fr)]">
        <div className="flex flex-col justify-center px-5 py-12 sm:py-16 lg:py-12 lg:pl-[max(2.5rem,calc((100cqw-82rem)/2+2.5rem))] lg:pr-14">
          <h1 className="text-[clamp(2.75rem,6.2vw,5.25rem)] font-extrabold leading-[0.98] !tracking-[-0.04em]">Treine o olhar antes de decidir.</h1>
          <p className="mt-6 max-w-lg text-lg text-edu-stone">
            Experiências interativas para profissionais da estética: você observa, decide e recebe a explicação de cada escolha, em situações fictícias e desafios curtos.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            {signupOpen && <Link href="/educacao/cadastro" className="focus-ring edu-btn edu-btn-red">Criar conta gratuita</Link>}
            <a href="#demonstracao" className={cn("focus-ring edu-btn", signupOpen ? "edu-btn-line" : "edu-btn-red")}>Fazer a demonstração <ArrowDown className="h-5 w-5" aria-hidden /></a>
          </div>
          {!signupOpen && <p className="mt-5 text-[0.9375rem] text-edu-stone"><strong className="text-edu-ink">Cadastro em breve.</strong> A demonstração já está aberta, sem conta.</p>}
        </div>
        <LensField className="h-[30rem] sm:h-[34rem] lg:h-auto">
          <a href="#demonstracao" className="focus-ring edu-btn edu-btn-red">Seguir para a demonstração</a>
        </LensField>
      </section>
      </div>

      <section id="demonstracao" className="scroll-mt-[4.5rem] border-t border-edu-line py-16 lg:py-24">
        <div className="edu-gutter">
          <h2 className="max-w-3xl text-4xl font-extrabold leading-[1.05] sm:text-5xl">Uma aula de dois minutos, do começo ao fim</h2>
          <p className="mt-4 max-w-2xl text-lg text-edu-stone">
            {signupOpen ? "É assim que se estuda aqui. Faça antes de criar sua conta." : "É assim que se estuda aqui. Faça enquanto preparamos a abertura do cadastro."}
          </p>
          <div className="mt-10"><DemoExperience signupOpen={signupOpen} /></div>
        </div>
      </section>

      <section id="formatos" className="scroll-mt-[4.5rem] bg-[#fbfaf8] py-16 lg:py-24">
        <div className="edu-gutter">
          <div className="flex items-end justify-between gap-8">
            <h2 className="max-w-3xl text-4xl font-extrabold leading-[1.05] sm:text-5xl">Seis jeitos de estudar</h2>
            <p className="hidden items-center gap-6 pb-1 text-lg font-bold lg:flex"><span className="h-0.5 w-14 bg-[#c9a46a]" aria-hidden />IL Educação</p>
          </div>
          <p className="mt-4 max-w-2xl text-lg text-edu-stone">
            As primeiras experiências estão em produção. Serão liberadas aos poucos, começando por um piloto com profissionais convidados.
          </p>
          <FormatMosaic />
        </div>
      </section>

      <section className="py-16 lg:py-24">
        <ul className="edu-gutter grid gap-10 md:grid-cols-3 md:gap-12">
          {promises.map((item) => (
            <li key={item.title}>
              <h2 className="text-3xl font-extrabold leading-tight">{item.title}</h2>
              <p className="mt-3 text-lg text-edu-stone">{item.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section id="acesso" className="edu-dark scroll-mt-[4.5rem] bg-edu-red py-16 text-white lg:py-24">
        <div className="edu-gutter grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:gap-16">
          <div>
            <h2 className="text-4xl font-extrabold leading-[1.05] sm:text-5xl">Uma conta, sem cobrança nesta fase</h2>
            <p className="mt-5 max-w-md text-lg">
              A demonstração e as experiências marcadas como gratuitas são abertas. Conteúdos exclusivos podem ser liberados por convite ou, no futuro, por assinatura.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              {signupOpen && <Link href="/educacao/cadastro" className="focus-ring edu-btn hover:!bg-edu-ink">Criar conta gratuita</Link>}
              <Link href="/educacao/entrar" className="focus-ring edu-btn edu-btn-line hover:!bg-edu-ink">Já tenho conta</Link>
            </div>
          </div>
          <dl className="divide-y divide-white/40 border-y border-white/40">
            {access.map((item) => (
              <div key={item.title} className="grid gap-1 py-6 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-6">
                <dt className="text-xl font-bold">{item.title}</dt>
                <dd className="text-[1.0625rem]">{item.text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="edu-gutter py-12">
        <p className="max-w-4xl text-[0.9375rem] text-edu-stone">
          <strong className="text-edu-ink">Importante.</strong> A IL Educação é um ambiente exclusivamente educacional. Simulações usam situações e pacientes fictícios e não substituem
          formação prática supervisionada, avaliação profissional, diagnóstico ou prescrição. Não envie dados ou imagens de pacientes reais. Leia os{" "}
          <Link href="/educacao/termos" className="focus-ring rounded font-semibold text-edu-ink underline underline-offset-4">termos de uso</Link> e o{" "}
          <Link href="/educacao/privacidade" className="focus-ring rounded font-semibold text-edu-ink underline underline-offset-4">aviso de privacidade</Link>.
        </p>
      </section>
    </PublicEducationShell>
  );
}
