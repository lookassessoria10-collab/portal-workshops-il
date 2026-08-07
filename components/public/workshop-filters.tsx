"use client";

import { Search, SlidersHorizontal, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";

export function WorkshopFilters() {
  const router = useRouter();
  const params = useSearchParams();
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  const [open, setOpen] = useState(false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const next = new URLSearchParams();
    for (const [key, value] of form.entries()) {
      if (String(value).trim()) next.set(key, String(value));
    }
    router.push(`${basePath}/?${next.toString()}#workshops`);
  }

  return (
    <form onSubmit={submit} className="surface rounded-lg p-4">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-3 h-5 w-5 text-neutral-500" />
          <Input name="q" defaultValue={params.get("q") ?? ""} placeholder="Buscar por título, cidade ou categoria" className="pl-10" />
        </div>
        <Button type="button" variant="secondary" className="md:hidden" onClick={() => setOpen((value) => !value)}>
          <SlidersHorizontal className="h-4 w-4" />
          Filtros
        </Button>
        <Button type="submit">Buscar</Button>
      </div>
      <div className={`${open ? "grid" : "hidden"} mt-4 gap-3 md:grid md:grid-cols-5`}>
        <Input name="city" defaultValue={params.get("city") ?? ""} placeholder="Cidade" />
        <Input name="unit" defaultValue={params.get("unit") ?? ""} placeholder="Unidade" />
        <Input name="category" defaultValue={params.get("category") ?? ""} placeholder="Categoria" />
        <Select name="format" defaultValue={params.get("format") ?? ""}>
          <option value="">Formato</option>
          <option value="presential">Presencial</option>
          <option value="online">Online</option>
        </Select>
        <Input name="month" type="month" defaultValue={params.get("month") ?? ""} />
        <label className="flex min-h-11 items-center gap-2 rounded-md border border-il-line bg-white px-3 text-sm font-semibold md:col-span-2">
          <input type="checkbox" name="open" value="true" defaultChecked={params.get("open") === "true"} />
          Apenas inscrições abertas
        </label>
        <a href={`${basePath}/#workshops`} className="focus-ring inline-flex min-h-11 items-center justify-center gap-2 rounded-md text-sm font-bold">
          <X className="h-4 w-4" />
          Limpar filtros
        </a>
      </div>
    </form>
  );
}
