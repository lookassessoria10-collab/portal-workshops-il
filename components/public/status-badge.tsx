import { cn } from "@/lib/utils";

const tone: Record<string, string> = {
  "Inscrições abertas": "bg-il-gold text-il-black ring-il-gold",
  "Vagas em breve": "bg-il-cream text-il-black ring-il-gold",
  "Últimas vagas": "bg-il-cream text-il-black ring-il-gold",
  "Lista de espera": "bg-il-cream text-il-black ring-il-gold",
  "Vagas encerradas": "bg-neutral-100 text-neutral-700 ring-neutral-200",
  "Inscrições encerradas": "bg-neutral-100 text-neutral-700 ring-neutral-200",
  Esgotado: "bg-neutral-900 text-white ring-neutral-900",
  "Evento concluído": "bg-neutral-100 text-neutral-700 ring-neutral-200",
  "Evento cancelado": "bg-neutral-900 text-white ring-neutral-900"
};

export function StatusBadge({ label, className }: { label: string; className?: string }) {
  return (
    <span className={cn("inline-flex rounded-full px-3 py-1 text-xs font-bold ring-1", tone[label], className)}>
      {label}
    </span>
  );
}
