import { cn } from "@/lib/utils";
import { InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

export function Field({
  label,
  error,
  help,
  children
}: {
  label: string;
  error?: string;
  help?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="grid gap-2 text-sm font-semibold text-il-black">
      <span>{label}</span>
      {children}
      {help && <span className="text-xs font-normal text-neutral-600">{help}</span>}
      {error && <span className="text-xs font-semibold text-il-black">{error}</span>}
    </label>
  );
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={cn(
        "focus-ring min-h-11 w-full rounded-md border border-il-line/70 bg-white/90 px-3.5 py-2 text-sm shadow-[inset_0_1px_2px_rgba(17,17,17,0.05)] outline-none transition-[border-color,box-shadow,background-color] duration-150 hover:border-neutral-400 focus:border-il-goldDark focus:bg-white focus:shadow-[0_0_0_4px_rgba(201,164,106,0.25)] motion-reduce:transition-none",
        props.className
      )}
    />
  );
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...props}
      className={cn(
        "focus-ring min-h-28 w-full rounded-md border border-il-line/70 bg-white/90 px-3.5 py-2 text-sm shadow-[inset_0_1px_2px_rgba(17,17,17,0.05)] outline-none transition-[border-color,box-shadow,background-color] duration-150 hover:border-neutral-400 focus:border-il-goldDark focus:bg-white focus:shadow-[0_0_0_4px_rgba(201,164,106,0.25)] motion-reduce:transition-none",
        props.className
      )}
    />
  );
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={cn(
        "focus-ring min-h-11 w-full rounded-md border border-il-line/70 bg-white/90 px-3.5 py-2 text-sm shadow-[inset_0_1px_2px_rgba(17,17,17,0.05)] outline-none transition-[border-color,box-shadow,background-color] duration-150 hover:border-neutral-400 focus:border-il-goldDark focus:bg-white focus:shadow-[0_0_0_4px_rgba(201,164,106,0.25)] motion-reduce:transition-none",
        props.className
      )}
    />
  );
}
