// Máquina de estados editorial. Espelha public.education_transition_version (SQL), que é a
// fonte de verdade; aqui serve para a interface mostrar apenas ações possíveis e para testes.
import { hasEducationPermission } from "./permissions";

export const editorialStatuses = ["draft", "inReview", "changesRequested", "approved", "published", "archived"] as const;
export type EditorialStatus = (typeof editorialStatuses)[number];

export const editorialStatusLabels: Record<EditorialStatus, string> = {
  draft: "Rascunho",
  inReview: "Aguardando revisão",
  changesRequested: "Ajustes solicitados",
  approved: "Aprovado",
  published: "Publicado",
  archived: "Arquivado"
};

type Rule = { from: readonly EditorialStatus[]; to: EditorialStatus; permission: Parameters<typeof hasEducationPermission>[1]; reviewerMustDifferFromAuthor?: boolean; noteRequired?: boolean };

const rules: readonly Rule[] = [
  { from: ["draft", "changesRequested"], to: "inReview", permission: "submitForReview" },
  { from: ["inReview"], to: "draft", permission: "submitForReview" },
  { from: ["inReview"], to: "changesRequested", permission: "reviewExperiences", reviewerMustDifferFromAuthor: true, noteRequired: true },
  { from: ["inReview"], to: "approved", permission: "reviewExperiences", reviewerMustDifferFromAuthor: true },
  { from: ["approved"], to: "published", permission: "publishExperiences" },
  { from: ["approved", "published"], to: "archived", permission: "archiveExperiences" }
];

export type TransitionCheck = { allowed: true } | { allowed: false; reason: string };

export function canTransition(input: {
  from: EditorialStatus;
  to: EditorialStatus;
  roles: readonly string[];
  actorId: string;
  authorId: string | null;
  note?: string | null;
  /** Permissão individual (educationStaffRoles.canPublishDirectly): publica sem revisão técnica. */
  canPublishDirectly?: boolean;
}): TransitionCheck {
  if (canPublishWithoutReview(input)) return { allowed: true };
  const rule = rules.find((item) => item.to === input.to && item.from.includes(input.from));
  if (!rule) return { allowed: false, reason: `Transição ${input.from} → ${input.to} não existe.` };
  if (!hasEducationPermission(input.roles, rule.permission)) return { allowed: false, reason: "Sem permissão para esta etapa." };
  if (rule.reviewerMustDifferFromAuthor && input.authorId === input.actorId) {
    return { allowed: false, reason: "O autor não pode revisar a própria versão." };
  }
  if (rule.noteRequired && !input.note?.trim()) return { allowed: false, reason: "Descreva os ajustes solicitados." };
  return { allowed: true };
}

export function canPublishWithoutReview(input: { from: EditorialStatus; to: EditorialStatus; roles: readonly string[]; canPublishDirectly?: boolean }) {
  return Boolean(input.canPublishDirectly) && input.to === "published" && ["draft", "changesRequested", "inReview"].includes(input.from) && hasEducationPermission(input.roles, "publishExperiences");
}

export function availableTransitions(input: { from: EditorialStatus; roles: readonly string[]; actorId: string; authorId: string | null; canPublishDirectly?: boolean }) {
  return editorialStatuses.filter((to) => {
    const check = canTransition({ ...input, to, note: "x" });
    return check.allowed;
  });
}

/** Conteúdo (metadados e blocos) só pode ser editado nesses estados; o banco também impõe isso. */
export function isEditableStatus(status: EditorialStatus) {
  return status === "draft" || status === "changesRequested";
}
