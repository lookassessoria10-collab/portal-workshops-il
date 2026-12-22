import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

export function EduBrand({ href, dark = false, className }: { href: string; dark?: boolean; className?: string }) {
  return (
    <Link href={href} className={cn("focus-ring inline-flex items-center gap-2.5 rounded-lg", className)}>
      <Image src={dark ? "/il-logo-white.png" : "/il-logo-black.png"} alt="IL" width={454} height={566} className="h-8 w-auto" priority={!dark} />
      <span className="text-xl font-extrabold leading-none tracking-tight">Educação</span>
    </Link>
  );
}
