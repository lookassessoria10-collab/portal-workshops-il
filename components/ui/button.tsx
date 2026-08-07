import { cn } from "@/lib/utils";
import { ButtonHTMLAttributes, AnchorHTMLAttributes, forwardRef } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";

const variants: Record<Variant, string> = {
  primary: "bg-il-black text-white hover:bg-il-graphite",
  secondary: "border border-il-black bg-white text-il-black hover:bg-il-black hover:text-white",
  ghost: "text-il-black hover:bg-il-mist",
  danger: "bg-il-black text-white hover:bg-il-graphite"
};

export function buttonClassName(variant: Variant = "primary", className?: string) {
  return cn(
    "focus-ring inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font700 font-semibold transition disabled:pointer-events-none disabled:opacity-55",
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
