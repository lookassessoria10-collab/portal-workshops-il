"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowDown, ArrowUp, CheckCircle2, Copy, Eye, Lock, Plus, Save, Trash2 } from "lucide-react";
import {
  createNewVersionAction,
  duplicateExperienceAction,
  saveDraftAction,
  transitionVersionAction,
  type DraftInput
} from "@/app/actions/education-editor";
import { availableTransitions, canPublishWithoutReview, editorialStatusLabels, isEditableStatus, type EditorialStatus } from "@/lib/education/editorial";
import { blockEditorSpecs, getEditorSpec, nextBlockKey } from "@/lib/education/editor/spec";
import { validateExperience } from "@/lib/education/engine/graph";
import type { EditorBlock, EditorVersion } from "@/lib/education/editor/data";
import { cn } from "@/lib/utils";
import { FieldList, type MediaOption } from "./field-editor";
import { LocalPreview } from "./local-preview";

type BlockState = { uid: string; blockKey: string; blockType: string; schemaVersion: number; props: Record<string, unknown>; navigation: Record<string, unknown>; answerKey: Record<string, unknown> | null };
type Meta = DraftInput["metadata"];

const transitionLabels: Record<EditorialStatus, string> = {
  draft: "Retirar da revisão",
  inReview: "Enviar para revisão técnica",
  changesRequested: "Solicitar ajustes",
  approved: "Aprovar",
  published: "Publicar",
  archived: "Arquivar"
};

const inputClass = "focus-ring min-h-10 w-full rounded-md border border-il-line bg-white px-3 py-2 text-sm outline-none focus:border-il-goldDark";
let uidCounter = 0;
const uid = () => `b${++uidCounter}`;

function toMeta(version: EditorVersion): Meta {
  return {
    title: version.title,
    summary: version.summary ?? "",
    learningObjective: version.learningObjective ?? "",
    difficulty: (version.difficulty as Meta["difficulty"]) ?? "introductory",
    estimatedMinutes: version.estimatedMinutes,
    authorName: version.authorName ?? "",
    authorInstructorId: version.authorInstructorId ?? "",
    coverMediaId: version.coverMediaId ?? "",
    isSimulation: version.isSimulation,
    entryBlockKey: version.entryBlockKey ?? "",
    changeSummary: version.changeSummary ?? ""
  };
}

