import { EducationStaffShell } from "@/components/education/staff/staff-shell";
import { MediaUploadForm } from "@/components/education/staff/staff-forms";
import { staffMediaOptions } from "@/lib/education/editor/data";
import { hasEducationPermission } from "@/lib/education/permissions";
import { loadStaffPage } from "@/lib/education/staff-page";

export const metadata = { title: "Mídias · IL Educação", robots: { index: false, follow: false } };
const buckets: Record<string, string> = { "education-public": "Pública", "education-protected": "Protegida", "education-materials": "Material" };

export default async function MediaLibraryPage() {
  const { context, isInternal } = await loadStaffPage("viewEducationPanel");
  const media = await staffMediaOptions();
  return (
    <EducationStaffShell roles={context.staffRoles} email={context.email} isInternal={isInternal}>
      <h1 className="text-3xl font-black">Mídias</h1>
      <p className="mt-1 max-w-2xl text-neutral-600">Imagens licenciadas e materiais. Não envie fotografias de pacientes reais nem imagens identificáveis. Vídeos entram com a biblioteca de workshops.</p>
      {hasEducationPermission(context.staffRoles, "manageMedia") && <section className="surface mt-6 rounded-[1.5rem] p-6"><MediaUploadForm /></section>}
      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {media.map((item) => (
          <li key={item.id} className="surface overflow-hidden rounded-[1.25rem] text-sm">
            {item.kind === "image" && item.url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={item.url} alt={item.altText ?? ""} className="aspect-video w-full bg-il-mist object-contain" />
            ) : (
              <div className="grid aspect-video place-items-center bg-il-mist text-xs font-bold">{item.mimeType}</div>
            )}
            <div className="grid gap-1 p-3">
              <p className="font-semibold">{item.altText}</p>
              <p className="text-xs text-neutral-600">{buckets[item.bucket ?? ""] ?? "Externa"} · {item.license ?? "licença não informada"}</p>
              <p className="text-xs text-neutral-600">
                {item.isSimulation && "Simulação · "}{item.isSynthetic && "Gerada artificialmente · "}Revisão técnica: {item.technicalReviewStatus === "approved" ? "aprovada" : item.technicalReviewStatus === "rejected" ? "recusada" : "pendente"}
              </p>
            </div>
          </li>
        ))}
        {!media.length && <li className="text-sm text-neutral-600">Nenhuma mídia cadastrada.</li>}
      </ul>
    </EducationStaffShell>
  );
}
