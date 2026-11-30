import { cn } from "@/lib/utils";
import { ButtonHTMLAttributes, AnchorHTMLAttributes, forwardRef } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "gold" | "glass";

const variants: Record<Variant, string> = {
  // Preto com brilho interno discreto (vidro escuro).
  primary:
    "bg-il-black text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_10px_24px_-12px_rgba(17,17,17,0.6)] hover:bg-il-graphite active:bg-il-black",
  secondary:
    "border border-il-black/80 bg-white/70 text-il-black backdrop-blur-md hover:bg-il-black hover:text-white",
  ghost: "text-il-black hover:bg-white/60",
  danger: "bg-il-black text-white hover:bg-il-graphite",
  // Dourado institucional para a ação principal do aluno.
  gold:
    "bg-il-gold text-il-black shadow-[inset_0_1px_0_rgba(255,255,255,0.55),0_10px_26px_-12px_rgba(138,99,61,0.75)] hover:bg-[#d4b27c] active:bg-il-gold",
  glass:
    "border border-white/80 bg-white/55 text-il-black shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_8px_20px_-12px_rgba(70,45,20,0.4)] backdrop-blur-md hover:bg-white/80"
};

// Pílulas com transições curtas (cor, sombra e 1px de posição). Sem animar tamanho: o botão
// mantém as dimensões durante envio. aria-disabled mantém o foco do teclado no botão.
export function buttonClassName(variant: Variant = "primary", className?: string) {
  return cn(
    "focus-ring inline-flex min-h-11 select-none items-center justify-center gap-2 rounded-full px-5 py-2 text-sm font-semibold",
    "transition-[background-color,color,border-color,box-shadow,transform,opacity] duration-200 ease-out motion-reduce:transition-none",
    "active:translate-y-px motion-reduce:active:translate-y-0",
    "disabled:pointer-events-none disabled:opacity-55 aria-disabled:cursor-not-allowed aria-disabled:opacity-70",
    variants[variant],
    className
  );
}

export const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }>(
  ({ className, variant = "primary", ...props }, ref) => (
    <button ref={ref} className={buttonClassName(variant, className)} {...props} />
  )
);
Button.displayName = "Button";

export function LinkButton({
  className,
  variant = "primary",
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & { variant?: Variant }) {
  return <a className={buttonClassName(variant, className)} {...props} />;
}
