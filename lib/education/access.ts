// Avaliação de acesso por benefícios. Espelha education_user_has_grant /
// education_can_access_experience (SQL). O banco é a fonte de verdade (RLS); esta função
// serve para o servidor decidir antes de gravar progresso e para exibir estados na interface.

export type ExperienceAccessLevel = "public" | "free" | "premium";
export type GrantScopeType = "allPremium" | "category" | "experience";
export type GrantSource = "invitation" | "manual" | "workshop" | "subscription" | "sponsorship";

export type AccessGrant = {
  id: string;
  source: GrantSource;
  scopeType: GrantScopeType;
  scopeId: string | null;
  startsAt: string;
  endsAt: string | null;
  revokedAt: string | null;
};

export type AccessTarget = {
  id: string;
  accessLevel: ExperienceAccessLevel;
  categoryId: string | null;
};

export type StudentStatus = "active" | "suspended" | "revoked";

export function isGrantActive(grant: AccessGrant, now: Date = new Date()) {
  if (grant.revokedAt) return false;
  if (new Date(grant.startsAt).getTime() > now.getTime()) return false;
  if (grant.endsAt && new Date(grant.endsAt).getTime() <= now.getTime()) return false;
  return true;
}

export function grantCovers(grant: AccessGrant, target: AccessTarget) {
  if (grant.scopeType === "allPremium") return true;
  if (grant.scopeType === "experience") return grant.scopeId === target.id;
  return grant.scopeId !== null && grant.scopeId === target.categoryId;
}

export type AccessDecision =
  | { allowed: true; reason: "public" | "free" | "grant"; grantId?: string }
  | { allowed: false; reason: "inactiveStudent" | "premiumRequired" };

export function evaluateExperienceAccess(
  target: AccessTarget,
  student: { status: StudentStatus } | null,
  grants: readonly AccessGrant[],
  now: Date = new Date()
): AccessDecision {
  if (target.accessLevel === "public") return { allowed: true, reason: "public" };
  if (!student || student.status !== "active") return { allowed: false, reason: "inactiveStudent" };
  if (target.accessLevel === "free") return { allowed: true, reason: "free" };
  const grant = grants.find((item) => isGrantActive(item, now) && grantCovers(item, target));
  return grant ? { allowed: true, reason: "grant", grantId: grant.id } : { allowed: false, reason: "premiumRequired" };
}

/** Acessos ativos agora, mais próximos de expirar primeiro (para avisos ao aluno). */
export function activeGrants(grants: readonly AccessGrant[], now: Date = new Date()) {
  return grants
    .filter((grant) => isGrantActive(grant, now))
    .sort((a, b) => (a.endsAt ? Date.parse(a.endsAt) : Infinity) - (b.endsAt ? Date.parse(b.endsAt) : Infinity));
}
