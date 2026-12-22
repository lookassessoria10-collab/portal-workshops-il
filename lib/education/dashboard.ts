// Montagem do painel do aluno com regras simples e explicáveis (sem IA):
//  * "Continuar": progresso em andamento mais recente;
//  * "Em destaque": não concluída, acessível, priorizando assuntos de interesse e conteúdo novo;
//  * "Novos conteúdos": publicados nos últimos 30 dias;
//  * estudos agrupados por assunto e resumo de progresso individual (privado).
import { evaluateExperienceAccess, type AccessGrant, type StudentStatus } from "./access";
import type { CatalogItem, ProgressItem } from "./queries";

export type DashboardInput = {
  catalog: CatalogItem[];
  progress: ProgressItem[];
  favorites: Array<{ experienceId: string }>;
  grants: AccessGrant[];
  interestCategoryIds: string[];
  studentStatus: StudentStatus;
  now?: Date;
};

export type DashboardItem = CatalogItem & { accessible: boolean; status: "new" | "inProgress" | "completed"; favorite: boolean; visitedSteps: number };

const NEW_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

export function buildDashboard(input: DashboardInput) {
  const now = input.now ?? new Date();
  const progressByExperience = new Map<string, ProgressItem[]>();
  for (const item of input.progress) {
    const list = progressByExperience.get(item.experienceId) ?? [];
    list.push(item);
    progressByExperience.set(item.experienceId, list);
  }
  const favoriteIds = new Set(input.favorites.map((item) => item.experienceId));
  const interests = new Set(input.interestCategoryIds);

  const items: DashboardItem[] = input.catalog.map((item) => {
    const entries = progressByExperience.get(item.id) ?? [];
    const status = entries.some((entry) => entry.status === "inProgress")
      ? "inProgress"
      : entries.some((entry) => entry.status === "completed")
        ? "completed"
        : "new";
    const accessible = evaluateExperienceAccess(item, { status: input.studentStatus }, input.grants, now).allowed;
    const visitedSteps = entries.find((entry) => entry.status === "inProgress")?.visitedBlockKeys.length ?? 0;
    return { ...item, accessible, status, favorite: favoriteIds.has(item.id), visitedSteps };
  });

  const isRecent = (item: DashboardItem) =>
    Boolean(item.version?.publishedAt) && now.getTime() - Date.parse(item.version!.publishedAt!) <= NEW_WINDOW_MS;

  const continueItem =
    input.progress
      .filter((entry) => entry.status === "inProgress")
      .sort((a, b) => Date.parse(b.lastActivityAt) - Date.parse(a.lastActivityAt))
      .map((entry) => items.find((item) => item.id === entry.experienceId))
      .find((item): item is DashboardItem => Boolean(item)) ?? null;

  const score = (item: DashboardItem) =>
    (item.categoryId && interests.has(item.categoryId) ? 4 : 0) + (isRecent(item) ? 2 : 0) + (item.status === "new" ? 1 : 0);

  const featured =
    items
      .filter((item) => item.accessible && item.status !== "completed" && item.id !== continueItem?.id)
      .sort((a, b) => score(b) - score(a) || (b.version?.publishedAt ?? "").localeCompare(a.version?.publishedAt ?? ""))[0] ?? null;

  const recent = items
    .filter(isRecent)
    .sort((a, b) => (b.version?.publishedAt ?? "").localeCompare(a.version?.publishedAt ?? ""))
    .slice(0, 6);

  const byCategory = new Map<string, DashboardItem[]>();
  for (const item of items) {
    const key = item.categoryId ?? "sem-categoria";
    byCategory.set(key, [...(byCategory.get(key) ?? []), item]);
  }

  return {
    items,
    continueItem,
    featured,
    recent,
    byCategory,
    favorites: items.filter((item) => item.favorite),
    summary: {
      started: items.filter((item) => item.status !== "new").length,
      completed: items.filter((item) => item.status === "completed").length,
      available: items.filter((item) => item.accessible).length,
      total: items.length
    }
  };
}

export const experienceKindLabels: Record<string, string> = {
  simulatedCase: "Caso simulado",
  anatomy: "Anatomia",
  productLab: "Laboratório",
  visualChallenge: "Desafio visual",
  interactiveLesson: "Aula interativa",
  commentedWorkshop: "Workshop comentado",
  technologyComparison: "Comparação",
  timeline: "Linha do tempo"
};

export const difficultyLabels: Record<string, string> = {
  introductory: "Introdutório",
  intermediate: "Intermediário",
  advanced: "Avançado"
};
