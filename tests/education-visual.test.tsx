import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { setFavorite } = vi.hoisted(() => ({ setFavorite: vi.fn() }));
vi.mock("@/app/actions/education-player", () => ({ startExperienceAction: vi.fn(), submitBlockResponseAction: vi.fn(), advanceAction: vi.fn() }));
vi.mock("@/app/actions/education-favorites", () => ({ setFavoriteAction: setFavorite }));
vi.mock("next/link", () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));

import { CatalogBrowser } from "@/components/education/catalog-browser";
import { Cover } from "@/components/education/cover";
import { FavoriteButton } from "@/components/education/favorite-button";
import { LensField } from "@/components/education/lens-field";
import { describeActivities, progressPercent } from "@/components/education/player/experience-player";
import { StudyStage } from "@/components/education/player/study-stage";
import type { DashboardItem } from "@/lib/education/dashboard";

const item = (id: string, title: string, kind: string): DashboardItem => ({
  id, slug: id, kind, accessLevel: "free", categoryId: null, isSponsored: false, accessible: true, status: "new", favorite: false, visitedSteps: 0,
  version: { id, title, summary: null, difficulty: "introductory", estimatedMinutes: 5, isSimulation: false, publishedAt: null }
});

describe("capas ilustradas", () => {
  it("são estáveis para a mesma experiência e diferentes entre experiências do mesmo formato", () => {
    for (const kind of ["simulatedCase", "anatomy", "productLab", "timeline", "visualChallenge", "commentedWorkshop", "interactiveLesson", "technologyComparison"]) {
      const first = renderToString(<Cover kind={kind} seed="caso-um" />);
      expect(renderToString(<Cover kind={kind} seed="caso-um" />), kind).toBe(first);
      expect(renderToString(<Cover kind={kind} seed="caso-dois" />), kind).not.toBe(first);
    }
  });
});

describe("exercício da lupa", () => {
  it("funciona pelo teclado, avisa quando não é e conta o que foi encontrado", () => {
    render(<LensField />);
    const field = screen.getByRole("application");
    fireEvent.keyDown(field, { key: "Enter" });
    expect(screen.getByRole("status")).toHaveTextContent(/isso|segue o padrão/i);
    fireEvent.keyDown(field, { key: "ArrowRight" });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(field).toHaveAccessibleName(/1 de 3 encontrados/);
  });

  it("mostra todos para quem não quer ou não pode procurar e recomeça com outro padrão", () => {
    render(<LensField><a href="#x">Seguir</a></LensField>);
    expect(screen.queryByText("Seguir")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Mostrar" }));
    expect(screen.getByRole("application")).toHaveAccessibleName(/3 de 3 encontrados/);
    expect(screen.getByText("Seguir")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Outra rodada" }));
    expect(screen.getByRole("application")).toHaveAccessibleName(/0 de 3 encontrados/);
  });
});

describe("catálogo", () => {
  const groups = [{ id: "g", name: "Assunto", items: [item("a", "Comunicação com calma", "simulatedCase"), item("b", "Grade de pontos", "visualChallenge")] }];

  it("busca sem depender de acento e filtra por formato", () => {
    render(<CatalogBrowser groups={groups} />);
    fireEvent.change(screen.getByLabelText("Buscar experiência"), { target: { value: "comunicacao" } });
    expect(screen.getByText("Comunicação com calma")).toBeInTheDocument();
    expect(screen.queryByText("Grade de pontos")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Desafio visual" }));
    expect(screen.getByText("Nada com esses filtros")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Limpar/ }));
    expect(screen.getByText("Grade de pontos")).toBeInTheDocument();
  });

  it("sem publicações, explica o que esperar em vez de mostrar uma lista vazia", () => {
    render(<CatalogBrowser groups={[]} />);
    expect(screen.getByText(/abre em breve/)).toBeInTheDocument();
  });
});

describe("favoritar", () => {
  beforeEach(() => setFavorite.mockReset());

  it("salva e mostra o novo estado", async () => {
    setFavorite.mockResolvedValue({ ok: true });
    render(<FavoriteButton experienceId="x" title="Caso" favorite={false} />);
    const button = screen.getByRole("button", { name: "Favoritar Caso" });
    fireEvent.click(button);
    await waitFor(() => expect(button).toHaveAttribute("aria-pressed", "true"));
    expect(setFavorite).toHaveBeenCalledWith("x", true);
  });

  it("volta ao estado anterior e avisa quando não consegue salvar", async () => {
    setFavorite.mockResolvedValue({ ok: false });
    render(<FavoriteButton experienceId="x" title="Caso" favorite={false} />);
    fireEvent.click(screen.getByRole("button"));
    expect(await screen.findByText("Não foi possível salvar.")).toBeInTheDocument();
    expect(screen.getByRole("button")).toHaveAttribute("aria-pressed", "false");
  });
});

describe("tela de estudo", () => {
  const blocks = ["a", "b", "c", "d"].map((blockKey) => ({ blockKey }));

  it("o avanço considera caminhos que pulam etapas", () => {
    expect(progressPercent(blocks, "a", ["a"])).toBe(25);
    expect(progressPercent(blocks, "d", ["a", "d"])).toBe(100);
    expect(progressPercent([], "a", [])).toBe(0);
  });

  it("resume as atividades sem repetir", () => {
    expect(describeActivities([{ blockType: "richText" }, { blockType: "references" }, { blockType: "ordering" }, { blockType: "summary" }])).toEqual(["leitura", "ordenação"]);
  });

  it("só libera Continuar depois da resposta e leva o foco até ele", () => {
    const stage = (evaluation: React.ComponentProps<typeof StudyStage>["evaluation"]) => (
      <StudyStage title="Caso" block={{ blockKey: "q", blockType: "multipleChoice", schemaVersion: 1, interactive: true, props: { prompt: "Qual?", options: [{ id: "a", label: "A" }, { id: "b", label: "B" }] } }} media={{}} evaluation={evaluation} pending={false} error={null} step={2} percent={50} exitHref="/educacao/inicio" onSubmit={vi.fn()} onAdvance={vi.fn()} />
    );
    const { rerender } = render(stage(null));
    expect(screen.queryByRole("button", { name: /Continuar/ })).not.toBeInTheDocument();
    rerender(stage({ isCorrect: true, feedback: "Muito bem.", reveal: { correctOptionId: "a" }, attemptNumber: 1, canRetry: false }));
    expect(screen.getByText("Resposta correta")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Continuar/ })).toHaveFocus();
    expect(screen.getByRole("link", { name: /Sair/ })).toHaveAttribute("href", "/educacao/inicio");
  });
});
