"use client";

// Formulário gerado a partir de lib/education/editor/spec.ts. O editor nunca vê JSON.
import { useState } from "react";
import { ArrowDown, ArrowUp, Copy, Crosshair, Plus, Trash2 } from "lucide-react";
import { nextItemId, type FieldSpec } from "@/lib/education/editor/spec";
import { cn } from "@/lib/utils";

export type MediaOption = { id: string; altText: string | null; url: string | null; kind: string; isSimulation: boolean };
type Obj = Record<string, unknown>;
type Item = { id: string } & Obj;

const inputClass =
  "focus-ring min-h-10 w-full rounded-md border border-il-line bg-white px-3 py-2 text-sm outline-none focus:border-il-goldDark";

function Label({ children, help }: { children: React.ReactNode; help?: string }) {
  return (
    <span className="grid gap-0.5">
      <span className="text-xs font-bold uppercase tracking-wide text-neutral-600">{children}</span>
      {help && <span className="text-xs text-neutral-500">{help}</span>}
    </span>
  );
}

function asItems(value: unknown): Item[] {
  return Array.isArray(value) ? (value.filter((item) => item && typeof item === "object") as Item[]) : [];
}

function ImageField({ spec, value, onChange, media }: { spec: Extract<FieldSpec, { kind: "image" }>; value: unknown; onChange: (value: unknown) => void; media: MediaOption[] }) {
  const image = (value ?? null) as { mediaId?: string; src?: string; alt?: string; isSimulation?: boolean } | null;
  const images = media.filter((item) => item.kind === "image");
  const selected = images.find((item) => item.id === image?.mediaId);
  return (
    <div className="grid gap-2 rounded-xl bg-il-mist/60 p-3">
      <Label>{spec.label}{spec.optional && " (opcional)"}</Label>
      <select
        className={inputClass}
        value={image?.mediaId ?? (image?.src ? "__src" : "")}
        onChange={(event) => {
          const id = event.target.value;
          if (!id) return onChange(spec.optional ? undefined : { alt: image?.alt ?? "", isSimulation: image?.isSimulation ?? false });
          const chosen = images.find((item) => item.id === id);
          onChange({ mediaId: id, alt: image?.alt || chosen?.altText || "", isSimulation: chosen?.isSimulation ?? image?.isSimulation ?? false });
        }}
      >
        <option value="">{spec.optional ? "Sem imagem" : "Escolha uma imagem da biblioteca"}</option>
        {image?.src && <option value="__src">Arquivo do portal: {image.src}</option>}
        {images.map((item) => (
          <option key={item.id} value={item.id}>{item.altText ?? item.id}</option>
        ))}
      </select>
      {selected?.url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={selected.url} alt="" className="max-h-40 w-auto rounded-lg object-contain" />
      )}
      {image && (
        <>
          <input className={inputClass} placeholder="Texto alternativo (descrição para leitores de tela)" value={image.alt ?? ""} maxLength={300} onChange={(event) => onChange({ ...image, alt: event.target.value })} />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={Boolean(image.isSimulation)} onChange={(event) => onChange({ ...image, isSimulation: event.target.checked })} className="accent-il-goldDark" />
            Imagem de simulação (exibe o selo “Simulação educacional fictícia”)
          </label>
        </>
      )}
    </div>
  );
}

