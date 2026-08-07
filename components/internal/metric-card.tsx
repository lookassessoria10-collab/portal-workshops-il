export function MetricCard({ label, value, hint }: { label: string; value: number | string; hint?: string }) {
  return (
    <div className="surface rounded-lg p-5">
      <p className="text-sm font-bold text-il-black">{label}</p>
      <strong className="mt-2 block text-3xl font-black tracking-tight">{value}</strong>
      {hint && <p className="mt-2 text-sm text-neutral-600">{hint}</p>}
    </div>
  );
}
