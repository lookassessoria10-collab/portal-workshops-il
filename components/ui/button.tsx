import { cn } from "@/lib/utils";
import { ButtonHTMLAttributes, AnchorHTMLAttributes, forwardRef } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";

const variants: Record<Variant, string> = {
  primary: "bg-il-black text-white hover:bg-il-graphite active:bg-il-black",
  secondary: "border border-il-black bg-white text-il-black hover:bg-il-black hover:text-white",
  ghost: "text-il-black hover:bg-il-mist",
  danger: "bg-il-black text-white hover:bg-il-graphite"
};

// Transições curtas (cor, sombra e 1px de posição). Sem animar tamanho: o botão mantém as
// dimensões durante envio. aria-disabled mantém o foco do teclado no botão.
export function buttonClassName(variant: Variant = "primary", className?: string) {
  return cn(
    "focus-ring inline-flex min-h-11 select-none items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-semibold",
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
