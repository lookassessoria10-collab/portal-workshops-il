"use client";

import { useActionState, useState, useTransition } from "react";
import { createExperienceAction, importDemoExperiencesAction, updateExperienceSettingsAction, uploadMediaAction } from "@/app/actions/education-editor";
import { experienceKindLabels } from "@/lib/education/dashboard";
import { experienceTemplates } from "@/lib/education/editor/templates";
import { cn } from "@/lib/utils";

const inputClass = "focus-ring min-h-11 w-full rounded-md border border-il-line bg-white px-3 py-2 text-sm outline-none focus:border-il-goldDark";
const labelClass = "grid gap-1 text-sm font-semibold";

function slugify(value: string) {
  return value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);
}

export function NewExperienceForm({ categories }: { categories: Array<{ id: string; name: string }> }) {
  const [state, action, pending] = useActionState(createExperienceAction, null);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [touched, setTouched] = useState(false);
  const [templateId, setTemplateId] = useState(experienceTemplates[0].id);
  const template = experienceTemplates.find((item) => item.id === templateId);
  return (
    <form action={action} className="grid gap-5">
      {state && !state.ok && <p role="alert" className="rounded-2xl bg-white p-3 text-sm font-semibold ring-1 ring-il-black/30">{state.error}</p>}
      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-black">Modelo inicial</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {experienceTemplates.map((item) => (
            <label key={item.id} className={cn("cursor-pointer rounded-2xl border p-4 text-sm focus-within:outline focus-within:outline-2 focus-within:outline-il-gold", templateId === item.id ? "border-il-black bg-white" : "border-il-line bg-white/70")}>
              <input type="radio" name="templateId" value={item.id} checked={templateId === item.id} onChange={() => setTemplateId(item.id)} className="sr-only" />
              <span className="font-black">{item.name}</span>
              <span className="mt-1 block text-neutral-600">{item.description}</span>
            </label>
          ))}
          <label className={cn("cursor-pointer rounded-2xl border p-4 text-sm", templateId === "" ? "border-il-black bg-white" : "border-il-line bg-white/70")}>
            <input type="radio" name="templateId" value="" checked={templateId === ""} onChange={() => setTemplateId("")} className="sr-only" />
            <span className="font-black">Em branco</span>
            <span className="mt-1 block text-neutral-600">Começar sem blocos.</span>
          </label>
        </div>
      </fieldset>
      <label className={labelClass}>
        Título
        <input name="title" required minLength={3} maxLength={160} className={inputClass} value={title} onChange={(event) => { setTitle(event.target.value); if (!touched) setSlug(slugify(event.target.value)); }} />
      </label>
      <label className={labelClass}>
        Endereço (slug)
        <input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" className={cn(inputClass, "font-mono")} value={slug} onChange={(event) => { setTouched(true); setSlug(slugify(event.target.value)); }} />
        <span className="text-xs font-normal text-neutral-500">/educacao/experiencias/{slug || "…"}</span>
      </label>
      <div className="grid gap-4 sm:grid-cols-3">
        <label className={labelClass}>
          Tipo
          <select name="kind" className={inputClass} key={templateId} defaultValue={template?.kind ?? "interactiveLesson"}>
            {Object.entries(experienceKindLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className={labelClass}>
          Acesso
          <select name="accessLevel" className={inputClass} defaultValue="free">
            <option value="public">Público (sem conta)</option>
            <option value="free">Gratuito (com conta)</option>
            <option value="premium">Exclusivo (benefício)</option>
          </select>
        </label>
        <label className={labelClass}>
          Assunto
          <select name="categoryId" className={inputClass} defaultValue="">
            <option value="">Sem assunto</option>
            {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select>
        </label>
      </div>
      <button type="submit" disabled={pending} className="focus-ring min-h-11 w-fit rounded-full bg-il-black px-6 text-sm font-bold text-white disabled:opacity-50">{pending ? "Criando…" : "Criar rascunho"}</button>
    </form>
  );
}

export function ExperienceSettings({ experience, categories }: { experience: { id: string; accessLevel: "public" | "free" | "premium"; categoryId: string | null; isSponsored: boolean; sponsorNote: string | null; archivedAt: string | null }; categories: Array<{ id: string; name: string }> }) {
  const [values, setValues] = useState({ accessLevel: experience.accessLevel, categoryId: experience.categoryId, isSponsored: experience.isSponsored, sponsorNote: experience.sponsorNote, archived: Boolean(experience.archivedAt) });
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4"
      onSubmit={(event) => {
        event.preventDefault();
        start(async () => {
          const result = await updateExperienceSettingsAction({ experienceId: experience.id, ...values });
          setMessage(result.ok ? "Configurações salvas." : result.error);
        });
      }}
    >
      <label className={labelClass}>Acesso
        <select className={inputClass} value={values.accessLevel} onChange={(event) => setValues({ ...values, accessLevel: event.target.value as typeof values.accessLevel })}>
          <option value="public">Público (sem conta)</option>
          <option value="free">Gratuito (com conta)</option>
          <option value="premium">Exclusivo (benefício)</option>
        </select>
      </label>
      <label className={labelClass}>Assunto
        <select className={inputClass} value={values.categoryId ?? ""} onChange={(event) => setValues({ ...values, categoryId: event.target.value || null })}>
          <option value="">Sem assunto</option>
          {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
        </select>
      </label>
      <div className="grid gap-1">
        <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={values.isSponsored} onChange={(event) => setValues({ ...values, isSponsored: event.target.checked })} className="accent-il-goldDark" /> Conteúdo patrocinado</label>
        {values.isSponsored && <input className={inputClass} placeholder="Identificação do patrocínio" value={values.sponsorNote ?? ""} onChange={(event) => setValues({ ...values, sponsorNote: event.target.value })} />}
      </div>
      <div className="grid content-start gap-2">
        <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={values.archived} onChange={(event) => setValues({ ...values, archived: event.target.checked })} className="accent-il-goldDark" /> Ocultar do catálogo</label>
        <button type="submit" disabled={pending} className="focus-ring min-h-10 w-fit rounded-full px-4 font-bold ring-1 ring-il-line">Salvar configurações</button>
        {message && <p role="status" className="text-xs">{message}</p>}
      </div>
    </form>
  );
}

export function MediaUploadForm() {
  const [state, action, pending] = useActionState(uploadMediaAction, null);
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      {state && <p role={state.ok ? "status" : "alert"} className="rounded-2xl bg-white p-3 text-sm font-semibold ring-1 ring-il-line sm:col-span-2">{state.ok ? "Mídia enviada. Ela aguarda revisão técnica de uso." : state.error}</p>}
      <label className={labelClass}>Arquivo
        <input name="file" type="file" required accept="image/jpeg,image/png,image/webp,application/pdf" className={inputClass} />
      </label>
      <label className={labelClass}>Armazenamento
        <select name="destination" className={inputClass} defaultValue="protegida">
          <option value="protegida">Imagem educacional protegida (somente alunos autorizados)</option>
          <option value="publica">Capa pública autorizada (até 5 MB)</option>
          <option value="material">Material complementar em PDF</option>
        </select>
      </label>
      <label className={cn(labelClass, "sm:col-span-2")}>Texto alternativo
        <input name="altText" required minLength={3} maxLength={300} className={inputClass} placeholder="Descreva o que a imagem mostra" />
      </label>
      <label className={labelClass}>Licença / autorização de uso
        <input name="license" required minLength={3} maxLength={300} className={inputClass} placeholder="Ex.: produção própria da IL; licença adquirida de…" />
      </label>
      <label className={labelClass}>Crédito
        <input name="credit" maxLength={200} className={inputClass} />
      </label>
      <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" name="isSimulation" className="accent-il-goldDark" /> Imagem de simulação (fictícia)</label>
      <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" name="isSynthetic" className="accent-il-goldDark" /> Gerada artificialmente (exige validação especializada)</label>
      <button type="submit" disabled={pending} className="focus-ring min-h-11 w-fit rounded-full bg-il-black px-6 text-sm font-bold text-white disabled:opacity-50 sm:col-span-2">{pending ? "Enviando…" : "Enviar mídia"}</button>
    </form>
  );
}

export function ImportDemosButton() {
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="grid gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const result = await importDemoExperiencesAction();
            setMessage(result.ok ? `${result.created.length} criada(s) como rascunho; ${result.skipped.length} já existia(m).` : result.error);
          })
        }
        className="focus-ring inline-flex min-h-11 w-fit items-center rounded-full px-5 text-sm font-bold ring-1 ring-il-line disabled:opacity-50"
      >
        {pending ? "Importando…" : "Importar experiências demonstrativas"}
      </button>
      {message && <p role="status" className="text-sm">{message}</p>}
    </div>
  );
}