export function ExperienceEditor({
  experience,
  version,
  initialBlocks,
  reviews,
  roles,
  userId,
  canPublishDirectly = false,
  media,
  instructors
}: {
  experience: { id: string; slug: string; currentVersionId: string | null };
  version: EditorVersion;
  initialBlocks: EditorBlock[];
  reviews: Array<{ id: string; decision: string; note: string | null; createdAt: string }>;
  roles: string[];
  userId: string;
  /** Pode publicar sem passar pela revisão técnica. */
  canPublishDirectly?: boolean;
  media: MediaOption[];
  instructors: Array<{ id: string; fullName: string }>;
}) {
  const router = useRouter();
  const canEdit = roles.some((role) => role === "educationAdmin" || role === "educationEditor");
  const readOnly = !canEdit || !isEditableStatus(version.editorialStatus);
  const [meta, setMeta] = useState<Meta>(() => toMeta(version));
  const [blocks, setBlocks] = useState<BlockState[]>(() =>
    initialBlocks.map((block) => ({ uid: uid(), blockKey: block.blockKey, blockType: block.blockType, schemaVersion: block.schemaVersion, props: (block.props ?? {}) as Record<string, unknown>, navigation: (block.navigation ?? {}) as Record<string, unknown>, answerKey: block.answerKey }))
  );
  const [selected, setSelected] = useState(0);
  const [updatedAt, setUpdatedAt] = useState(version.updatedAt);
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string; issues?: Array<{ message: string; blockKey?: string }> } | null>(null);
  const [note, setNote] = useState("");
  const [preview, setPreview] = useState(false);
  const [pending, startTransition] = useTransition();
  const mediaUrls = useMemo(() => Object.fromEntries(media.filter((item) => item.url).map((item) => [item.id, item.url as string])), [media]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const stored = blocks.map((block, position) => ({ ...block, position }));
  const secrets = Object.fromEntries(blocks.filter((block) => block.answerKey).map((block) => [block.blockKey, block.answerKey]));
  const validation = validateExperience({ blocks: stored, secrets, entryBlockKey: meta.entryBlockKey || null });
  const current = blocks[selected] ?? null;
  const currentSpec = current ? getEditorSpec(current.blockType) : null;
  const transitions = availableTransitions({ from: version.editorialStatus, roles, actorId: userId, authorId: version.createdBy, canPublishDirectly });

  const change = (fn: (draft: BlockState[]) => BlockState[]) => {
    setBlocks((value) => fn(value));
    setDirty(true);
  };
  const setBlock = (patch: Partial<BlockState>) => change((value) => value.map((block, index) => (index === selected ? { ...block, ...patch } : block)));

  function addBlock(type: string) {
    const spec = getEditorSpec(type);
    if (!spec) return;
    const defaults = spec.defaults();
    const key = nextBlockKey(type, blocks.map((block) => block.blockKey));
    change((value) => {
      const next = [...value];
      next.splice(selected + 1, 0, { uid: uid(), blockKey: key, blockType: type, schemaVersion: 1, props: defaults.props, navigation: {}, answerKey: defaults.answerKey ?? null });
      return next;
    });
    setSelected(Math.min(selected + 1, blocks.length));
  }

  function save() {
    setMessage(null);
    startTransition(async () => {
      const result = await saveDraftAction({
        versionId: version.id,
        expectedUpdatedAt: updatedAt,
        metadata: meta,
        blocks: blocks.map(({ blockKey, blockType, schemaVersion, props, navigation, answerKey }) => ({ blockKey, blockType, schemaVersion, props, navigation, answerKey }))
      });
      if (!result.ok) return setMessage({ ok: false, text: result.error });
      setUpdatedAt(result.updatedAt);
      setDirty(false);
      setMessage({ ok: true, text: `Rascunho salvo. ${result.errors ? `${result.errors} problema(s) a corrigir antes da revisão.` : "Pronto para revisão."}` });
    });
  }

  const withoutReview = (to: EditorialStatus) => canPublishWithoutReview({ from: version.editorialStatus, to, roles, canPublishDirectly });

  function transition(to: EditorialStatus) {
    if (withoutReview(to) && !window.confirm("Publicar agora, sem revisão técnica? Os alunos com acesso já poderão ver esta versão.")) return;
    setMessage(null);
    startTransition(async () => {
      const result = await transitionVersionAction({ versionId: version.id, to, note: note || undefined });
      if (!result.ok) return setMessage({ ok: false, text: result.error, issues: result.issues });
      setNote("");
      setMessage({ ok: true, text: `Estado alterado para “${editorialStatusLabels[result.status]}”.` });
      router.refresh();
    });
  }

  function newVersion() {
    startTransition(async () => {
      const result = await createNewVersionAction(version.id);
      if (!result.ok) return setMessage({ ok: false, text: result.error });
      router.push(`/painel/educacao/experiencias/${experience.id}?versao=${result.versionId}`);
      router.refresh();
    });
  }

  function duplicate() {
    const slug = window.prompt("Endereço (slug) da nova experiência:", `${experience.slug}-copia`);
    if (!slug) return;
    startTransition(async () => {
      const result = await duplicateExperienceAction({ versionId: version.id, slug, title: `${meta.title} (cópia)` });
      if (!result.ok) return setMessage({ ok: false, text: result.error });
      router.push(`/painel/educacao/experiencias/${result.experienceId}`);
    });
  }

  const issuesByKey = new Map<string, number>();
  for (const issue of validation.errors) if (issue.blockKey) issuesByKey.set(issue.blockKey, (issuesByKey.get(issue.blockKey) ?? 0) + 1);
  const otherKeys = blocks.map((block) => block.blockKey).filter((key) => key !== current?.blockKey);
  const nextValue = current?.navigation.next === undefined ? "__auto" : current.navigation.next === null ? "__end" : String(current.navigation.next);

  return (
    <div className="grid gap-5">
      {/* Barra de ações */}
      <div className="surface sticky top-24 z-10 flex flex-wrap items-center gap-2 rounded-[1.25rem] p-3">
        <span className={cn("rounded-full px-3 py-1 text-xs font-bold", version.editorialStatus === "published" ? "bg-il-gold" : "bg-il-mist")}>
          v{version.versionNumber} · {editorialStatusLabels[version.editorialStatus]}
        </span>
        {readOnly && <span className="inline-flex items-center gap-1 text-xs font-semibold text-neutral-600"><Lock className="h-3.5 w-3.5" aria-hidden /> Somente leitura</span>}
        <span className="ml-auto flex flex-wrap gap-2">
          {!readOnly && (
            <button type="button" onClick={save} disabled={pending || !dirty} className="focus-ring inline-flex min-h-10 items-center gap-2 rounded-full bg-il-black px-4 text-sm font-bold text-white disabled:opacity-40">
              <Save className="h-4 w-4" aria-hidden /> {pending ? "Salvando…" : dirty ? "Salvar rascunho" : "Salvo"}
            </button>
          )}
          <button type="button" onClick={() => setPreview((value) => !value)} className="focus-ring inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-sm font-bold ring-1 ring-il-line">
            <Eye className="h-4 w-4" aria-hidden /> {preview ? "Fechar prévia" : "Prévia"}
          </button>
          {canEdit && ["published", "archived"].includes(version.editorialStatus) && (
            <button type="button" onClick={newVersion} disabled={pending} className="focus-ring min-h-10 rounded-full px-4 text-sm font-bold ring-1 ring-il-line">Criar nova versão</button>
          )}
          {canEdit && (
            <button type="button" onClick={duplicate} disabled={pending} className="focus-ring inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-sm font-bold ring-1 ring-il-line"><Copy className="h-4 w-4" aria-hidden /> Duplicar</button>
          )}
        </span>
      </div>

      {message && (
        <div role={message.ok ? "status" : "alert"} className={cn("rounded-2xl p-3 text-sm font-semibold", message.ok ? "bg-il-cream" : "bg-white ring-1 ring-il-black/30")}>
          {message.text}
          {message.issues && <ul className="mt-2 list-disc pl-5 font-normal">{message.issues.map((issue, index) => <li key={index}>{issue.blockKey && <strong>{issue.blockKey}: </strong>}{issue.message}</li>)}</ul>}
        </div>
      )}

      {preview && (
        <section className="surface rounded-[1.5rem] p-5" aria-label="Prévia">
          <LocalPreview key={JSON.stringify([stored, meta.entryBlockKey])} blocks={stored} secrets={secrets} entryBlockKey={meta.entryBlockKey || null} media={mediaUrls} />
        </section>
      )}

      <div className="grid gap-5 xl:grid-cols-[18rem_1fr_20rem]">
        {/* Lista de blocos */}
        <section className="surface self-start rounded-[1.5rem] p-4" aria-label="Blocos">
          <h2 className="text-sm font-black uppercase tracking-wide">Sequência de blocos</h2>
          <ol className="mt-3 grid gap-1">
            {blocks.map((block, index) => (
              <li key={block.uid}>
                <button
                  type="button"
                  onClick={() => setSelected(index)}
                  aria-current={index === selected}
                  className={cn("focus-ring flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm", index === selected ? "bg-il-black text-white" : "hover:bg-il-mist")}
                >
                  <span className="w-5 text-xs opacity-60">{index + 1}</span>
                  <span className="flex-1 truncate">
                    <span className="block truncate font-semibold">{getEditorSpec(block.blockType)?.label ?? block.blockType}</span>
                    <span className="block truncate font-mono text-[11px] opacity-70">{block.blockKey}</span>
                  </span>
                  {issuesByKey.get(block.blockKey) && <AlertTriangle className="h-4 w-4 text-il-goldDark" aria-label="Com problemas" />}
                </button>
              </li>
            ))}
          </ol>
          {!readOnly && (
            <label className="mt-4 grid gap-1 text-xs font-bold uppercase tracking-wide text-neutral-600">
              <span className="inline-flex items-center gap-1"><Plus className="h-3.5 w-3.5" aria-hidden /> Adicionar bloco após o selecionado</span>
              <select className={inputClass} value="" onChange={(event) => event.target.value && addBlock(event.target.value)}>
                <option value="">Escolha o tipo…</option>
                {(["conteudo", "visual", "pergunta"] as const).map((group) => (
                  <optgroup key={group} label={{ conteudo: "Conteúdo", visual: "Visual", pergunta: "Perguntas e decisões" }[group]}>
                    {blockEditorSpecs.filter((spec) => spec.group === group).map((spec) => <option key={spec.type} value={spec.type}>{spec.label}</option>)}
                  </optgroup>
                ))}
              </select>
            </label>
          )}
        </section>

        {/* Bloco selecionado */}
        <section className="surface rounded-[1.5rem] p-5" aria-label="Bloco selecionado">
          {current && currentSpec ? (
            <fieldset disabled={readOnly} className="grid gap-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-xl font-black">{currentSpec.label}</h2>
                  <p className="text-sm text-neutral-600">{currentSpec.description}</p>
                </div>
                <span className="flex gap-1">
                  <button type="button" aria-label="Mover para cima" disabled={selected === 0} onClick={() => { change((value) => { const next = [...value]; [next[selected - 1], next[selected]] = [next[selected], next[selected - 1]]; return next; }); setSelected(selected - 1); }} className="focus-ring grid h-9 w-9 place-items-center rounded-full ring-1 ring-il-line disabled:opacity-30"><ArrowUp className="h-4 w-4" aria-hidden /></button>
                  <button type="button" aria-label="Mover para baixo" disabled={selected === blocks.length - 1} onClick={() => { change((value) => { const next = [...value]; [next[selected + 1], next[selected]] = [next[selected], next[selected + 1]]; return next; }); setSelected(selected + 1); }} className="focus-ring grid h-9 w-9 place-items-center rounded-full ring-1 ring-il-line disabled:opacity-30"><ArrowDown className="h-4 w-4" aria-hidden /></button>
                  <button type="button" aria-label="Duplicar bloco" onClick={() => { const copy = { ...structuredClone(current), uid: uid(), blockKey: nextBlockKey(current.blockType, blocks.map((block) => block.blockKey)) }; change((value) => { const next = [...value]; next.splice(selected + 1, 0, copy); return next; }); setSelected(selected + 1); }} className="focus-ring grid h-9 w-9 place-items-center rounded-full ring-1 ring-il-line"><Copy className="h-4 w-4" aria-hidden /></button>
                  <button type="button" aria-label="Excluir bloco" onClick={() => { if (window.confirm("Excluir este bloco?")) { change((value) => value.filter((_, index) => index !== selected)); setSelected(Math.max(0, selected - 1)); } }} className="focus-ring grid h-9 w-9 place-items-center rounded-full ring-1 ring-il-line"><Trash2 className="h-4 w-4" aria-hidden /></button>
                </span>
              </div>

              <label className="grid gap-1">
                <span className="text-xs font-bold uppercase tracking-wide text-neutral-600">Identificador estável do bloco</span>
                <input className={cn(inputClass, "font-mono")} value={current.blockKey} maxLength={64} onChange={(event) => setBlock({ blockKey: event.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, "-") })} />
                <span className="text-xs text-neutral-500">Usado nas ramificações e no progresso dos alunos. Evite mudar depois de publicado.</span>
              </label>

              <FieldList specs={currentSpec.props} value={current.props} onChange={(props) => setBlock({ props })} media={media} props={current.props} />

              {currentSpec.secret && (
                <div className="grid gap-3 rounded-2xl border border-dashed border-il-goldDark/60 bg-il-cream/40 p-4">
                  <p className="inline-flex items-center gap-2 text-sm font-black"><Lock className="h-4 w-4" aria-hidden /> Gabarito protegido</p>
                  <p className="text-xs text-neutral-600">Não é enviado ao aluno antes da resposta. A correção acontece no servidor.</p>
                  <FieldList specs={currentSpec.secret} value={current.answerKey ?? {}} onChange={(answerKey) => setBlock({ answerKey })} media={media} props={current.props} />
                </div>
              )}

              <div className="grid gap-3 rounded-2xl bg-il-mist/60 p-4">
                <p className="text-sm font-black">Navegação</p>
                <label className="grid gap-1 text-sm">
                  <span className="text-xs font-bold uppercase tracking-wide text-neutral-600">Depois deste bloco</span>
                  <select
                    className={inputClass}
                    value={nextValue}
                    onChange={(event) => {
                      const navigation = { ...current.navigation };
                      if (event.target.value === "__auto") delete navigation.next;
                      else navigation.next = event.target.value === "__end" ? null : event.target.value;
                      setBlock({ navigation });
                    }}
                  >
                    <option value="__auto">Seguir para o próximo da sequência</option>
                    <option value="__end">Encerrar a experiência</option>
                    {otherKeys.map((key) => <option key={key} value={key}>Ir para “{key}”</option>)}
                  </select>
                </label>
                {current.blockType === "branchingDecision" &&
                  ((current.props.options as Array<{ id: string; label: string }> | undefined) ?? []).map((option) => {
                    const branches = (current.navigation.branches ?? {}) as Record<string, string | null>;
                    const value = option.id in branches ? (branches[option.id] === null ? "__end" : String(branches[option.id])) : "__default";
                    return (
                      <label key={option.id} className="grid gap-1 text-sm sm:grid-cols-[1fr_1fr] sm:items-center">
                        <span>Se escolher “{option.label}”</span>
                        <select
                          className={inputClass}
                          value={value}
                          onChange={(event) => {
                            const next = { ...branches };
                            if (event.target.value === "__default") delete next[option.id];
                            else next[option.id] = event.target.value === "__end" ? null : event.target.value;
                            const navigation: Record<string, unknown> = { ...current.navigation, branches: next };
                            if (!Object.keys(next).length) delete navigation.branches;
                            setBlock({ navigation });
                          }}
                        >
                          <option value="__default">Mesmo destino padrão</option>
                          <option value="__end">Encerrar</option>
                          {otherKeys.map((key) => <option key={key} value={key}>Ir para “{key}”</option>)}
                        </select>
                      </label>
                    );
                  })}
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={Boolean(current.navigation.allowLoop)} onChange={(event) => { const navigation = { ...current.navigation }; if (event.target.checked) navigation.allowLoop = true; else delete navigation.allowLoop; setBlock({ navigation }); }} className="accent-il-goldDark" />
                  Retorno intencional (permite voltar a uma etapa anterior)
                </label>
              </div>
            </fieldset>
          ) : (
            <p className="text-sm text-neutral-600">Adicione o primeiro bloco pela lista ao lado.</p>
          )}
        </section>

        {/* Metadados, validação e fluxo */}
        <aside className="grid content-start gap-5">
          <section className="surface rounded-[1.5rem] p-4" aria-label="Validação">
            <h2 className="text-sm font-black uppercase tracking-wide">Verificação</h2>
            {validation.errors.length === 0 ? (
              <p className="mt-2 inline-flex items-center gap-2 text-sm font-semibold"><CheckCircle2 className="h-4 w-4 text-il-goldDark" aria-hidden /> Estrutura válida</p>
            ) : (
              <ul className="mt-2 grid max-h-64 gap-1 overflow-auto text-sm">
                {validation.errors.map((issue, index) => (
                  <li key={index}>
                    <button type="button" className="focus-ring rounded text-left hover:underline" onClick={() => { const position = blocks.findIndex((block) => block.blockKey === issue.blockKey); if (position >= 0) setSelected(position); }}>
                      <AlertTriangle className="mr-1 inline h-3.5 w-3.5 text-il-goldDark" aria-hidden />
                      {issue.blockKey && <strong>{issue.blockKey}: </strong>}{issue.message}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {validation.warnings.map((issue, index) => <p key={index} className="mt-2 text-xs text-neutral-600">Aviso: {issue.message}</p>)}
          </section>

          <section className="surface rounded-[1.5rem] p-4" aria-label="Revisão técnica">
            <h2 className="text-sm font-black uppercase tracking-wide">Revisão técnica</h2>
            {transitions.length > 0 ? (
              <div className="mt-3 grid gap-2">
                {transitions.includes("changesRequested") && (
                  <textarea className={cn(inputClass, "min-h-20")} placeholder="Ajustes solicitados / observações da revisão" value={note} maxLength={2000} onChange={(event) => setNote(event.target.value)} />
                )}
                {transitions.map((to) => (
                  <button key={to} type="button" disabled={pending || dirty} onClick={() => transition(to)} className={cn("focus-ring min-h-10 rounded-full px-4 text-sm font-bold disabled:opacity-40", to === "published" || to === "approved" ? "bg-il-gold text-il-black" : "ring-1 ring-il-line")}>
                    {withoutReview(to) ? "Publicar sem revisão" : transitionLabels[to]}
                  </button>
                ))}
                {dirty && <p className="text-xs text-neutral-600">Salve o rascunho antes de mudar o estado.</p>}
              </div>
            ) : (
              <p className="mt-2 text-sm text-neutral-600">Nenhuma ação disponível para o seu papel neste estado.</p>
            )}
            {reviews.length > 0 && (
              <ol className="mt-4 grid gap-2 border-t border-il-line pt-3 text-xs">
                {reviews.map((review) => (
                  <li key={review.id}>
                    <strong>{review.decision}</strong> · {new Date(review.createdAt).toLocaleString("pt-BR", { timeZone: "America/Bahia" })}
                    {review.note && <p className="text-neutral-600">{review.note}</p>}
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section className="surface rounded-[1.5rem] p-4" aria-label="Dados da experiência">
            <h2 className="text-sm font-black uppercase tracking-wide">Dados desta versão</h2>
            <fieldset disabled={readOnly} className="mt-3 grid gap-3 text-sm">
              {([
                ["title", "Título", "text"],
                ["summary", "Descrição", "textarea"],
                ["learningObjective", "Objetivo educacional", "textarea"],
                ["authorName", "Autor (nome exibido)", "text"],
                ["changeSummary", "Resumo das alterações desta versão", "textarea"]
              ] as const).map(([key, label, kind]) => (
                <label key={key} className="grid gap-1">
                  <span className="text-xs font-bold uppercase tracking-wide text-neutral-600">{label}</span>
                  {kind === "text" ? (
                    <input className={inputClass} value={meta[key]} onChange={(event) => { setMeta({ ...meta, [key]: event.target.value }); setDirty(true); }} />
                  ) : (
                    <textarea className={cn(inputClass, "min-h-20")} value={meta[key]} onChange={(event) => { setMeta({ ...meta, [key]: event.target.value }); setDirty(true); }} />
                  )}
                </label>
              ))}
              <label className="grid gap-1">
                <span className="text-xs font-bold uppercase tracking-wide text-neutral-600">Especialista (cadastro de instrutores)</span>
                <select className={inputClass} value={meta.authorInstructorId} onChange={(event) => { setMeta({ ...meta, authorInstructorId: event.target.value }); setDirty(true); }}>
                  <option value="">Nenhum</option>
                  {instructors.map((item) => <option key={item.id} value={item.id}>{item.fullName}</option>)}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="grid gap-1">
                  <span className="text-xs font-bold uppercase tracking-wide text-neutral-600">Nível</span>
                  <select className={inputClass} value={meta.difficulty} onChange={(event) => { setMeta({ ...meta, difficulty: event.target.value as Meta["difficulty"] }); setDirty(true); }}>
                    <option value="introductory">Introdutório</option>
                    <option value="intermediate">Intermediário</option>
                    <option value="advanced">Avançado</option>
                  </select>
                </label>
                <label className="grid gap-1">
                  <span className="text-xs font-bold uppercase tracking-wide text-neutral-600">Minutos</span>
                  <input type="number" min={1} max={240} className={inputClass} value={meta.estimatedMinutes ?? ""} onChange={(event) => { setMeta({ ...meta, estimatedMinutes: event.target.value ? Number(event.target.value) : null }); setDirty(true); }} />
                </label>
              </div>
              <label className="grid gap-1">
                <span className="text-xs font-bold uppercase tracking-wide text-neutral-600">Capa</span>
                <select className={inputClass} value={meta.coverMediaId} onChange={(event) => { setMeta({ ...meta, coverMediaId: event.target.value }); setDirty(true); }}>
                  <option value="">Sem capa</option>
                  {media.filter((item) => item.kind === "image").map((item) => <option key={item.id} value={item.id}>{item.altText ?? item.id}</option>)}
                </select>
              </label>
              <label className="grid gap-1">
                <span className="text-xs font-bold uppercase tracking-wide text-neutral-600">Bloco inicial</span>
                <select className={inputClass} value={meta.entryBlockKey} onChange={(event) => { setMeta({ ...meta, entryBlockKey: event.target.value }); setDirty(true); }}>
                  <option value="">Primeiro da sequência</option>
                  {blocks.map((block) => <option key={block.uid} value={block.blockKey}>{block.blockKey}</option>)}
                </select>
              </label>
              <label className="flex items-center gap-2 font-semibold">
                <input type="checkbox" checked={meta.isSimulation} onChange={(event) => { setMeta({ ...meta, isSimulation: event.target.checked }); setDirty(true); }} className="h-4 w-4 accent-il-goldDark" />
                Simulação com situação/paciente fictício
              </label>
            </fieldset>
          </section>
        </aside>
      </div>
    </div>
  );
}
