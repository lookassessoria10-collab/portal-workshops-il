"use client";

/* eslint-disable @next/next/no-img-element -- prévia local (blob) da arte recortada. */
import { ImagePlus } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { saveAdAction } from "@/app/actions/ads";
import { AdSquare, AdStrip, SponsoredFeedCard } from "@/components/public/ads/ad-units";
import { HeroAdPreview } from "@/components/public/ads/hero-carousel";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { adPlacementInfo, adPlacements, type AdKind, type AdPlacement, type PublicAd } from "@/lib/ads/placements";

export type AdFormValues = {
  id?: string;
  name: string;
  advertiser: string;
  kind: AdKind;
  placement: AdPlacement;
  headline: string;
  body: string;
  ctaLabel: string;
  targetUrl: string;
  imageAlt: string;
  imageUrl: string | null;
  workshopId: string;
  startsAt: string;
  endsAt: string;
  status: "active" | "paused";
  weight: number;
};

const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

export function AdForm({ initial, workshops }: { initial: AdFormValues; workshops: Array<{ id: string; label: string }> }) {
  const [values, setValues] = useState(initial);
  const [preview, setPreview] = useState<string | null>(initial.imageUrl);
  const [imageMessage, setImageMessage] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const info = adPlacementInfo[values.placement];

  useEffect(() => {
    return () => {
      if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  function update<K extends keyof AdFormValues>(key: K, value: AdFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  async function prepareImage(file: File | undefined, placement: AdPlacement) {
    const input = fileRef.current;
    if (!input || !file) return;
    input.setCustomValidity("");
    if (!allowedTypes.has(file.type)) {
      input.value = "";
      setImageMessage("Envie a arte em JPG, PNG ou WebP.");
      return;
    }
    setProcessing(true);
    try {
      const { width, height } = adPlacementInfo[placement].format;
      const blob = await cropToFormat(file, width, height);
      const prepared = new File([blob], `anuncio-${width}x${height}.jpg`, { type: "image/jpeg" });
      const transfer = new DataTransfer();
      transfer.items.add(prepared);
      input.files = transfer.files;
      setPreview((current) => {
        if (current?.startsWith("blob:")) URL.revokeObjectURL(current);
        return URL.createObjectURL(prepared);
      });
      setImageMessage(`Arte ajustada para ${width} x ${height} px (recorte centralizado).`);
    } catch {
      input.value = "";
      setImageMessage("Não foi possível ler esta imagem. Tente outro arquivo.");
    } finally {
      setProcessing(false);
    }
  }

  const previewAd: PublicAd = useMemo(
    () => ({
      id: "00000000-0000-4000-8000-000000000000",
      advertiser: values.advertiser || "Anunciante",
      kind: values.kind,
      placement: values.placement,
      headline: values.headline || null,
      body: values.body || null,
      ctaLabel: values.ctaLabel || null,
      targetUrl: values.targetUrl || "/",
      imageUrl: preview,
      imageAlt: values.imageAlt || null,
      workshopId: null,
      weight: values.weight
    }),
    [values, preview]
  );

  return (
    <form action={saveAdAction} className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
      {values.id && <input type="hidden" name="id" value={values.id} />}
      <div className="lg-panel lg-sheen grid gap-5 rounded-[1.75rem] p-5 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Espaço do anúncio">
            <Select
              name="placement"
              value={values.placement}
              onChange={(event) => {
                const placement = event.target.value as AdPlacement;
                update("placement", placement);
                if (fileRef.current?.files?.length) {
                  fileRef.current.value = "";
                  setPreview(initial.placement === placement ? initial.imageUrl : null);
                  setImageMessage("O formato mudou: envie a arte novamente para este espaço.");
                }
              }}
            >
              {adPlacements.map((placement) => (
                <option key={placement} value={placement}>
                  {adPlacementInfo[placement].label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Tipo">
            <Select name="kind" value={values.kind} onChange={(event) => update("kind", event.target.value as AdKind)}>
              <option value="sponsored">Patrocinado (parceiro ou marca)</option>
              <option value="house">Destaque IL (comunicação da própria IL)</option>
            </Select>
          </Field>
        </div>
        <p className="-mt-2 rounded-2xl bg-white/60 p-3 text-xs leading-5 text-neutral-600 ring-1 ring-white">
          <strong className="text-il-black">{info.where}.</strong> Formato: {info.format.label}. {info.tip}
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nome interno" help="Só a equipe vê. Ex.: Campanha dezembro · Marca X">
            <Input name="name" required maxLength={120} value={values.name} onChange={(event) => update("name", event.target.value)} />
          </Field>
          <Field label="Anunciante" help="Aparece no rótulo “Patrocinado · Anunciante”.">
            <Input name="advertiser" required maxLength={80} value={values.advertiser} onChange={(event) => update("advertiser", event.target.value)} />
          </Field>
        </div>

        <div className="grid gap-3 rounded-2xl bg-white/60 p-4 ring-1 ring-white">
          <span className="text-sm font-semibold">Arte ({info.format.label})</span>
          <label className="focus-ring grid cursor-pointer gap-3 rounded-2xl border border-dashed border-il-line bg-white/70 p-4 text-sm font-semibold sm:grid-cols-[140px_1fr] sm:items-center">
            <span className="grid aspect-square place-items-center overflow-hidden rounded-xl bg-il-black text-white">
              {preview ? <img src={preview} alt="" className="h-full w-full object-cover" /> : <ImagePlus className="h-7 w-7" aria-hidden />}
            </span>
            <span>
              <span className="block">{processing ? "Ajustando a arte…" : preview ? "Trocar arte" : "Selecionar arte"}</span>
              <span className="mt-1 block text-xs font-normal text-neutral-600">
                {imageMessage ?? "JPG, PNG ou WebP. A imagem é recortada no centro e ajustada ao tamanho exato do espaço."}
              </span>
            </span>
            <input
              ref={fileRef}
              name="imageFile"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={(event) => prepareImage(event.currentTarget.files?.[0], values.placement)}
            />
          </label>
          <Field label="Descrição da imagem (acessibilidade)">
            <Input name="imageAlt" maxLength={160} value={values.imageAlt} onChange={(event) => update("imageAlt", event.target.value)} placeholder="Ex.: Frasco do produto sobre fundo dourado" />
          </Field>
        </div>

        <div className="grid gap-4">
          <Field label="Título (opcional)">
            <Input name="headline" maxLength={90} value={values.headline} onChange={(event) => update("headline", event.target.value)} />
          </Field>
          <Field label="Texto de apoio (opcional)">
            <Textarea name="body" maxLength={220} value={values.body} onChange={(event) => update("body", event.target.value)} className="min-h-20" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-[minmax(0,0.6fr)_minmax(0,1.4fr)]">
            <Field label="Texto do botão">
              <Input name="ctaLabel" maxLength={30} value={values.ctaLabel} onChange={(event) => update("ctaLabel", event.target.value)} placeholder="Saiba mais" />
            </Field>
            <Field label="Link de destino" help="https://site-do-anunciante ou um caminho do portal, ex.: /workshops/nome">
              <Input name="targetUrl" required maxLength={500} value={values.targetUrl} onChange={(event) => update("targetUrl", event.target.value)} />
            </Field>
          </div>
        </div>

        {info.workshopTarget && (
          <Field label="Mostrar em" help="Direcionado: aparece só na página desse workshop e tem prioridade sobre os gerais.">
            <Select name="workshopId" value={values.workshopId} onChange={(event) => update("workshopId", event.target.value)}>
              <option value="">Todas as páginas de workshop</option>
              {workshops.map((workshop) => (
                <option key={workshop.id} value={workshop.id}>
                  {workshop.label}
                </option>
              ))}
            </Select>
          </Field>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Início (Salvador)">
            <Input name="startsAt" type="datetime-local" required value={values.startsAt} onChange={(event) => update("startsAt", event.target.value)} />
          </Field>
          <Field label="Término (opcional)">
            <Input name="endsAt" type="datetime-local" value={values.endsAt} onChange={(event) => update("endsAt", event.target.value)} />
          </Field>
          <Field label="Situação">
            <Select name="status" value={values.status} onChange={(event) => update("status", event.target.value as "active" | "paused")}>
              <option value="active">Ativo</option>
              <option value="paused">Pausado</option>
            </Select>
          </Field>
          <Field label="Peso no rodízio" help="1 a 10. Maior aparece mais vezes.">
            <Input name="weight" type="number" min={1} max={10} required value={values.weight} onChange={(event) => update("weight", Number(event.target.value) || 1)} />
          </Field>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" variant="gold" aria-disabled={processing} className="min-w-[11rem]">
            {values.id ? "Salvar alterações" : "Publicar anúncio"}
          </Button>
          <Link href="/painel/anuncios" className="focus-ring inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold hover:bg-white/70">
            Cancelar
          </Link>
        </div>
      </div>

      <div className="xl:sticky xl:top-[5.5rem] xl:self-start">
        <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-il-goldDark">Prévia no portal</p>
        <div className="pointer-events-none select-none" aria-hidden>
          {values.placement === "home_hero" && <HeroAdPreview ad={previewAd} />}
          {values.placement === "home_feed" && (
            <div className="mx-auto max-w-[22rem]">
              <SponsoredFeedCard ad={previewAd} enabled={false} pageType="home" />
            </div>
          )}
          {(values.placement === "home_strip" || values.placement === "success_page") && <AdStrip ad={previewAd} enabled={false} pageType="home" />}
          {values.placement === "workshop_sidebar" && (
            <div className="mx-auto max-w-[22rem]">
              <AdSquare ad={previewAd} enabled={false} pageType="workshop_detail" />
            </div>
          )}
        </div>
        <p className="mt-3 text-xs leading-5 text-neutral-600">
          O rótulo “{values.kind === "house" ? "Destaque IL" : "Patrocinado"}” é sempre exibido. Exibições contam quando o anúncio fica ao menos metade visível por 1 segundo; cliques passam pelo portal antes de abrir o destino.
        </p>
      </div>
    </form>
  );
}

async function cropToFormat(file: File, width: number, height: number) {
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = reject;
      element.src = url;
    });
    const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
    const sourceWidth = width / scale;
    const sourceHeight = height / scale;
    const sourceX = (image.naturalWidth - sourceWidth) / 2;
    const sourceY = (image.naturalHeight - sourceHeight) / 2;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("canvas");
    context.fillStyle = "#111111";
    context.fillRect(0, 0, width, height);
    context.drawImage(image, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, width, height);
    for (const quality of [0.9, 0.82, 0.72, 0.6]) {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
      if (blob && blob.size <= 4.5 * 1024 * 1024) return blob;
    }
    throw new Error("size");
  } finally {
    URL.revokeObjectURL(url);
  }
}