function HotspotPicker({ image, items, active, onPick, media }: { image: unknown; items: Item[]; active: number; onPick: (x: number, y: number) => void; media: MediaOption[] }) {
  const ref = image as { mediaId?: string; src?: string } | undefined;
  const url = ref?.mediaId ? media.find((item) => item.id === ref.mediaId)?.url : ref?.src;
  if (!url) return <p className="text-xs text-neutral-500">Escolha a imagem para posicionar os pontos clicando sobre ela.</p>;
  return (
    <div className="grid gap-1">
      <p className="flex items-center gap-1 text-xs font-semibold text-neutral-600"><Crosshair className="h-3.5 w-3.5" aria-hidden /> Clique na imagem para posicionar o ponto {active + 1}.</p>
      <button
        type="button"
        className="relative block cursor-crosshair overflow-hidden rounded-lg ring-1 ring-il-line"
        onClick={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          onPick(Math.round(((event.clientX - box.left) / box.width) * 100) / 100, Math.round(((event.clientY - box.top) / box.height) * 100) / 100);
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt="" className="block w-full" draggable={false} />
        {items.map((item, index) => (
          <span
            key={item.id}
            className={cn("absolute grid h-7 w-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full text-xs font-black ring-2 ring-white", index === active ? "bg-il-black text-white" : "bg-il-gold")}
            style={{ left: `${Number(item.x ?? 0.5) * 100}%`, top: `${Number(item.y ?? 0.5) * 100}%` }}
          >
            {index + 1}
          </span>
        ))}
      </button>
    </div>
  );
}

function ListField({ spec, value, onChange, media, props }: { spec: Extract<FieldSpec, { kind: "list" }>; value: unknown; onChange: (value: unknown) => void; media: MediaOption[]; props: Obj }) {
  const items = asItems(value);
  const [active, setActive] = useState(0);
  const update = (next: Item[]) => onChange(next);
  const setItem = (index: number, item: Item) => update(items.map((current, position) => (position === index ? item : current)));
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-1"><Label help={`De ${spec.min} a ${spec.max}.`}>{spec.label}</Label></legend>
      {spec.picker === "hotspots" && (
        <HotspotPicker
          image={props.image}
          items={items}
          active={Math.min(active, items.length - 1)}
          media={media}
          onPick={(x, y) => items[active] && setItem(active, { ...items[active], x, y })}
        />
      )}
      <ol className="grid gap-2">
        {items.map((item, index) => (
          <li key={item.id} className={cn("grid gap-2 rounded-xl border bg-white p-3", spec.picker && index === active ? "border-il-black" : "border-il-line")} onFocusCapture={() => setActive(index)}>
            <div className="flex items-center justify-between gap-2">
              <button type="button" onClick={() => setActive(index)} className="focus-ring rounded text-xs font-bold uppercase tracking-wide text-il-goldDark">
                {spec.itemLabel} {index + 1} <span className="font-mono normal-case text-neutral-400">({item.id})</span>
              </button>
              <span className="flex gap-1">
                <button type="button" aria-label="Subir" disabled={index === 0} onClick={() => update(items.map((current, position) => (position === index - 1 ? items[index] : position === index ? items[index - 1] : current)))} className="focus-ring grid h-8 w-8 place-items-center rounded-full hover:bg-il-mist disabled:opacity-30"><ArrowUp className="h-4 w-4" aria-hidden /></button>
                <button type="button" aria-label="Descer" disabled={index === items.length - 1} onClick={() => update(items.map((current, position) => (position === index + 1 ? items[index] : position === index ? items[index + 1] : current)))} className="focus-ring grid h-8 w-8 place-items-center rounded-full hover:bg-il-mist disabled:opacity-30"><ArrowDown className="h-4 w-4" aria-hidden /></button>
                <button type="button" aria-label="Remover" disabled={items.length <= spec.min} onClick={() => update(items.filter((_, position) => position !== index))} className="focus-ring grid h-8 w-8 place-items-center rounded-full hover:bg-il-mist disabled:opacity-30"><Trash2 className="h-4 w-4" aria-hidden /></button>
              </span>
            </div>
            <FieldList specs={spec.fields} value={item} onChange={(next) => setItem(index, { ...(next as Item), id: item.id })} media={media} props={props} />
          </li>
        ))}
      </ol>
      {items.length < spec.max && (
        <button
          type="button"
          onClick={() => {
            const base: Item = { id: nextItemId(spec.idPrefix, items) };
            for (const field of spec.fields) {
              if (field.kind === "text" || field.kind === "textarea") if (!field.optional) base[field.key] = `${spec.itemLabel} ${items.length + 1}`;
              if (field.kind === "number") base[field.key] = field.key === "radius" ? 0.1 : field.min <= 0.5 && field.max >= 0.5 ? 0.5 : field.min;
            }
            update([...items, base]);
            setActive(items.length);
          }}
          className="focus-ring inline-flex min-h-9 w-fit items-center gap-1 rounded-full px-3 text-sm font-semibold ring-1 ring-il-line hover:bg-il-mist"
        >
          <Plus className="h-4 w-4" aria-hidden /> Adicionar {spec.itemLabel.toLowerCase()}
        </button>
      )}
    </fieldset>
  );
}

