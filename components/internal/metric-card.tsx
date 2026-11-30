import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

// Indicador operacional em vidro: o número é o destaque, a decoração fica em segundo plano.
export function MetricCard({ label, value, hint, href }: { label: string; value: number | string; hint?: string; href?: string }) {
  const content = (
    <>
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-bold text-il-graphite">{label}</p>
        {href && (
          <span className="lg-icon h-8 w-8 transition-colors duration-200 group-hover:bg-il-gold motion-reduce:transition-none" aria-hidden>
            <ArrowUpRight className="h-4 w-4" />
          </span>
        )}
      </div>
      <strong className="mt-3 block text-4xl font-black tracking-tight tabular-nums">{value}</strong>
      {hint && <p className="mt-2 text-sm text-neutral-600">{hint}</p>}
    </>
  );
  if (!href) return <div className="lg-panel lg-sheen rounded-[1.75rem] p-5">{content}</div>;
  return (
    <Link
      href={href}
      className="lg-panel lg-sheen focus-ring group block rounded-[1.75rem] p-4 transition-[box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-[0_1px_0_rgba(255,255,255,0.9)_inset,0_30px_60px_-28px_rgba(70,45,20,0.45)] motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:p-5"
    >
      {content}
    </Link>
  );
}
