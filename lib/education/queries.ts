// Consultas da área educacional feitas com o cliente DO USUÁRIO (sujeitas a RLS).
// Falhas (por exemplo, migração 007 ainda não aplicada) viram listas vazias e um aviso,
// sem derrubar a página.
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { AccessGrant, ExperienceAccessLevel } from "@/lib/education/access";

export type TermsVersion = { id: string; kind: "terms" | "privacy"; version: string; title: string; content: string; legalApprovalStatus: "pending" | "approved" };
export type EducationCategory = { id: string; name: string; slug: string; description: string | null };

export type CatalogItem = {
  id: string;
  slug: string;
  kind: string;
  accessLevel: ExperienceAccessLevel;
  categoryId: string | null;
  isSponsored: boolean;
  version: { id: string; title: string; summary: string | null; difficulty: string; estimatedMinutes: number | null; isSimulation: boolean; publishedAt: string | null } | null;
};

export type ProgressItem = {
  id: string;
  experienceId: string;
  versionId: string;
  status: "inProgress" | "completed" | "abandoned";
  currentBlockKey: string | null;
  visitedBlockKeys: string[];
  startedAt: string;
  lastActivityAt: string;
  completedAt: string | null;
};

type Result<T> = { data: T; failed: boolean };

async function safe<T>(fallback: T, run: () => PromiseLike<{ data: unknown; error: unknown }>): Promise<Result<T>> {
  try {
    const { data, error } = await run();
    if (error) return { data: fallback, failed: true };
    return { data: (data as T) ?? fallback, failed: false };
  } catch {
    return { data: fallback, failed: true };
  }
}

export async function getCurrentTerms() {
  const supabase = await createSupabaseServerClient();
  return safe<TermsVersion[]>([], () =>
    supabase.from("educationTermsVersions").select("id,kind,version,title,content,legalApprovalStatus").eq("isCurrent", true).order("kind")
  );
}

export async function getEducationCategories() {
  const supabase = await createSupabaseServerClient();
  return safe<EducationCategory[]>([], () =>
    supabase.from("educationCategories").select("id,name,slug,description").eq("isActive", true).order("displayOrder")
  );
}

const catalogSelect =
  "id,slug,kind,accessLevel,categoryId,isSponsored,version:educationExperienceVersions!educationExperiences_currentVersion_fk(id,title,summary,difficulty,estimatedMinutes,isSimulation,publishedAt)";

export async function getCatalog() {
  const supabase = await createSupabaseServerClient();
  const result = await safe<CatalogItem[]>([], () =>
    supabase.from("educationExperiences").select(catalogSelect).not("currentVersionId", "is", null).is("archivedAt", null)
  );
  return { ...result, data: result.data.filter((item) => item.version) };
}

export async function getStudentData(userId: string) {
  const supabase = await createSupabaseServerClient();
  const [progress, favorites, grants] = await Promise.all([
    safe<ProgressItem[]>([], () =>
      supabase
        .from("educationProgress")
        .select("id,experienceId,versionId,status,currentBlockKey,visitedBlockKeys,startedAt,lastActivityAt,completedAt")
        .eq("userId", userId)
        .order("lastActivityAt", { ascending: false })
        .limit(50)
    ),
    safe<Array<{ experienceId: string; createdAt: string }>>([], () =>
      supabase.from("educationFavorites").select("experienceId,createdAt").eq("userId", userId).order("createdAt", { ascending: false })
    ),
    safe<AccessGrant[]>([], () =>
      supabase.from("educationAccessGrants").select("id,source,scopeType,scopeId,startsAt,endsAt,revokedAt").eq("userId", userId)
    )
  ]);
  return {
    progress: progress.data,
    favorites: favorites.data,
    grants: grants.data,
    failed: progress.failed || favorites.failed || grants.failed
  };
}

export type ExperienceDetail = CatalogItem & {
  version: (NonNullable<CatalogItem["version"]> & { learningObjective: string | null; authorName: string | null; references: unknown }) | null;
};

export async function getExperienceBySlug(slug: string) {
  const supabase = await createSupabaseServerClient();
  return safe<ExperienceDetail | null>(null, () =>
    supabase
      .from("educationExperiences")
      .select(
        "id,slug,kind,accessLevel,categoryId,isSponsored,version:educationExperienceVersions!educationExperiences_currentVersion_fk(id,title,summary,difficulty,estimatedMinutes,isSimulation,publishedAt,learningObjective,authorName,references)"
      )
      .eq("slug", slug)
      .maybeSingle()
  );
}
