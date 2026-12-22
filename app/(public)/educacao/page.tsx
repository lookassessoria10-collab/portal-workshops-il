import Link from "next/link";
import { ArrowDown } from "lucide-react";
import { Cover } from "@/components/education/cover";
import { DemoExperience } from "@/components/education/demo-experience";
import { LensField } from "@/components/education/lens-field";
import { PublicEducationShell } from "@/components/education/public-education-shell";
import { isEducationSignupOpen } from "@/lib/education/signup";
import { cn } from "@/lib/utils";

export const metadata = {
  title: "IL Educação",
  description:
    "Central de experiências educacionais da IL Distribuidora: simulações fictícias, exploração visual e desafios curtos para profissionais da estética."
};

// Mosaico dos formatos: o tamanho de cada peça acompanha o quanto o desenho precisa de espaço.
const formats = [
  { kind: "simulatedCase", title: "Casos simulados", text: "Pacientes e situações fictícias. As informações aparecem aos poucos e cada escolha muda o caminho.", span: "sm:col-span-2 lg:col-span-7", ratio: "aspect-[16/9]" },
  { kind: "anatomy", title: "Anatomia explorável", text: "Imagens em camadas, regiões clicáveis e reconhecimento sem rótulos, com material licenciado e revisado.", span: "lg:col-span-5", ratio: "aspect-[4/3] lg:aspect-auto lg:flex-1" },
  { kind: "productLab", title: "Laboratório de materiais", text: "Comparações de características físicas em bancada, sempre com fonte verificável.", span: "lg:col-span-4", ratio: "aspect-[4/3]" },
  { kind: "timeline", title: "Linha do tempo", text: "Momentos de uma situação fictícia para interpretar dados e discutir desfechos.", span: "lg:col-span-4", ratio: "aspect-[4/3]" },
  { kind: "visualChallenge", title: "Desafios visuais", text: "Atividades curtas de identificação e associação. Sem ranking público.", span: "lg:col-span-4", ratio: "aspect-[4/3]" },
  { kind: "commentedWorkshop", title: "Workshops comentados", text: "Trechos dos workshops da IL combinados com atividades para fixar o que foi visto.", span: "sm:col-span-2 lg:col-span-12", ratio: "aspect-[16/9] sm:aspect-[3/1] lg:aspect-[5/1]" }
];

const promises = [
  { title: "Continua o workshop", text: "Reveja o que viu no encontro presencial e chegue ao próximo com mais repertório." },
  { title: "Passa por revisão", text: "Cada experiência é revisada tecnicamente antes de ser publicada." },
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

      <section id="formatos" className="scroll-mt-[4.5rem] bg-edu-fog py-16 lg:py-24">
        <div className="edu-gutter">
          <h2 className="max-w-3xl text-4xl font-extrabold leading-[1.05] sm:text-5xl">Seis jeitos de estudar</h2>
          <p className="mt-4 max-w-2xl text-lg text-edu-stone">
            As primeiras experiências estão em produção e revisão técnica. Serão liberadas aos poucos, começando por um piloto com profissionais convidados.
          </p>
          <ul className="mt-10 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-12">
            {formats.map((item) => (
              <li key={item.kind} className={cn("edu-card edu-reveal flex flex-col", item.span)}>
                <Cover kind={item.kind} seed="formatos-il" wide className={cn("rounded-2xl", item.ratio)} />
                <h3 className="mt-4 text-2xl font-bold">{item.title}</h3>
                <p className="mt-1 max-w-lg text-edu-stone">{item.text}</p>
              </li>
            ))}
          </ul>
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
