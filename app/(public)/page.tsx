import Link from "next/link";
import Image from "next/image";
import { CalendarDays, Mail, MessageCircle, Search, Sparkles, UserRound } from "lucide-react";
import { PublicShell } from "@/components/public/public-shell";
import { WorkshopCard } from "@/components/public/workshop-card";
import { getPublicWorkshops } from "@/lib/supabase/queries";
import type { PublicWorkshop } from "@/lib/supabase/types";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let workshops: PublicWorkshop[] = [];
  try {
    workshops = await getPublicWorkshops();
  } catch {
    workshops = [];
  }

  return (
    <PublicShell>
      <main>
        <section className="relative overflow-hidden bg-il-black text-white">
          <Image src="/hero-workshops-il.png" alt="" fill priority className="object-cover object-center" sizes="100vw" />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,#111_0%,rgba(17,17,17,0.94)_25%,rgba(17,17,17,0.56)_58%,rgba(17,17,17,0.20)_100%)]" />
          <div className="container-page relative grid min-h-[390px] items-center py-16 lg:min-h-[470px]">
            <div className="max-w-3xl">
              <span className="mb-6 inline-flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.22em] text-il-gold">
                <Sparkles className="h-4 w-4" />
                Encontros, técnica e experiência
              </span>
              <h1 className="text-5xl font-black leading-[1.02] sm:text-6xl lg:text-7xl">
                Workshops
                <span className="block text-il-gold">IL Distribuidora</span>
              </h1>
              <p className="mt-6 max-w-xl text-xl leading-8 text-white/90">
                Encontre os próximos encontros, consulte todas as informações e faça sua inscrição.
              </p>
            </div>
          </div>
        </section>

        <section id="workshops" className="container-page scroll-mt-24 py-10">
          <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-2xl font-black">Próximos workshops</h2>
            </div>
            <Link href="/#workshops" className="font-bold text-il-black underline decoration-il-gold decoration-2 underline-offset-4">
              Ver todos
            </Link>
          </div>
          {workshops.length ? (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {workshops.map((workshop) => (
                <WorkshopCard key={workshop.id} workshop={workshop} />
              ))}
            </div>
          ) : (
            <div className="surface rounded-lg p-8 text-center">
              <Search className="mx-auto mb-3 h-8 w-8 text-il-black" />
              <h3 className="text-xl font-black">Nenhum workshop disponível no momento</h3>
              <p className="mt-2 text-neutral-600">Assim que a equipe publicar novos encontros, eles aparecerão aqui.</p>
            </div>
          )}
        </section>

        <section id="como-funciona" className="bg-white py-14">
          <div className="container-page">
            <h2 className="mb-6 text-center text-3xl font-black">Como funciona</h2>
          </div>
          <div className="container-page grid gap-5 md:grid-cols-3">
            {[
              ["1", "Escolha o workshop", "O envio do formulário registra seus dados e gera um protocolo.", <CalendarDays key="calendar" />],
              ["2", "Faça sua inscrição", "Preencha seus dados sem criar conta.", <UserRound key="user" />],
              ["3", "Aguarde a confirmação", "A equipe entra em contato pelo WhatsApp informado.", <Mail key="mail" />]
            ].map(([step, title, text, icon]) => (
              <div key={String(title)} className="flex items-center gap-5 border-r border-il-line py-4 last:border-r-0 md:justify-center">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-il-gold font-black text-il-black">{String(step)}</span>
                <span className="[&>svg]:h-9 [&>svg]:w-9">{icon}</span>
                <div>
                  <h3 className="font-black">{String(title)}</h3>
                  <p className="mt-2 text-sm leading-6 text-neutral-600">{text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="container-page py-12">
          <div className="surface rounded-lg p-8">
            <h2 className="text-2xl font-black">Perguntas frequentes</h2>
            <div className="mt-6 grid gap-4 md:grid-cols-2">
              <Faq title="A inscrição confirma minha vaga?" text="Não. A equipe fará a confirmação pelo WhatsApp informado." />
              <Faq title="Preciso criar conta?" text="Não. A inscrição pública não exige cadastro ou senha." />
              <Faq title="Como recebo a confirmação?" text="Um colaborador da IL entrará em contato pelo WhatsApp." />
              <Faq title="Os workshops são gratuitos?" text="Sim, nesta primeira versão os workshops cadastrados são gratuitos." />
            </div>
          </div>
        </section>
      </main>
    </PublicShell>
  );
}

function Faq({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-md bg-il-cream p-4">
      <div className="flex gap-2 font-black">
        <MessageCircle className="h-5 w-5 text-il-black" />
        {title}
      </div>
      <p className="mt-2 text-sm text-neutral-600">{text}</p>
    </div>
  );
}
