import Link from "next/link";
import { ArrowRight, BookOpenCheck, Compass, FlaskConical, GitBranch, Layers, Lock, MailCheck, ShieldCheck, Ticket, Timer, UserRound } from "lucide-react";
import { PublicShell } from "@/components/public/public-shell";
import { DemoExperience } from "@/components/education/demo-experience";
import { isEducationSignupOpen } from "@/lib/education/signup";

export const metadata = {
  title: "IL Educação",
  description:
    "Central de experiências educacionais da IL Distribuidora: simulações fictícias, exploração visual e desafios curtos para profissionais da estética."
};

const formats = [
  { icon: GitBranch, title: "Casos simulados", text: "Situações e pacientes fictícios, com informações reveladas aos poucos e caminhos que mudam conforme suas escolhas." },
  { icon: Layers, title: "Anatomia explorável", text: "Imagens em camadas, regiões clicáveis e exercícios de reconhecimento, com material licenciado e revisado." },
  { icon: FlaskConical, title: "Laboratório de materiais", text: "Comparações e demonstrações controladas sobre características físicas, sempre com fonte verificável." },
  { icon: Timer, title: "Linha do tempo simulada", text: "Momentos diferentes de uma situação fictícia para interpretar dados e discutir desfechos educacionais." },
  { icon: Compass, title: "Desafios visuais", text: "Atividades curtas de identificação e associação para revisar conceitos, sem ranking público." },
  { icon: BookOpenCheck, title: "Workshops comentados", text: "Trechos selecionados dos workshops da IL combinados com atividades interativas." }
];

