"use client";

import { deleteWorkshopAction } from "@/app/actions/admin";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function WorkshopDeleteButton({
  workshopId,
  className,
  tone = "light"
}: {
  workshopId: string;
  className?: string;
  tone?: "light" | "dark";
}) {
  return (
    <form
      action={deleteWorkshopAction}
      onSubmit={(event) => {
        const confirmed = window.confirm(
          "Tem certeza? Se já houver inscrições, o workshop será arquivado para manter o histórico."
        );
        if (!confirmed) event.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={workshopId} />
      <Button
        type="submit"
        variant="ghost"
        className={cn(
          "min-h-8 px-2 py-1 text-xs underline decoration-il-accent decoration-2 underline-offset-4",
          tone === "dark" && "text-white hover:bg-white/10",
          className
        )}
      >
        Excluir
      </Button>
    </form>
  );
}
