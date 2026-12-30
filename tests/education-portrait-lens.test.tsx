import "@testing-library/jest-dom/vitest";
import { existsSync } from "node:fs";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { CompareFrame } from "@/components/education/compare-frame";
import { LensField, PortraitLens } from "@/components/education/lens-field";

// O campo é exibido em 360 × 320: metade da referência de 720 × 640.
beforeAll(() => {
  // O jsdom não tem PointerEvent.
  window.PointerEvent ??= class extends MouseEvent {
    pointerId: number; pointerType: string; isPrimary: boolean;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 0;
      this.pointerType = init.pointerType ?? "";
      this.isPrimary = init.isPrimary ?? false;
    }
  } as typeof PointerEvent;
  HTMLElement.prototype.setPointerCapture = vi.fn();
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ left: 10, top: 20, width: 360, height: 320 } as DOMRect);
});

const rounds = [
  { start: [441, 222], targets: [[479, 256], [178, 350], [517, 409]] },
  { start: [365, 204], targets: [[155, 143], [435, 356], [575, 205]] },
  { start: [365, 204], targets: [[293, 337], [506, 130], [212, 222]] }
];
const field = () => screen.getByRole("application");
const status = () => screen.getByRole("status");
const at = ([x, y]: number[], pointerType = "mouse") => ({ clientX: 10 + x / 2, clientY: 20 + y / 2, pointerId: 1, isPrimary: true, button: 0, pointerType });
const press = (point: number[], pointerType?: string, target: Element = field()) => {
  fireEvent.pointerDown(target, at(point, pointerType));
  fireEvent.pointerUp(target, at(point, pointerType));
};
const setup = () => render(<PortraitLens><a href="#demonstracao">Seguir</a></PortraitLens>);

describe("lupa sobre o retrato", () => {
  it("acha os três símbolos de cada rodada com o mouse", () => {
    setup();
    for (const { targets } of rounds) {
      targets.forEach((target, index) => {
        fireEvent.pointerMove(field(), at(target));
        expect(status()).toHaveTextContent(/na lupa\. Marque para confirmar/);
        press(target);
        expect(field()).toHaveAccessibleName(new RegExp(`${index + 1} de 3 encontrados`));
      });
      expect(status()).toHaveTextContent("Você encontrou os três símbolos.");
      expect(screen.getByText("Seguir")).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Outra rodada" }));
      expect(field()).toHaveFocus();
      expect(field()).toHaveAccessibleName(/0 de 3 encontrados/);
    }
  });

  it("acha os três símbolos de cada rodada só com o teclado", () => {
    setup();
    const target = field();
    for (const { start, targets } of rounds) {
      let [x, y] = start;
      for (const [tx, ty] of targets) {
        while (Math.abs(tx - x) > 9) { fireEvent.keyDown(target, { key: tx > x ? "ArrowRight" : "ArrowLeft" }); x += tx > x ? 18 : -18; }
        while (Math.abs(ty - y) > 9) { fireEvent.keyDown(target, { key: ty > y ? "ArrowDown" : "ArrowUp" }); y += ty > y ? 18 : -18; }
        fireEvent.keyDown(target, { key: tx % 2 ? "Enter" : " " });
      }
      expect(field()).toHaveAccessibleName(/3 de 3 encontrados/);
      fireEvent.click(screen.getByRole("button", { name: "Outra rodada" }));
    }
  }, 15_000);

  it("não marca o mesmo símbolo duas vezes nem ao terminar um arraste", () => {
    setup();
    const [first, second] = rounds[0].targets;
    press(first);
    fireEvent.pointerMove(field(), at(first));
    press(first);
    expect(field()).toHaveAccessibleName(/1 de 3 encontrados/);
    fireEvent.pointerDown(field(), at([300, 300]));
    fireEvent.pointerMove(field(), at(second));
    fireEvent.pointerUp(field(), at(second));
    expect(status()).toHaveTextContent("Um anel na lupa.");
    expect(field()).toHaveAccessibleName(/1 de 3 encontrados/);
  });

  it("no toque, o primeiro toque leva a lupa e o segundo, sobre ela, marca", () => {
    const { container } = setup();
    const ring = rounds[0].targets[1];
    press(ring, "touch");
    expect(field()).toHaveAccessibleName(/0 de 3 encontrados/);
    expect(status()).toHaveTextContent("Um anel na lupa.");
    press(ring, "touch", container.querySelector(".edu-glass")!);
    expect(status()).toHaveTextContent("Você encontrou um anel. 1 de 3.");
  });

  it("rolar a página com o dedo sobre a foto não mexe na lupa; arrastar para o lado mexe", () => {
    const { container } = setup();
    const place = () => container.querySelector<HTMLElement>(".edu-glass")!.style.left;
    const before = place();
    fireEvent.pointerDown(field(), at([100, 500], "touch"));
    fireEvent.pointerMove(field(), at([104, 420], "touch"));
    fireEvent.pointerCancel(field(), at([104, 420], "touch"));
    expect(place()).toBe(before);
    fireEvent.pointerDown(field(), at([100, 500], "touch"));
    fireEvent.pointerMove(field(), at([180, 500], "touch"));
    fireEvent.pointerUp(field(), at([180, 500], "touch"));
    expect(place()).toBe("25%");
    expect(field()).toHaveAccessibleName(/0 de 3 encontrados/);
  });

  it("revelar as respostas não conta como encontrar", () => {
    const { container } = setup();
    press(rounds[0].targets[0]);
    fireEvent.click(screen.getByRole("button", { name: "Mostrar" }));
    expect(status()).toHaveTextContent("Respostas reveladas. Você encontrou 1 de 3.");
    expect(field()).toHaveAccessibleName(/1 de 3 encontrados, respostas reveladas/);
    expect(container.querySelectorAll("[data-symbol]")).toHaveLength(3);
    expect(screen.getByRole("button", { name: "Outra rodada" })).toBeInTheDocument();
  });

  it("usa o mesmo arquivo nas duas camadas e deixa o preto e branco por conta do código", () => {
    const { container } = setup();
    const [base, zoom] = [...container.querySelectorAll("img")];
    expect(base.getAttribute("srcset")).toBe(zoom.getAttribute("srcset"));
    expect(base.sizes).toBe(zoom.sizes);
    expect(base).toHaveClass("grayscale");
    expect(zoom).not.toHaveClass("grayscale");
    for (const file of ["lupa-retrato", "amostra-a", "amostra-b"]) expect(existsSync(`public/images/educacao/demonstracao/${file}.webp`), file).toBe(true);
  });
});

describe("usos compartilhados", () => {
  it("a lupa da área do aluno continua com o campo de pontos", () => {
    const { container } = render(<LensField />);
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelectorAll("svg circle").length).toBeGreaterThan(200);
  });

  it("o comparador só muda de cor quando a página pede", () => {
    const frame = (tone?: "gold") => render(<CompareFrame before={null} after={null} beforeLabel="A" afterLabel="B" label="Comparar" tone={tone} />).container.innerHTML;
    expect(frame()).toContain("bg-edu-red");
    expect(frame("gold")).not.toContain("bg-edu-red");
  });
});
