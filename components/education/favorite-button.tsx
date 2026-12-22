"use client";

import { useOptimistic, useState, useTransition } from "react";
import { Heart } from "lucide-react";
import { setFavoriteAction } from "@/app/actions/education-favorites";
import { cn } from "@/lib/utils";

export function FavoriteButton({ experienceId, title, favorite, withLabel = false, className }: { experienceId: string; title: string; favorite: boolean; withLabel?: boolean; className?: string }) {
  const [saved, setSaved] = useState(favorite);
  const [shown, setShown] = useOptimistic(saved);
  const [failed, setFailed] = useState(false);
  const [, startTransition] = useTransition();
  function toggle() {
    const next = !shown;
    setFailed(false);
    startTransition(async () => {
      setShown(next);
      const result = await setFavoriteAction(experienceId, next).catch(() => ({ ok: false }));
      startTransition(() => (result.ok ? setSaved(next) : setFailed(true)));
    });
  }
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <button
        type="button"
        onClick={toggle}
        aria-pressed={shown}
        aria-label={`Favoritar ${title}`}
        className={cn("focus-ring inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-xl bg-white font-semibold text-edu-ink transition-colors duration-200 hover:text-edu-red", withLabel && "border-2 border-edu-line px-4 hover:border-edu-red")}
      >
        <Heart className={cn("h-5 w-5", shown && "fill-edu-red text-edu-red")} aria-hidden />
        {withLabel && (shown ? "Nos favoritos" : "Favoritar")}
      </button>
      <span role="status" className={failed ? "rounded-lg bg-white px-2 py-1 text-sm font-semibold text-edu-ink" : "sr-only"}>{failed && "Não foi possível salvar."}</span>
    </span>
  );
}