export default function EducationLandingPage() {
  const signupOpen = isEducationSignupOpen();
  return (
    <PublicShell showExitIntent={false}>
      <main>
        <section className="container-page grid gap-10 pb-12 pt-10 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:pt-16">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-il-goldDark">IL Educação</p>
            <h1 className="mt-3 text-4xl font-black leading-[1.05] sm:text-5xl lg:text-6xl">
              Aprender explorando,
              <span className="block text-il-goldDark">entre um workshop e outro.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-il-graphite">
              Uma central de experiências educacionais da IL Distribuidora para profissionais da estética: você observa, decide
              e recebe explicações comentadas em situações fictícias, imagens interativas e desafios curtos.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a
                href="#demonstracao"
                className="focus-ring inline-flex min-h-12 items-center gap-2 rounded-full bg-il-black px-6 text-sm font-bold text-white hover:bg-il-graphite"
              >
                Experimentar agora <ArrowRight className="h-4 w-4" aria-hidden />
              </a>
              {signupOpen ? (
                <Link
                  href="/educacao/cadastro"
                  className="focus-ring inline-flex min-h-12 items-center rounded-full bg-il-gold px-6 text-sm font-bold text-il-black hover:bg-[#d4b27c]"
                >
                  Criar conta gratuita
                </Link>
              ) : (
                <span className="inline-flex min-h-12 items-center rounded-full bg-white/70 px-6 text-sm font-bold text-il-graphite ring-1 ring-il-line">
                  Cadastro em breve
                </span>
              )}
              <Link href="/educacao/entrar" className="focus-ring inline-flex min-h-12 items-center rounded-full px-5 text-sm font-bold hover:bg-white/70">
                Já tenho conta
              </Link>
            </div>
          </div>
          <div className="lg-panel lg-sheen rounded-[2rem] p-6 sm:p-8">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-il-goldDark">Para quem</p>
            <p className="mt-3 text-xl font-black leading-snug">
              Profissionais e estudantes da área da estética que participam — ou querem participar — dos workshops da IL.
            </p>
            <ul className="mt-6 grid gap-4 text-sm leading-6 text-il-graphite">
              <li className="flex gap-3">
                <span className="lg-icon h-10 w-10 shrink-0"><Compass className="h-5 w-5" aria-hidden /></span>
                <span><strong>Complementa os workshops.</strong> Revise o que viu no encontro presencial e chegue ao próximo com mais repertório.</span>
              </li>
              <li className="flex gap-3">
                <span className="lg-icon h-10 w-10 shrink-0"><ShieldCheck className="h-5 w-5" aria-hidden /></span>
                <span><strong>Conteúdo revisado.</strong> Cada experiência passa por revisão técnica antes de ser publicada.</span>
              </li>
              <li className="flex gap-3">
                <span className="lg-icon h-10 w-10 shrink-0"><Lock className="h-5 w-5" aria-hidden /></span>
                <span><strong>Seu progresso é privado.</strong> Sem ranking público e sem dados de pacientes.</span>
              </li>
            </ul>
          </div>
        </section>

        <section id="demonstracao" className="container-page scroll-mt-28 py-10">
          <div className="mb-6 max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-il-goldDark">Experimente sem cadastro</p>
            <h2 className="mt-1 text-3xl font-black">Uma experiência de dois minutos</h2>
            <p className="mt-2 text-neutral-600">{signupOpen ? "Veja como funciona a dinâmica antes de criar sua conta." : "Veja como funciona a dinâmica enquanto preparamos a abertura do cadastro."}</p>
          </div>
          <DemoExperience signupOpen={signupOpen} />
        </section>

        <section className="container-page py-12">
          <div className="mb-8 max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-il-goldDark">Formatos</p>
            <h2 className="mt-1 text-3xl font-black">O que você vai encontrar</h2>
            <p className="mt-2 text-neutral-600">
              As primeiras experiências estão em produção e revisão técnica e serão liberadas aos poucos, começando por um piloto com
              profissionais convidados.
            </p>
          </div>
          <ul className="grid gap-x-10 gap-y-8 border-t border-il-line pt-8 sm:grid-cols-2 lg:grid-cols-3">
            {formats.map((item) => (
              <li key={item.title} className="flex gap-4">
                <item.icon className="mt-1 h-6 w-6 shrink-0 text-il-goldDark" aria-hidden />
                <div>
                  <h3 className="font-black">{item.title}</h3>
                  <p className="mt-1 text-sm leading-6 text-neutral-600">{item.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="container-page py-6">
          <div className="rounded-[2rem] bg-il-black p-6 text-white sm:p-10">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-il-gold">Como funciona o acesso</p>
            <h2 className="mt-1 text-3xl font-black">Três caminhos, uma conta</h2>
            <ol className="mt-8 grid gap-6 md:grid-cols-3">
              {[
                { icon: UserRound, title: "Conta gratuita", text: signupOpen ? "Cadastre-se com e-mail e senha e acesse a demonstração e os conteúdos gratuitos publicados." : "Em breve, você poderá se cadastrar com e-mail e senha para acessar os conteúdos gratuitos publicados." },
                { icon: Ticket, title: "Convite de workshop", text: "Participantes podem receber da equipe da IL um convite individual com acesso temporário a conteúdos selecionados." },
                { icon: MailCheck, title: "Identidade confirmada", text: "Confirmamos o seu e-mail e o convite recebido. Nenhuma conta é vinculada automaticamente por nome ou telefone." }
              ].map((item, index) => (
                <li key={item.title} className="rounded-[1.25rem] bg-white/[0.06] p-5 ring-1 ring-white/10">
                  <div className="flex items-center gap-3">
                    <span className="grid h-9 w-9 place-items-center rounded-full bg-il-gold text-sm font-black text-il-black">{index + 1}</span>
                    <item.icon className="h-5 w-5 text-il-gold" aria-hidden />
                  </div>
                  <h3 className="mt-4 text-lg font-black">{item.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-neutral-300">{item.text}</p>
                </li>
              ))}
            </ol>
            <p className="mt-8 max-w-3xl text-sm leading-6 text-neutral-300">
              Gratuito: a demonstração desta página e as experiências marcadas como gratuitas. Conteúdos exclusivos podem ser
              liberados por convite ou, no futuro, por assinatura — não há cobrança nesta fase.
            </p>
          </div>
        </section>

        <section className="container-page py-10">
          <div className="lg-panel rounded-[1.5rem] p-6 text-sm leading-6 text-il-graphite">
            <strong className="text-il-black">Importante.</strong> A IL Educação é um ambiente exclusivamente educacional. Simulações usam
            situações e pacientes fictícios e não substituem formação prática supervisionada, avaliação profissional, diagnóstico ou
            prescrição. Não envie dados ou imagens de pacientes reais. Leia os{" "}
            <Link href="/educacao/termos" className="focus-ring rounded font-semibold underline underline-offset-4">termos de uso</Link> e o{" "}
            <Link href="/educacao/privacidade" className="focus-ring rounded font-semibold underline underline-offset-4">aviso de privacidade</Link>.
          </div>
        </section>
      </main>
    </PublicShell>
  );
}
