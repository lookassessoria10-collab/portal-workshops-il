import Link from "next/link";
import { notFound } from "next/navigation";
import { ExperienceEditor } from "@/components/education/staff/experience-editor";
import { EducationStaffShell } from "@/components/education/staff/staff-shell";
import { ExperienceSettings } from "@/components/education/staff/staff-forms";
import { canPublishDirectly } from "@/lib/education/auth";
import { editorialStatusLabels } from "@/lib/education/editorial";
import { loadEditor, staffMediaOptions } from "@/lib/education/editor/data";
import { hasEducationPermission } from "@/lib/education/permissions";
import { getEducationCategories } from "@/lib/education/queries";
import { loadStaffPage } from "@/lib/education/staff-page";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata = { title: "Editor · IL Educação", robots: { index: false, follow: false } };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function ExperienceEditorPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!UUID.test(id)) notFound();
  const { context, isInternal } = await loadStaffPage("viewEducationPanel");
  const versionId = query.versao && UUID.test(query.versao) ? query.versao : undefined;
  const supabase = await createSupabaseServerClient();
  const [data, media, categories, instructors, direct] = await Promise.all([
    loadEditor(id, versionId),
    staffMediaOptions(),
    getEducationCategories(),
    supabase.from("instructors").select("id,fullName").eq("isActive", true).order("fullName"),
    canPublishDirectly()
  ]);
  if (!data) notFound();
  const { experience, version } = data;
  const canEdit = hasEducationPermission(context.staffRoles, "editExperiences");
  return (
    <EducationStaffShell roles={context.staffRoles} email={context.email} isInternal={isInternal}>
      <Link href="/painel/educacao/experiencias" className="focus-ring rounded text-sm font-semibold">← Experiências</Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black">{version?.title ?? experience.slug}</h1>
          <p className="font-mono text-xs text-neutral-500">/educacao/experiencias/{experience.slug}</p>
        </div>
        <nav aria-label="Versões" className="flex flex-wrap gap-1 text-xs">
          {[...experience.versions].sort((a, b) => b.versionNumber - a.versionNumber).map((item) => (
            <Link key={item.id} href={`/painel/educacao/experiencias/${experience.id}?versao=${item.id}`} aria-current={item.id === version?.id ? "page" : undefined} className={`focus-ring rounded-full px-3 py-1.5 font-semibold ring-1 ${item.id === version?.id ? "bg-il-black text-white ring-il-black" : "ring-il-line"}`}>
              v{item.versionNumber} · {editorialStatusLabels[item.editorialStatus]}
            </Link>
          ))}
        </nav>
      </div>
      {canEdit && (
        <section className="surface mt-5 rounded-[1.5rem] p-4" aria-label="Configurações da experiência">
          <ExperienceSettings experience={experience} categories={categories.data} />
        </section>
      )}
      <div className="mt-5">
        {version ? (
          <ExperienceEditor
            key={`${version.id}:${version.updatedAt}:${version.editorialStatus}`}
            experience={experience}
            version={version}
            initialBlocks={data.blocks}
            reviews={data.reviews}
            roles={context.staffRoles}
            userId={context.userId}
            canPublishDirectly={direct}
            media={media.map((item) => ({ id: item.id, altText: item.altText, url: item.url, kind: item.kind, isSimulation: item.isSimulation }))}
            instructors={(instructors.data ?? []) as Array<{ id: string; fullName: string }>}
          />
        ) : (
          <p className="text-sm">Esta experiência ainda não tem versões.</p>
        )}
      </div>
    </EducationStaffShell>
  );
}
