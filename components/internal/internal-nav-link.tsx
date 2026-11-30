"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

// Link de navegação do painel com destaque de vidro na página atual.
export function InternalNavLink({
  href,
  children,
  variant,
  highlight = true
}: {
  href: string;
  children: React.ReactNode;
  variant: "sidebar" | "pill";
  highlight?: boolean;
}) {
  const pathname = usePathname();
  const active = highlight && (pathname === href || (href !== "/painel" && pathname.startsWith(`${href}/`)));

  if (variant === "sidebar") {
    return (
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "focus-ring flex min-h-11 items-center gap-3 rounded-full px-4 text-[15px] font-semibold transition-colors duration-200 motion-reduce:transition-none [&_svg]:h-4 [&_svg]:w-4",
          active
            ? "bg-white/[0.14] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] [&_svg]:text-il-gold"
            : "text-neutral-300 hover:bg-white/[0.07] hover:text-white"
        )}
      >
        {children}
      </Link>
    );
  }

  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "focus-ring inline-flex min-h-9 shrink-0 items-center rounded-full px-4 text-sm font-semibold transition-colors duration-200 motion-reduce:transition-none",
        active ? "bg-il-black text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]" : "text-il-graphite hover:bg-white/80"
      )}
    >
      {children}
    </Link>
  );
}
