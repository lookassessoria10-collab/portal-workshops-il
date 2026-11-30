"use client";

import { CalendarDays, Hand, PenLine, Sparkles, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

// Despedida criativa do portal.
// - Computador: quando o mouse sai pela parte de cima da janela (rumo às abas ou ao X), abre
//   um diálogo de vidro perguntando se a pessoa já se inscreveu. Navegadores não permitem
//   mensagem própria ao fechar a aba; por isso a "intenção de saída" é o gatilho.
// - Trocar de aba: o título da aba vira um recado; ao voltar, uma mensagem curta dá boas-vindas.
// Frequência: no máximo uma vez por sessão e nunca de novo por 3 dias depois de fechado.
// Nada pessoal é guardado: só marcações de data no próprio navegador.

const storageKeys = {
  registeredAt: "il_registered_at",
  dismissedAt: "il_exit_dismissed_at",
  shownInSession: "il_exit_shown",
  returnShownInSession: "il_return_shown",
  formStarted: "il_form_started"
} as const;

const DAY = 24 * 60 * 60 * 1000;
const MIN_TIME_ON_PAGE_MS = 6000;
const AWAY_BEFORE_WELCOME_MS = 15000;

export type ExitContext = {
  workshopTitle: string;
  workshopDate: string;
  registerHref: string | null;
  onRegistrationForm?: boolean;
};

type Variant = "registered" | "started" | "workshop" | "general";

function read(storage: "local" | "session", key: string) {
  try {
    return (storage === "local" ? window.localStorage : window.sessionStorage).getItem(key);
  } catch {
    return null;
  }
}

function write(storage: "local" | "session", key: string, value: string | null) {
  try {
    const target = storage === "local" ? window.localStorage : window.sessionStorage;
    if (value === null) target.removeItem(key);
    else target.setItem(key, value);
  } catch {
    // Armazenamento bloqueado: a dinâmica apenas não se repete de forma controlada.
  }
}

function recently(timestamp: string | null, windowMs: number) {
  const value = Number(timestamp);
  return Number.isFinite(value) && value > 0 && Date.now() - value < windowMs;
}

type StartedForm = { workshopTitle: string; href: string };

function readStartedForm(): StartedForm | null {
  try {
    const raw = read("session", storageKeys.formStarted);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StartedForm;
    return typeof parsed.workshopTitle === "string" && typeof parsed.href === "string" && parsed.href.startsWith("/") ? parsed : null;
  } catch {
    return null;
  }
}

// Chamado pelo formulário na primeira interação (só o título e o caminho, nenhum dado digitado).
export function markFormStarted(info: StartedForm) {
  write("session", storageKeys.formStarted, JSON.stringify(info));
}

// Tela de protocolo: lembra que a pessoa já se inscreveu (para a despedida virar "até breve").
export function RegistrationRemembered() {
  useEffect(() => {
    write("local", storageKeys.registeredAt, String(Date.now()));
    write("session", storageKeys.formStarted, null);
  }, []);
  return null;
}

function currentVariant(context?: ExitContext): { variant: Variant; started: StartedForm | null } {
  if (recently(read("local", storageKeys.registeredAt), 2 * DAY)) return { variant: "registered", started: null };
  const started = readStartedForm();
  if (started) return { variant: "started", started };
  return { variant: context ? "workshop" : "general", started: null };
}

const tabTitles: Record<Variant, string> = {
  registered: "👋 Até breve! · IL Distribuidora",
  started: "✍️ Sua inscrição está esperando…",
  workshop: "👀 Volta logo! Sua vaga te espera",
  general: "👀 Volta logo! Tem workshop te esperando"
};

export function ExitIntent({ context }: { context?: ExitContext }) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [state, setState] = useState<{ variant: Variant; started: StartedForm | null } | null>(null);
  const [farewell, setFarewell] = useState(false);
  const [welcome, setWelcome] = useState<string | null>(null);
  const loadedAt = useRef(0);

  const open = useCallback(() => {
    if (dialogRef.current?.open) return;
    if (read("session", storageKeys.shownInSession)) return;
    if (recently(read("local", storageKeys.dismissedAt), 3 * DAY)) return;
    write("session", storageKeys.shownInSession, "1");
    setFarewell(false);
    setState(currentVariant(context));
  }, [context]);

  useEffect(() => {
    if (state && dialogRef.current && !dialogRef.current.open) {
      try {
        dialogRef.current.showModal();
      } catch {
        // Diálogo indisponível: segue sem a despedida.
      }
    }
  }, [state]);

  // Intenção de saída no computador: o cursor deixa a página pelo topo.
  useEffect(() => {
    loadedAt.current = Date.now();
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (!finePointer) return;
    const onMouseOut = (event: MouseEvent) => {
      if (event.relatedTarget || event.clientY > 0) return;
      if (Date.now() - loadedAt.current < MIN_TIME_ON_PAGE_MS) return;
      open();
    };
    document.addEventListener("mouseout", onMouseOut);
    return () => document.removeEventListener("mouseout", onMouseOut);
  }, [open]);

  // Troca de aba: recado no título e boas-vindas na volta.
  useEffect(() => {
    let originalTitle = document.title;
    let hiddenAt = 0;
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        originalTitle = document.title;
        hiddenAt = Date.now();
        document.title = tabTitles[currentVariant(context).variant];
        return;
      }
      document.title = originalTitle;
      const away = hiddenAt ? Date.now() - hiddenAt : 0;
      hiddenAt = 0;
      if (away < AWAY_BEFORE_WELCOME_MS || dialogRef.current?.open) return;
      if (read("session", storageKeys.returnShownInSession)) return;
      const { variant } = currentVariant(context);
      if (variant === "registered") return;
      write("session", storageKeys.returnShownInSession, "1");
      setWelcome(variant === "started" ? "Sua inscrição continua aqui, do jeitinho que você deixou." : "Ainda dá tempo de garantir sua vaga nos próximos encontros.");
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      if (document.visibilityState === "visible") document.title = originalTitle;
    };
  }, [context]);

  useEffect(() => {
    if (!welcome) return;
    const timer = window.setTimeout(() => setWelcome(null), 7000);
    return () => window.clearTimeout(timer);
  }, [welcome]);

  function close() {
    write("local", storageKeys.dismissedAt, String(Date.now()));
    dialogRef.current?.close();
  }

  function sayGoodbye() {
    write("local", storageKeys.registeredAt, String(Date.now()));
    setFarewell(true);
    window.setTimeout(() => {
      if (dialogRef.current?.open) close();
    }, 3500);
  }

  const variant = farewell ? "registered" : state?.variant;

  return (
    <>
      <dialog
        ref={dialogRef}
        aria-labelledby="exit-intent-title"
        onClose={() => setState(null)}
        onClick={(event) => {
          if (event.target === dialogRef.current) close();
        }}
        className="m-auto w-[min(92vw,30rem)] overflow-visible bg-transparent p-0 text-il-black backdrop:bg-black/45 backdrop:backdrop-blur-[2px]"
      >
        {state && variant && (
          <div className="lg-panel-strong lg-sheen relative rounded-[2rem] p-6 sm:p-8">
            <button
              type="button"
              onClick={close}
              className="focus-ring absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-white/70 ring-1 ring-white transition-colors duration-200 hover:bg-white motion-reduce:transition-none"
              aria-label="Fechar"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
            <span className="lg-icon h-14 w-14">
              {variant === "registered" ? (
                <Hand className="h-6 w-6 text-il-goldDark" aria-hidden />
              ) : variant === "started" ? (
                <PenLine className="h-6 w-6 text-il-goldDark" aria-hidden />
              ) : (
                <Sparkles className="h-6 w-6 text-il-goldDark" aria-hidden />
              )}
            </span>

            {variant === "registered" && (
              <>
                <p className="mt-5 text-xs font-bold uppercase tracking-[0.2em] text-il-goldDark">{farewell ? "Combinado" : "Inscrição recebida"}</p>
                <h2 id="exit-intent-title" className="mt-1 text-3xl font-black leading-tight">Até breve! 👋</h2>
                <p className="mt-3 leading-7 text-neutral-700">
                  {farewell
                    ? "Que bom! A confirmação da vaga chega pelo WhatsApp que você informou. Nos vemos no workshop."
                    : "Sua inscrição já está com a equipe IL. A confirmação da vaga chega pelo WhatsApp que você informou, fique de olho por lá."}
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link href="/#workshops" onClick={close} className="focus-ring inline-flex min-h-11 items-center rounded-full bg-white/70 px-5 text-sm font-semibold ring-1 ring-white transition-colors duration-200 hover:bg-white motion-reduce:transition-none">
                    Ver outros workshops
                  </Link>
                  <button type="button" onClick={close} className="focus-ring inline-flex min-h-11 items-center rounded-full bg-il-black px-5 text-sm font-semibold text-white transition-colors duration-200 hover:bg-il-graphite motion-reduce:transition-none">
                    Até breve
                  </button>
                </div>
              </>
            )}

            {variant === "started" && state.started && (
              <>
                <p className="mt-5 text-xs font-bold uppercase tracking-[0.2em] text-il-goldDark">Falta pouco</p>
                <h2 id="exit-intent-title" className="mt-1 text-3xl font-black leading-tight">Sua inscrição ainda não foi enviada</h2>
                <p className="mt-3 leading-7 text-neutral-700">
                  Você começou a se inscrever em <strong>{state.started.workshopTitle}</strong>. Leva menos de um minuto para terminar, e o protocolo sai na hora.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  {context?.onRegistrationForm ? (
                    <button type="button" onClick={close} autoFocus className="focus-ring inline-flex min-h-11 items-center rounded-full bg-il-gold px-5 text-sm font-semibold text-il-black shadow-[inset_0_1px_0_rgba(255,255,255,0.55)] transition-colors duration-200 hover:bg-[#d4b27c] motion-reduce:transition-none">
                      Continuar inscrição
                    </button>
                  ) : (
                    <a href={state.started.href} onClick={close} className="focus-ring inline-flex min-h-11 items-center rounded-full bg-il-gold px-5 text-sm font-semibold text-il-black shadow-[inset_0_1px_0_rgba(255,255,255,0.55)] transition-colors duration-200 hover:bg-[#d4b27c] motion-reduce:transition-none">
                      Continuar inscrição
                    </a>
                  )}
                  <button type="button" onClick={close} className="focus-ring inline-flex min-h-11 items-center rounded-full bg-white/70 px-5 text-sm font-semibold ring-1 ring-white transition-colors duration-200 hover:bg-white motion-reduce:transition-none">
                    Agora não, até breve
                  </button>
                </div>
              </>
            )}

            {(variant === "workshop" || variant === "general") && (
              <>
                <p className="mt-5 text-xs font-bold uppercase tracking-[0.2em] text-il-goldDark">Antes de ir…</p>
                <h2 id="exit-intent-title" className="mt-1 text-3xl font-black leading-tight">
                  {variant === "workshop" ? "Já garantiu sua vaga?" : "Já se inscreveu em algum workshop?"}
                </h2>
                {variant === "workshop" && context ? (
                  <div className="lg-panel-strong mt-4 flex items-center gap-3 rounded-2xl p-3">
                    <span className="lg-icon h-10 w-10">
                      <CalendarDays className="h-4 w-4" aria-hidden />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-black">{context.workshopTitle}</p>
                      <p className="text-sm text-neutral-600">{context.workshopDate}</p>
                    </div>
                  </div>
                ) : null}
                <p className="mt-3 leading-7 text-neutral-700">
                  A inscrição leva menos de um minuto, não precisa criar conta, e a equipe IL confirma a vaga pelo WhatsApp.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <a
                    href={variant === "workshop" && context?.registerHref ? context.registerHref : "/#workshops"}
                    onClick={close}
                    className="focus-ring inline-flex min-h-11 items-center rounded-full bg-il-gold px-5 text-sm font-semibold text-il-black shadow-[inset_0_1px_0_rgba(255,255,255,0.55)] transition-colors duration-200 hover:bg-[#d4b27c] motion-reduce:transition-none"
                  >
                    {variant === "workshop" && context?.registerHref ? "Fazer minha inscrição" : "Ver próximos workshops"}
                  </a>
                  <button type="button" onClick={sayGoodbye} className="focus-ring inline-flex min-h-11 items-center rounded-full bg-white/70 px-5 text-sm font-semibold ring-1 ring-white transition-colors duration-200 hover:bg-white motion-reduce:transition-none">
                    Já me inscrevi
                  </button>
                </div>
              </>
            )}
            <p className="mt-6 text-xs text-neutral-500">Equipe IL Distribuidora</p>
          </div>
        )}
      </dialog>

      <div aria-live="polite" className="pointer-events-none fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 flex justify-center lg:bottom-6">
        {welcome && (
          <div role="status" className={cn("lg-panel lg-sheen pointer-events-auto flex max-w-md items-center gap-3 rounded-full py-2 pl-2 pr-3")}>
            <span className="lg-icon h-10 w-10 shrink-0">
              <Hand className="h-4 w-4 text-il-goldDark" aria-hidden />
            </span>
            <p className="text-sm">
              <strong>Que bom te ver de volta!</strong> {welcome}
            </p>
            <button type="button" onClick={() => setWelcome(null)} className="focus-ring grid h-8 w-8 shrink-0 place-items-center rounded-full hover:bg-white/80" aria-label="Fechar mensagem">
              <X className="h-3.5 w-3.5" aria-hidden />
            </button>
          </div>
        )}
      </div>
    </>
  );
}
