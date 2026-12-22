import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/app/actions/education-player", () => ({ startExperienceAction: vi.fn(), submitBlockResponseAction: vi.fn(), advanceAction: vi.fn() }));
vi.mock("next/link", () => ({ default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a> }));

import { BlockView } from "@/components/education/player/experience-player";
import type { ClientBlock } from "@/lib/education/engine/blocks";

const view = (block: Partial<ClientBlock> & Pick<ClientBlock, "blockType" | "props">, onSubmit = vi.fn(), evaluation = null) => {
  render(<BlockView block={{ blockKey: "b", schemaVersion: 1, interactive: true, ...block }} media={{}} evaluation={evaluation} disabled={false} onSubmit={onSubmit} />);
  return onSubmit;
};

describe("blocos interativos", () => {
  it("ordenação por teclado envia a nova ordem", () => {
    const onSubmit = view({ blockType: "ordering", props: { prompt: "Ordene", items: [{ id: "a", label: "Alfa" }, { id: "b", label: "Beta" }, { id: "c", label: "Gama" }] } });
    fireEvent.click(screen.getByRole("button", { name: "Subir Beta" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar ordem" }));
    expect(onSubmit).toHaveBeenCalledWith({ order: ["b", "a", "c"] });
  });

  it("associação só envia quando todos os itens têm par", () => {
    const onSubmit = view({ blockType: "matching", props: { prompt: "Associe", left: [{ id: "l1", label: "Um" }, { id: "l2", label: "Dois" }], right: [{ id: "r1", label: "I" }, { id: "r2", label: "II" }] } });
    const button = screen.getByRole("button", { name: "Conferir associações" });
    fireEvent.change(screen.getByLabelText("Um"), { target: { value: "r1" } });
    expect(button).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Dois"), { target: { value: "r2" } });
    fireEvent.click(button);
    expect(onSubmit).toHaveBeenCalledWith({ pairs: { l1: "r1", l2: "r2" } });
  });

  it("múltiplas respostas envia o conjunto marcado", () => {
    const onSubmit = view({ blockType: "multipleResponse", props: { prompt: "Marque", options: [{ id: "a", label: "A" }, { id: "b", label: "B" }, { id: "c", label: "C" }] } });
    fireEvent.click(screen.getByLabelText("A"));
    fireEvent.click(screen.getByLabelText("C"));
    fireEvent.click(screen.getByRole("button", { name: "Responder" }));
    expect(onSubmit).toHaveBeenCalledWith({ optionIds: ["a", "c"] });
  });

  it("após resposta definitiva, destaca a correta e trava as alternativas", () => {
    view(
      { blockType: "multipleChoice", props: { prompt: "Qual?", options: [{ id: "a", label: "A" }, { id: "b", label: "B" }] } },
      vi.fn(),
      // @ts-expect-error avaliação parcial suficiente para o teste
      { isCorrect: false, feedback: null, reveal: { correctOptionId: "b" }, attemptNumber: 2, canRetry: false }
    );
    expect(screen.getByLabelText("A")).toBeDisabled();
    expect(within(screen.getByText("B").closest("label")!).getByText("Correta")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Responder/ })).not.toBeInTheDocument();
  });
});

describe("blocos expositivos", () => {
  it("pontos clicáveis com coordenadas relativas mostram a explicação", () => {
    view({
      blockType: "hotspotImage",
      interactive: false,
      props: { image: { src: "/educacao/demo/a.svg", alt: "Diagrama" }, hotspots: [{ id: "h1", x: 0.25, y: 0.5, label: "Região 1", description: "Descrição demonstrativa." }] }
    });
    const spot = screen.getByRole("button", { name: "Ponto 1: Região 1" });
    expect(spot).toHaveStyle({ left: "25%", top: "50%" });
    fireEvent.click(spot);
    expect(screen.getByText("Descrição demonstrativa.")).toBeInTheDocument();
  });

  it("linha do tempo identifica a simulação e navega entre momentos", () => {
    view({
      blockType: "timeline",
      interactive: false,
      props: { isSimulation: true, events: [{ id: "e1", label: "Início", title: "Avaliação", description: "Momento 1" }, { id: "e2", label: "Depois", title: "Reavaliação", description: "Momento 2" }] }
    });
    expect(screen.getByText(/Simulação educacional fictícia/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Próximo momento/ }));
    expect(screen.getByText("Momento 2")).toBeInTheDocument();
  });

  it("revelação progressiva mostra uma etapa por vez", () => {
    view({ blockType: "progressiveReveal", interactive: false, props: { steps: [{ id: "s1", label: "Contexto", content: "Primeiro" }, { id: "s2", label: "Histórico", content: "Segundo" }] } });
    expect(screen.queryByText("Segundo")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Revelar: Histórico/ }));
    expect(screen.getByText("Segundo")).toBeInTheDocument();
  });

  it("texto é renderizado como texto, sem interpretar HTML", () => {
    view({ blockType: "richText", interactive: false, props: { body: "<img src=x onerror=alert(1)>", tone: "default" } });
    expect(screen.getByText("<img src=x onerror=alert(1)>")).toBeInTheDocument();
    expect(document.querySelector("img")).toBeNull();
  });
});

