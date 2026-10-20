"use client";

import { useState, useTransition } from "react";
import { saveCampaignAction } from "@/app/actions/campaigns";
import { RegistrationsBoard, type AdminRegistration } from "./registrations-board";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { builtinCampaigns, campaignDetails, campaignVariables, defaultCampaignId, missingCampaignDetails, renderCampaignMessage, validateCampaignContent, type CampaignTemplate } from "@/lib/domain/campaigns";

export function CampaignWorkspace({ registrations, templates, loadError, canManage, collaboratorName }: {
  registrations: AdminRegistration[]; templates: CampaignTemplate[]; loadError?: string;
  canManage: boolean; collaboratorName: string;
}) {
  const [saved, setSaved] = useState(templates);
  const [selectedId, setSelectedId] = useState(defaultCampaignId);
  const [details, setDetails] = useState<Record<string, string>>({});
  const [previewId, setPreviewId] = useState("");
  const [draft, setDraft] = useState<CampaignTemplate | null>(null);
  const [notice, setNotice] = useState("");
  const [pending, startTransition] = useTransition();
  const selected = [...builtinCampaigns, ...saved].find((item) => item.id === selectedId) ?? builtinCampaigns[0];
  const recipient = registrations.find((item) => item.id === previewId) ?? registrations[0];
  const workshop = Array.isArray(recipient?.workshop) ? recipient.workshop[0] : recipient?.workshop;
  const venue = Array.isArray(workshop?.venue) ? workshop.venue[0] : workshop?.venue;
  const missing = missingCampaignDetails(selected.content, details);
  const invalid = validateCampaignContent(selected.content);
  const preview = recipient ? renderCampaignMessage(selected.content, {
    fullName: recipient.fullName, protocol: recipient.protocol, selectedShift: recipient.selectedShift,
    workshopTitle: workshop?.title ?? "Workshop", startsAt: workshop?.startsAt ?? "",
    venueName: workshop?.locationName || venue?.name, unitName: workshop?.unitName,
    address: venue?.address, collaboratorName
  }, details) : "";

  function save() {
    if (!draft) return;
    const validation = validateCampaignContent(draft.content);
    if (validation) { setNotice(validation); return; }
    const form = new FormData();
    form.set("id", draft.id); form.set("name", draft.name);
    form.set("content", draft.content); form.set("updatedAt", draft.updatedAt ?? "");
    setNotice("");
    startTransition(async () => {
      try {
        const result = await saveCampaignAction(form);
        setNotice(result.message);
        if (result.ok) {
          setSaved((current) => [...current.filter((item) => item.id !== result.template.id), result.template]);
          setSelectedId(result.template.id);
          setDraft(null);
        }
      } catch { setNotice("Não foi possível salvar. Seu texto foi mantido; tente novamente."); }
    });
  }

  return (
    <>
      <section aria-labelledby="campaign-title" className="surface mb-6 rounded-lg p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="campaign-title" className="text-xl font-black">Campanhas de WhatsApp</h2>
            <p className="mt-1 text-sm text-neutral-600">Escolha a mensagem usada pelos botões de WhatsApp nesta tela. O envio é feito por você no WhatsApp.</p>
          </div>
          {canManage && <Button type="button" variant="secondary" disabled={!!draft || pending} onClick={() => { setDraft({ id: "", name: "", content: "", eventType: "campaign" }); setNotice(""); }}>Criar modelo</Button>}
        </div>
        {loadError && <p role="alert" className="mt-3 text-sm text-red-700">{loadError}</p>}
        <div className="mt-4 grid gap-5 lg:grid-cols-2">
          <div className="grid content-start gap-3">
            <Field label="Campanha selecionada">
              <Select value={selectedId} onChange={(event) => { setSelectedId(event.target.value); setDetails({}); }} disabled={!!draft || pending}>
                <optgroup label="Modelos padrão">{builtinCampaigns.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</optgroup>
                {saved.length > 0 && <optgroup label="Modelos salvos">{saved.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</optgroup>}
              </Select>
            </Field>
            {campaignDetails.filter(({ key }) => selected.content.includes(`{${key}}`)).map(({ key, label }) => (
              <Field key={key} label={label} help="Preencha antes de abrir as conversas. Este texto vale para os contatos desta tela.">
                <Textarea value={details[key] ?? ""} maxLength={1500} onChange={(event) => setDetails((current) => ({ ...current, [key]: event.target.value }))} />
              </Field>
            ))}
            {canManage && <div className="flex flex-wrap gap-2">
              <Button type="button" variant="secondary" disabled={!!draft || pending} onClick={() => { setDraft({ ...selected, id: "", updatedAt: undefined, name: selected.name + " — cópia" }); setNotice(""); }}>Personalizar cópia</Button>
              {!selected.id.startsWith("builtin:") && <Button type="button" variant="secondary" disabled={!!draft || pending} onClick={() => { setDraft({ ...selected }); setNotice(""); }}>Editar modelo</Button>}
            </div>}
            <p className="text-xs text-neutral-500">Ao recarregar a página ou aplicar filtros, a seleção volta à confirmação. Os modelos salvos ficam disponíveis para toda a equipe. A campanha não altera a situação dos inscritos nem a programação do workshop.</p>
          </div>
          <div className="rounded-lg border border-il-line bg-il-mist p-4">
            <Field label="Prévia para o contato">
              <Select value={recipient?.id ?? ""} disabled={!registrations.length} onChange={(event) => setPreviewId(event.target.value)}>
                {!registrations.length && <option value="">Nenhum contato neste filtro</option>}
                {registrations.map((item) => <option key={item.id} value={item.id}>{item.fullName} — {item.protocol}</option>)}
              </Select>
            </Field>
            <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6">{preview || "Os modelos podem ser criados mesmo sem inscritos neste filtro."}</p>
            {(missing.length > 0 || invalid) && <p role="alert" className="mt-3 text-sm font-semibold text-red-700">{invalid || `Preencha: ${missing.map((item) => item.label).join(", ")}.`}</p>}
          </div>
        </div>
        {draft && <form onSubmit={(event) => { event.preventDefault(); save(); }} className="mt-5 grid gap-4 border-t border-il-line pt-5">
          <h3 className="font-black">{draft.id ? "Editar modelo salvo" : "Novo modelo"}</h3>
          <Field label="Nome do modelo"><Input required minLength={2} maxLength={100} value={draft.name} disabled={pending} onChange={(event) => setDraft({ ...draft, name: event.target.value })} /></Field>
          <Field label="Mensagem" help="Use os campos abaixo para personalizar automaticamente cada contato.">
            <Textarea required maxLength={4000} rows={6} value={draft.content} disabled={pending} onChange={(event) => setDraft({ ...draft, content: event.target.value })} />
          </Field>
          <div className="flex flex-wrap gap-2">{campaignVariables.map((key) => <button key={key} type="button" disabled={pending} className="focus-ring rounded border border-il-line px-2 py-1 text-xs" onClick={() => setDraft({ ...draft, content: draft.content + `{${key}}` })}>{`{${key}}`}</button>)}</div>
          <p className="text-xs text-neutral-500">Os campos aviso, motivo e novoHorario são preenchidos ao selecionar a campanha. Alterações só passam a valer após salvar.</p>
          <div className="flex gap-2"><Button type="submit" disabled={pending}>{pending ? "Salvando…" : "Salvar modelo"}</Button><Button type="button" variant="secondary" disabled={pending} onClick={() => setDraft(null)}>Cancelar edição</Button></div>
        </form>}
        {notice && <p role="status" className="mt-3 text-sm font-semibold">{notice}</p>}
      </section>
      <RegistrationsBoard registrations={registrations} campaign={{ id: selected.id, updatedAt: selected.updatedAt ?? "", details, disabled: !!draft || pending || !!invalid || missing.length > 0 }} />
    </>
  );
}
