import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { AccessGrant } from "../lib/education/access";
import { buildDashboard } from "../lib/education/dashboard";
import type { CatalogItem, ProgressItem } from "../lib/education/queries";

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  )
}));
import { DemoExperience } from "../components/education/demo-experience";
import robots from "../app/robots";

const now = new Date("2026-12-15T12:00:00Z");
const exp = (id: string, overrides: Partial<CatalogItem> = {}, publishedAt = "2026-12-10T00:00:00Z"): CatalogItem => ({
  id,
  slug: id,
  kind: "visualChallenge",
  accessLevel: "free",
  categoryId: null,
  isSponsored: false,
  version: { id: `${id}-v1`, title: id, summary: null, difficulty: "introductory", estimatedMinutes: 5, isSimulation: false, publishedAt },
  ...overrides
});
const progress = (experienceId: string, status: ProgressItem["status"], lastActivityAt: string): ProgressItem => ({
  id: `p-${experienceId}-${lastActivityAt}`,
  experienceId,
  versionId: `${experienceId}-v1`,
  status,
  currentBlockKey: null,
  visitedBlockKeys: [],
  startedAt: lastActivityAt,
  lastActivityAt,
  completedAt: status === "completed" ? lastActivityAt : null
});

describe("painel do aluno (regras simples)", () => {
  it("continua a experiência em andamento mais recente", () => {
    const result = buildDashboard({
      catalog: [exp("a"), exp("b"), exp("c")],
      progress: [progress("a", "inProgress", "2026-12-01T00:00:00Z"), progress("b", "inProgress", "2026-12-14T00:00:00Z")],
      favorites: [],
      grants: [],
      interestCategoryIds: [],
      studentStatus: "active",
      now
    });
    expect(result.continueItem?.id).toBe("b");
    expect(result.summary).toMatchObject({ started: 2, completed: 0, available: 3, total: 3 });
  });

  it("destaca conteúdo acessível do assunto de interesse e nunca um premium bloqueado", () => {
    const result = buildDashboard({
      catalog: [exp("geral"), exp("interesse", { categoryId: "cat-1" }, "2026-10-01T00:00:00Z"), exp("premium", { accessLevel: "premium", categoryId: "cat-1" })],
      progress: [],
      favorites: [{ experienceId: "geral" }],
      grants: [],
      interestCategoryIds: ["cat-1"],
      studentStatus: "active",
      now
    });
    expect(result.featured?.id).toBe("interesse");
    expect(result.items.find((item) => item.id === "premium")?.accessible).toBe(false);
    expect(result.favorites.map((item) => item.id)).toEqual(["geral"]);
  });

  it("premium com benefício válido fica acessível; concluídas não são destacadas", () => {
    const grant: AccessGrant = { id: "g", source: "invitation", scopeType: "allPremium", scopeId: null, startsAt: "2026-12-01T00:00:00Z", endsAt: null, revokedAt: null };
    const result = buildDashboard({
      catalog: [exp("feita"), exp("premium", { accessLevel: "premium" })],
      progress: [progress("feita", "completed", "2026-12-12T00:00:00Z")],
      favorites: [],
      grants: [grant],
      interestCategoryIds: [],
      studentStatus: "active",
      now
    });
    expect(result.featured?.id).toBe("premium");
    expect(result.summary.completed).toBe(1);
  });

  it("novos conteúdos consideram apenas os últimos 30 dias", () => {
    const result = buildDashboard({
      catalog: [exp("novo"), exp("antigo", {}, "2026-09-01T00:00:00Z")],
      progress: [],
      favorites: [],
      grants: [],
      interestCategoryIds: [],
      studentStatus: "active",
      now
    });
    expect(result.recent.map((item) => item.id)).toEqual(["novo"]);
  });
});

describe("demonstração pública", () => {
  it("percorre observar → decidir → entender com feedback por alternativa", () => {
    render(<DemoExperience signupOpen />);
    const slider = screen.getByLabelText(/Arraste a divisória/);
    fireEvent.change(slider, { target: { value: "20" } });
    expect(slider).toHaveValue("20");
    // Na primeira etapa nada antecipa a resposta.
    for (const image of screen.getAllByAltText(/Amostra/)) expect(image.getAttribute("alt")).not.toMatch(/regular|uniforme|irregular|fileira/i);
    fireEvent.click(screen.getByRole("button", { name: /Já observei/ }));

    const next = screen.getByRole("button", { name: /Continuar/ });
    expect(next).toBeDisabled();
    fireEvent.click(screen.getByLabelText("Amostra B"));
    expect(screen.getByText(/Observe os grupos de gotas em B/)).toBeInTheDocument();
    expect(next).toBeDisabled();
    fireEvent.click(screen.getByLabelText("Não é possível afirmar"));
    expect(screen.getByText(/seguir uma fileira de gotas/)).toBeInTheDocument();
    expect(next).toBeDisabled();
    fireEvent.click(screen.getByLabelText("Amostra A"));
    expect(screen.getByText(/Resposta correta\. Na amostra A/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Continuar/ }));

    fireEvent.click(screen.getByRole("button", { name: /Revelar próximo ponto/ }));
    fireEvent.click(screen.getByRole("button", { name: /Revelar próximo ponto/ }));
    expect(screen.getByRole("link", { name: /Criar minha conta gratuita/ })).toHaveAttribute("href", "/educacao/cadastro");
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "100");
  });

  it("recomeça do início, com o comparador no meio e o foco no lugar certo", () => {
    render(<DemoExperience />);
    fireEvent.change(screen.getByLabelText(/Arraste a divisória/), { target: { value: "20" } });
    fireEvent.click(screen.getByText("Já observei"));
    fireEvent.click(screen.getByLabelText("Amostra A"));
    fireEvent.click(screen.getByText("Continuar"));
    fireEvent.click(screen.getByText("Revelar próximo ponto"));
    fireEvent.click(screen.getByText("Revelar próximo ponto"));
    const again = screen.getByText("Recomeçar");
    expect(again).toHaveFocus();
    fireEvent.click(again);
    expect(screen.getByText(/um olhar atento/)).toHaveFocus();
    expect(screen.getByLabelText(/Arraste a divisória/)).toHaveValue("50");
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
  });

  it("com o cadastro fechado, termina sem oferecer a criação de conta", () => {
    render(<DemoExperience />);
    fireEvent.click(screen.getByRole("button", { name: /Já observei/ }));
    fireEvent.click(screen.getByLabelText("Amostra A"));
    fireEvent.click(screen.getByRole("button", { name: /Continuar/ }));
    fireEvent.click(screen.getByRole("button", { name: /Revelar próximo ponto/ }));
    fireEvent.click(screen.getByRole("button", { name: /Revelar próximo ponto/ }));
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("avisa que as imagens são ilustrativas e geradas por IA", () => {
    render(<DemoExperience />);
    expect(screen.getByText(/geradas por IA.*não representam diagnósticos, produtos ou resultados clínicos/)).toBeInTheDocument();
  });
});

describe("indexação", () => {
  it("landing indexável e área do aluno/convites fora dos buscadores", () => {
    const rules = (robots().rules as Array<{ allow: string[]; disallow: string[] }>)[0];
    expect(rules.allow).toContain("/educacao");
    for (const path of ["/educacao/inicio", "/educacao/convite", "/educacao/perfil", "/painel"]) expect(rules.disallow).toContain(path);
  });
});
