"use client";

import { ImagePlus } from "lucide-react";
import { useEffect, useState } from "react";

const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const maxBytes = 10 * 1024 * 1024;

export function WorkshopCoverUpload({ currentUrl }: { currentUrl?: string | null }) {
  const [preview, setPreview] = useState<string | null>(currentUrl ?? null);
  const [message, setMessage] = useState("Use uma imagem vertical em 1080 x 1350 px, JPG, PNG ou WebP.");

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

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
            Essa imagem sera usada nos cards verticais do portal. Ao editar, deixe sem arquivo para manter a imagem atual.
          </span>
        </span>
        <input
          name="coverFile"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          onChange={(event) => {
            const input = event.currentTarget;
            const file = input.files?.[0];
            input.setCustomValidity("");
            if (preview) URL.revokeObjectURL(preview);
            setPreview(null);

            if (!file) {
              setMessage("Use uma imagem vertical em 1080 x 1350 px, JPG, PNG ou WebP.");
              return;
            }

            if (!allowedTypes.has(file.type)) {
              const error = "Envie a capa em JPG, PNG ou WebP.";
              setMessage(error);
              input.setCustomValidity(error);
              input.reportValidity();
              return;
            }

            if (file.size > maxBytes) {
              const error = "A imagem deve ter no maximo 10 MB.";
              setMessage(error);
              input.setCustomValidity(error);
              input.reportValidity();
              return;
            }

            const url = URL.createObjectURL(file);
            const image = new Image();
            image.onload = () => {
              if (image.width === 1080 && image.height === 1350) {
                setMessage("Imagem pronta para upload: 1080 x 1350 px.");
                input.setCustomValidity("");
              } else {
                const error = `A imagem selecionada tem ${image.width} x ${image.height} px. Ajuste para 1080 x 1350 px antes de publicar.`;
                setMessage(error);
                input.setCustomValidity(error);
                input.reportValidity();
              }
              setPreview(url);
            };
            image.onerror = () => {
              const error = "Nao foi possivel ler essa imagem. Tente outro arquivo JPG, PNG ou WebP.";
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
