"use client";

import { ImagePlus } from "lucide-react";
import { useEffect, useState } from "react";

const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const maxOriginalBytes = 25 * 1024 * 1024;
const maxUploadBytes = 4 * 1024 * 1024;
const expectedWidth = 1080;
const expectedHeight = 1350;
const fallbackMessage = "Use uma imagem vertical em 1080 x 1350 px, JPG, PNG ou WebP.";

export function WorkshopCoverUpload({ currentUrl }: { currentUrl?: string | null }) {
  const [preview, setPreview] = useState<string | null>(currentUrl ?? null);
  const [message, setMessage] = useState(fallbackMessage);

  useEffect(() => {
    return () => {
      if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  function replacePreview(url: string | null) {
    setPreview((current) => {
      if (current?.startsWith("blob:")) URL.revokeObjectURL(current);
      return url;
    });
  }

  return (
    <div className="grid gap-3 rounded-md border border-il-line bg-white p-4">
      <div>
        <span className="text-sm font-black text-il-black">Imagem do workshop</span>
        <p className="mt-1 text-xs text-neutral-600">{message}</p>
      </div>
      <label className="focus-ring grid cursor-pointer gap-3 rounded-md border border-dashed border-il-line bg-il-paper p-4 text-sm font-semibold text-il-black md:grid-cols-[160px_1fr] md:items-center">
        <span className="relative grid aspect-[4/5] place-items-center overflow-hidden rounded-md bg-il-black text-white">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="" className="h-full w-full object-cover" />
          ) : (
            <ImagePlus className="h-8 w-8" />
          )}
        </span>
        <span>
          <span className="block">{currentUrl ? "Trocar arquivo 1080x1350" : "Selecionar arquivo 1080x1350"}</span>
          <span className="mt-1 block text-xs font-normal text-neutral-600">
            Essa imagem será usada nos cards verticais do portal. Ao editar, deixe sem arquivo para manter a imagem atual.
          </span>
        </span>
        <input
          name="coverFile"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          onChange={async (event) => {
            const input = event.currentTarget;
            const file = input.files?.[0];
            input.setCustomValidity("");
            replacePreview(null);

            if (!file) {
              setMessage(fallbackMessage);
              return;
            }

            if (!allowedTypes.has(file.type)) {
              const error = "Envie a capa em JPG, PNG ou WebP.";
              setMessage(error);
              input.setCustomValidity(error);
              input.reportValidity();
              return;
            }

            if (file.size > maxOriginalBytes) {
              const error = "A imagem original deve ter no máximo 25 MB.";
              setMessage(error);
              input.setCustomValidity(error);
              input.reportValidity();
              return;
            }

            const url = URL.createObjectURL(file);
            const image = new Image();
            image.onload = async () => {
              try {
                if (image.width !== expectedWidth || image.height !== expectedHeight) {
                  const error = `A imagem selecionada tem ${image.width} x ${image.height} px. Ajuste para 1080 x 1350 px antes de publicar.`;
                  setMessage(error);
                  input.setCustomValidity(error);
                  input.reportValidity();
                  replacePreview(url);
                  return;
                }

                const optimizedFile = await optimizeCoverFile(file, image);
                if (optimizedFile.size > maxUploadBytes) {
                  const error = "A imagem ficou pesada mesmo depois da otimização. Exporte em JPG 1080 x 1350 e tente novamente.";
                  setMessage(error);
                  input.setCustomValidity(error);
                  input.reportValidity();
                  URL.revokeObjectURL(url);
                  return;
                }

                const dataTransfer = new DataTransfer();
                dataTransfer.items.add(optimizedFile);
                input.files = dataTransfer.files;

                const optimizedPreview = URL.createObjectURL(optimizedFile);
                URL.revokeObjectURL(url);
                replacePreview(optimizedPreview);
                setMessage(
                  `Imagem pronta para upload: 1080 x 1350 px, otimizada para ${(optimizedFile.size / 1024 / 1024).toFixed(1)} MB.`
                );
                input.setCustomValidity("");
              } catch {
                const error = "Não foi possível otimizar essa imagem. Tente exportar em JPG 1080 x 1350 px.";
                setMessage(error);
                input.setCustomValidity(error);
                input.reportValidity();
                URL.revokeObjectURL(url);
              }
            };
            image.onerror = () => {
              const error = "Não foi possível ler essa imagem. Tente outro arquivo JPG, PNG ou WebP.";
              setMessage(error);
              input.setCustomValidity(error);
              input.reportValidity();
              URL.revokeObjectURL(url);
            };
            image.src = url;
          }}
        />
      </label>
    </div>
  );
}

async function optimizeCoverFile(file: File, image: HTMLImageElement) {
  const canvas = document.createElement("canvas");
  canvas.width = expectedWidth;
  canvas.height = expectedHeight;

  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas indisponível.");

  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, expectedWidth, expectedHeight);

  const qualities = [0.9, 0.82, 0.74, 0.66, 0.58];
  let bestBlob: Blob | null = null;

  for (const quality of qualities) {
    const blob = await canvasToJpegBlob(canvas, quality);
    bestBlob = blob;
    if (blob.size <= maxUploadBytes) break;
  }

  if (!bestBlob) throw new Error("Imagem inválida.");
  return new File([bestBlob], toJpegName(file.name), {
    type: "image/jpeg",
    lastModified: Date.now()
  });
}

function canvasToJpegBlob(canvas: HTMLCanvasElement, quality: number) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Não foi possível gerar a imagem."));
      },
      "image/jpeg",
      quality
    );
  });
}

function toJpegName(name: string) {
  const baseName = name.replace(/\.[^.]+$/, "");
  return `${baseName || "workshop-cover"}.jpg`;
}
