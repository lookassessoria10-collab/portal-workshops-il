"use client";

import { deleteWorkshopAction } from "@/app/actions/admin";
import { Button } from "@/components/ui/button";

export function WorkshopDeleteButton({ workshopId }: { workshopId: string }) {
  return (
    <form
      action={deleteWorkshopAction}
      onSubmit={(event) => {
        const confirmed = window.confirm(
          "Tem certeza? Se ja houver inscricoes, o workshop sera arquivado para manter o historico."
        );
        if (!confirmed) event.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={workshopId} />
      <Button type="submit" variant="ghost" className="min-h-8 px-2 py-1 text-xs underline decoration-il-accent decoration-2 underline-offset-4">
        Excluir
      </Button>
    </form>
  );
}
