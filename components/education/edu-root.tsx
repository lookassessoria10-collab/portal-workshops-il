import { Schibsted_Grotesk } from "next/font/google";
import { cn } from "@/lib/utils";
import "./edu-theme.css";

// Fonte hospedada junto com o site (nenhuma chamada a terceiros no navegador do aluno).
const eduFont = Schibsted_Grotesk({ subsets: ["latin"], variable: "--font-edu", display: "swap" });

export function EduRoot({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn(eduFont.variable, "edu relative isolate", className)}>{children}</div>;
}