describe("blocos da Fase 6", () => {
  it("camadas ligam e desligam e mostram a explicação", () => {
    view({
      blockType: "layeredImage",
      interactive: false,
      props: { base: { src: "/educacao/demo/camadas-base.svg", alt: "Base" }, layers: [{ id: "a", label: "Camada A", description: "Contorno.", image: { src: "/educacao/demo/camadas-1.svg", alt: "A" }, visibleByDefault: false }] }
    });
    const layer = document.querySelector('img[src="/educacao/demo/camadas-1.svg"]') as HTMLImageElement;
    expect(layer.style.opacity).toBe("0");
    fireEvent.click(screen.getByLabelText("Camada A"));
    expect(layer.style.opacity).toBe("1");
    expect(screen.getByText("Contorno.")).toBeInTheDocument();
  });

  it("animação avança quadro a quadro pelo controle", () => {
    view({
      blockType: "animation",
      interactive: false,
      props: { frames: [{ id: "f1", image: { src: "/educacao/demo/a.svg", alt: "1" }, caption: "Início" }, { id: "f2", image: { src: "/educacao/demo/b.svg", alt: "2" }, caption: "Fim" }], frameDurationMs: 500 }
    });
    expect(screen.getByText("Início")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Quadro da animação"), { target: { value: "1" } });
    expect(screen.getByText("Fim")).toBeInTheDocument();
    expect(screen.getByText("2/2")).toBeInTheDocument();
  });

  it("com reduzir movimento, o botão avança um quadro por vez e nunca reproduz sozinho", () => {
    const original = window.matchMedia;
    window.matchMedia = ((query: string) => ({ matches: query.includes("reduce"), media: query, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
    try {
      view({
        blockType: "animation",
        interactive: false,
        props: { frames: [{ id: "f1", image: { src: "/educacao/demo/a.svg", alt: "1" }, caption: "Início" }, { id: "f2", image: { src: "/educacao/demo/b.svg", alt: "2" }, caption: "Fim" }], frameDurationMs: 500 }
      });
      fireEvent.click(screen.getByRole("button", { name: /Próximo quadro/ }));
      expect(screen.getByText("Fim")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /Pausar/ })).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: /Voltar ao início/ }));
      expect(screen.getByText("Início")).toBeInTheDocument();
    } finally {
      window.matchMedia = original;
    }
  });

  it("identificação visual funciona pelo teclado e envia coordenadas relativas", () => {
    const onSubmit = view({ blockType: "visualIdentification", props: { prompt: "Marque", image: { src: "/educacao/demo/desafio-padrao.svg", alt: "Grade" }, allowRetry: true } });
    const area = screen.getByRole("application");
    const confirm = screen.getByRole("button", { name: "Confirmar marcação" });
    expect(confirm).toBeDisabled();
    fireEvent.keyDown(area, { key: "ArrowRight" });
    fireEvent.keyDown(area, { key: "ArrowRight", shiftKey: true });
    fireEvent.click(confirm);
    expect(onSubmit).toHaveBeenCalledWith({ x: 0.62, y: 0.5 });
  });
});
