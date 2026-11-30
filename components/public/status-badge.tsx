import { cn } from "@/lib/utils";

const tone: Record<string, string> = {
  "Inscrições abertas": "bg-il-gold text-il-black ring-il-gold shadow-[inset_0_1px_0_rgba(255,255,255,0.5)]",
  "Vagas em breve": "bg-white/75 text-il-black ring-il-gold/80 backdrop-blur-sm",
  "Últimas vagas": "bg-white/75 text-il-black ring-il-gold/80 backdrop-blur-sm",
  "Lista de espera": "bg-white/75 text-il-black ring-il-gold/80 backdrop-blur-sm",
  "Vagas encerradas": "bg-white/60 text-neutral-700 ring-white backdrop-blur-sm",
  "Inscrições encerradas": "bg-white/60 text-neutral-700 ring-white backdrop-blur-sm",
  Esgotado: "bg-neutral-900 text-white ring-neutral-900",
  "Evento concluído": "bg-white/60 text-neutral-700 ring-white backdrop-blur-sm",
  "Evento cancelado": "bg-neutral-900 text-white ring-neutral-900"
};

export function StatusBadge({ label, className }: { label: string; className?: string }) {
  return (
    <span className={cn("inline-flex rounded-full px-3 py-1 text-xs font-bold ring-1", tone[label], className)}>
      {label}
    </span>
  );
}
