// Sessão educacional no servidor. Usa o mesmo Supabase Auth do portal, mas NUNCA consulta
// nem depende de "profiles" (usuários internos). A autorização vem das tabelas
// educationProfiles / educationStaffRoles (RLS), nunca de user_metadata.
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { StudyPreferences } from "@/lib/education/schemas";
import { hasEducationPermission, isEducationStaffRole, type EducationPermission, type EducationStaffRole } from "@/lib/education/permissions";
import type { StudentStatus } from "@/lib/education/access";

export type EducationProfile = {
  id: string;
  fullName: string;
  profession: string;
  state: string | null;
  city: string | null;
  preferences: Partial<StudyPreferences>;
  marketingOptInAt: string | null;
  status: StudentStatus;
  deletionRequestedAt: string | null;
};

export type EducationContext = {
  userId: string;
  email: string | null;
  profile: EducationProfile | null;
  staffRoles: EducationStaffRole[];
  acceptedCurrentTerms: boolean;
};

export async function getEducationContext(): Promise<EducationContext | null> {
  const supabase = await createSupabaseServerClient();
  // getUser() valida o token no servidor do Auth (não confiar em getSession no servidor).
  const { data: userData } = await supabase.auth.getUser();
  const user = userData.user;
  if (!user) return null;

  const [profileResult, rolesResult, termsResult] = await Promise.all([
    supabase
      .from("educationProfiles")
      .select("id,fullName,profession,state,city,preferences,marketingOptInAt,status,deletionRequestedAt")
      .eq("id", user.id)
      .maybeSingle(),
    supabase.from("educationStaffRoles").select("role").eq("userId", user.id).eq("isActive", true).is("revokedAt", null),
    supabase.rpc("education_has_accepted_current_terms")
  ]);

  const staffRoles = ((rolesResult.data ?? []) as Array<{ role: string }>)
    .map((row) => row.role)
    .filter(isEducationStaffRole);

  return {
    userId: user.id,
    email: user.email ?? null,
    profile: (profileResult.data as EducationProfile | null) ?? null,
    staffRoles,
    acceptedCurrentTerms: termsResult.data === true
  };
}

export type StudentRequirement = {
  /** Caminho para voltar depois do login. */
  next?: string;
  /** Permite entrar na tela de completar perfil sem perfil ainda criado. */
  allowMissingProfile?: boolean;
};

export type ActiveStudentContext = EducationContext & { profile: EducationProfile };

export async function requireEducationStudent(options: StudentRequirement & { allowMissingProfile: true }): Promise<EducationContext>;
export async function requireEducationStudent(options?: StudentRequirement & { allowMissingProfile?: false }): Promise<ActiveStudentContext>;
export async function requireEducationStudent(options: StudentRequirement = {}): Promise<EducationContext> {
  const context = await getEducationContext();
  const next = options.next ?? "/educacao/inicio";
  if (!context) redirect(`/educacao/entrar?next=${encodeURIComponent(next)}`);
  if (!context.profile) {
    if (options.allowMissingProfile) return context;
    redirect("/educacao/boas-vindas");
  }
  if (context.profile.status !== "active") redirect("/educacao/acesso-suspenso");
  if (!context.acceptedCurrentTerms && !options.allowMissingProfile) redirect("/educacao/boas-vindas?termos=1");
  return context;
}

export async function requireEducationStaff(permission: EducationPermission) {
  const context = await getEducationContext();
  if (!context) redirect(`/educacao/entrar?next=${encodeURIComponent("/painel/educacao")}`);
  if (!hasEducationPermission(context.staffRoles, permission)) redirect("/educacao/sem-permissao");
  return context;
}

/** Permissão individual de publicar sem revisão técnica. Quem decide é o banco; em dúvida, não. */
export async function canPublishDirectly(): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("education_can_publish_directly");
  return !error && data === true;
}