function optionsOf(props: Obj, source: string) {
  return asItems(props[source]).map((item) => ({ id: item.id, label: String(item.label ?? item.id) }));
}

function Field({ spec, value, onChange, media, props }: { spec: FieldSpec; value: unknown; onChange: (value: unknown) => void; media: MediaOption[]; props: Obj }) {
  switch (spec.kind) {
    case "text":
      return (
        <label className="grid gap-1">
          <Label help={spec.help}>{spec.label}{spec.optional && " (opcional)"}</Label>
          <input className={inputClass} value={String(value ?? "")} maxLength={spec.max} onChange={(event) => onChange(event.target.value === "" && spec.optional ? undefined : event.target.value)} />
        </label>
      );
    case "textarea":
      return (
        <label className="grid gap-1">
          <Label help={spec.help}>{spec.label}{spec.optional && " (opcional)"}</Label>
          <textarea className={cn(inputClass, "min-h-24")} value={String(value ?? "")} maxLength={spec.max} onChange={(event) => onChange(event.target.value === "" && spec.optional ? undefined : event.target.value)} />
        </label>
      );
    case "boolean":
      return (
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" checked={Boolean(value)} onChange={(event) => onChange(event.target.checked)} className="h-4 w-4 accent-il-goldDark" />
          {spec.label}
        </label>
      );
    case "number":
      return (
        <label className="grid gap-1">
          <Label>{spec.label}</Label>
          <input type="number" className={inputClass} min={spec.min} max={spec.max} step={spec.step} value={Number(value ?? spec.min)} onChange={(event) => onChange(Number(event.target.value))} />
        </label>
      );
    case "select":
      return (
        <label className="grid gap-1">
          <Label>{spec.label}</Label>
          <select className={inputClass} value={String(value ?? spec.options[0]?.value)} onChange={(event) => onChange(event.target.value)}>
            {spec.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
      );
    case "strings":
      return (
        <label className="grid gap-1">
          <Label help={spec.help}>{spec.label}</Label>
          <textarea className={cn(inputClass, "min-h-24")} value={Array.isArray(value) ? value.join("\n") : ""} onChange={(event) => onChange(event.target.value.split("\n").filter((line, index, all) => line.trim() || index === all.length - 1).slice(0, spec.max))} />
        </label>
      );
    case "image":
      return <ImageField spec={spec} value={value} onChange={onChange} media={media} />;
    case "list":
      return <ListField spec={spec} value={value} onChange={onChange} media={media} props={props} />;
    case "optionSelect": {
      const options = optionsOf(props, spec.source);
      return (
        <label className="grid gap-1">
          <Label>{spec.label}</Label>
          <select className={inputClass} value={String(value ?? "")} onChange={(event) => onChange(event.target.value)}>
            <option value="">Escolha…</option>
            {options.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
          </select>
        </label>
      );
    }
    case "optionMulti": {
      const options = optionsOf(props, spec.source);
      const selected = Array.isArray(value) ? (value as string[]) : [];
      return (
        <fieldset className="grid gap-1">
          <legend><Label>{spec.label}</Label></legend>
          {options.map((option) => (
            <label key={option.id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={selected.includes(option.id)} onChange={() => onChange(selected.includes(option.id) ? selected.filter((item) => item !== option.id) : [...selected, option.id])} className="accent-il-goldDark" />
              {option.label}
            </label>
          ))}
        </fieldset>
      );
    }
    case "optionTexts": {
      const options = optionsOf(props, spec.source);
      const record = (value ?? {}) as Record<string, string>;
      return (
        <fieldset className="grid gap-2">
          <legend><Label help={spec.help}>{spec.label}</Label></legend>
          {options.map((option) => (
            <label key={option.id} className="grid gap-1 text-sm">
              <span className="font-semibold">{option.label}</span>
              <textarea
                className={cn(inputClass, "min-h-16")}
                value={record[option.id] ?? ""}
                maxLength={2000}
                onChange={(event) => {
                  const next = { ...record, [option.id]: event.target.value };
                  if (!event.target.value) delete next[option.id];
                  onChange(next);
                }}
              />
            </label>
          ))}
        </fieldset>
      );
    }
    case "optionOutcomes": {
      const options = optionsOf(props, spec.source);
      const record = (value ?? {}) as Record<string, string>;
      return (
        <fieldset className="grid gap-2">
          <legend><Label help="Opcional. Define a mensagem exibida ao aluno e a pontuação.">{spec.label}</Label></legend>
          {options.map((option) => (
            <label key={option.id} className="grid gap-1 text-sm sm:grid-cols-[1fr_14rem] sm:items-center">
              <span className="font-semibold">{option.label}</span>
              <select
                className={inputClass}
                value={record[option.id] ?? ""}
                onChange={(event) => {
                  const next = { ...record, [option.id]: event.target.value };
                  if (!event.target.value) delete next[option.id];
                  onChange(next);
                }}
              >
                <option value="">Sem classificação</option>
                <option value="recommended">Mais indicada</option>
                <option value="acceptable">Aceitável, com ressalvas</option>
                <option value="notRecommended">Não indicada</option>
              </select>
            </label>
          ))}
        </fieldset>
      );
    }
    case "order": {
      const options = optionsOf(props, spec.source);
      const order = (Array.isArray(value) ? (value as string[]) : []).filter((id) => options.some((option) => option.id === id));
      const full = [...order, ...options.map((option) => option.id).filter((id) => !order.includes(id))];
      const label = (id: string) => options.find((option) => option.id === id)?.label ?? id;
      return (
        <fieldset className="grid gap-1">
          <legend><Label>{spec.label}</Label></legend>
          <ol className="grid gap-1">
            {full.map((id, index) => (
              <li key={id} className="flex items-center gap-2 rounded-lg bg-white px-3 py-1.5 text-sm ring-1 ring-il-line">
                <span className="w-5 font-black">{index + 1}.</span>
                <span className="flex-1">{label(id)}</span>
                <button type="button" aria-label={`Subir ${label(id)}`} disabled={index === 0} onClick={() => { const next = [...full]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; onChange(next); }} className="focus-ring grid h-8 w-8 place-items-center rounded-full disabled:opacity-30"><ArrowUp className="h-4 w-4" aria-hidden /></button>
                <button type="button" aria-label={`Descer ${label(id)}`} disabled={index === full.length - 1} onClick={() => { const next = [...full]; [next[index + 1], next[index]] = [next[index], next[index + 1]]; onChange(next); }} className="focus-ring grid h-8 w-8 place-items-center rounded-full disabled:opacity-30"><ArrowDown className="h-4 w-4" aria-hidden /></button>
              </li>
            ))}
          </ol>
          {order.length !== full.length && <p className="text-xs text-neutral-500">Ajuste a ordem e ela será salva.</p>}
        </fieldset>
      );
    }
    case "pairs": {
      const left = optionsOf(props, spec.left);
      const right = optionsOf(props, spec.right);
      const record = (value ?? {}) as Record<string, string>;
      return (
        <fieldset className="grid gap-2">
          <legend><Label>{spec.label}</Label></legend>
          {left.map((item) => (
            <label key={item.id} className="grid gap-1 text-sm sm:grid-cols-[1fr_1fr] sm:items-center">
              <span className="font-semibold">{item.label}</span>
              <select className={inputClass} value={record[item.id] ?? ""} onChange={(event) => onChange({ ...record, [item.id]: event.target.value })}>
                <option value="">Escolha o par…</option>
                {right.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
              </select>
            </label>
          ))}
        </fieldset>
      );
    }
  }
}

export function FieldList({ specs, value, onChange, media, props }: { specs: FieldSpec[]; value: unknown; onChange: (value: Obj) => void; media: MediaOption[]; props: Obj }) {
  const object = (value ?? {}) as Obj;
  return (
    <div className="grid gap-3">
      {specs.map((spec) => (
        <Field
          key={spec.key}
          spec={spec}
          value={object[spec.key]}
          media={media}
          props={props}
          onChange={(next) => {
            const copy = { ...object };
            if (next === undefined) delete copy[spec.key];
            else copy[spec.key] = next;
            onChange(copy);
          }}
        />
      ))}
    </div>
  );
}

export function DuplicateIcon() {
  return <Copy className="h-4 w-4" aria-hidden />;
}
