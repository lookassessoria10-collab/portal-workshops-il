import Link from "next/link";

export function MetricCard({ label, value, hint, href }: { label: string; value: number | string; hint?: string; href?: string }) {
  const content = (
    <>
      <p className="text-sm font-bold text-il-black">{label}</p>
      <strong className="mt-2 block text-3xl font-black tracking-tight tabular-nums">{value}</strong>
      {hint && <p className="mt-2 text-sm text-neutral-600">{hint}</p>}
    </>
  );
  if (!href) return <div className="surface rounded-lg p-5">{content}</div>;
  return (
    <Link
      href={href}
      className="surface focus-ring block rounded-lg p-4 transition-[border-color,box-shadow] duration-200 hover:border-il-gold hover:shadow-[0_10px_30px_rgba(17,17,17,0.10)] motion-reduce:transition-none sm:p-5"
    >
      {content}
    </Link>
  );
}
