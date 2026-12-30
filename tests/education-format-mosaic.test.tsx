import "@testing-library/jest-dom/vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { FormatMosaic } from "@/components/education/format-mosaic";

const expected = [
  ["Casos simulados", "01-casos-simulados.webp"],
  ["Anatomia explorável", "02-anatomia-exploravel.webp"],
  ["Laboratório de materiais", "03-laboratorio-de-materiais.webp"],
  ["Linha do tempo", "04-linha-do-tempo.webp"],
  ["Desafios visuais", "05-desafios-visuais.webp"],
  ["Workshops comentados", "06-workshops-comentados-celular.webp"]
];

describe("Seis jeitos de estudar", () => {
  it("mostra cada formato com a foto correspondente, texto alternativo e carregamento sob demanda", () => {
    render(<FormatMosaic />);
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(6);
    expected.forEach(([title, file], index) => {
      expect(within(items[index]).getByRole("heading", { level: 3 })).toHaveTextContent(title);
      const image = within(items[index]).getByRole("img");
      expect(decodeURIComponent(image.getAttribute("src") ?? "")).toContain(`/images/educacao/formatos/${file}`);
      expect(image.getAttribute("alt")?.length).toBeGreaterThan(20);
      expect(image).toHaveAttribute("loading", "lazy");
      expect(image).toHaveAttribute("sizes");
      expect(existsSync(join(process.cwd(), "public/images/educacao/formatos", file))).toBe(true);
    });
  });

  it("troca o arquivo dos workshops no desktop sem baixar os dois", () => {
    const { container } = render(<FormatMosaic />);
    const source = container.querySelector("picture source");
    expect(source).toHaveAttribute("media", "(min-width: 1024px)");
    expect(decodeURIComponent(source?.getAttribute("srcset") ?? "")).toContain("06-workshops-comentados-computador.webp");
    expect(container.querySelectorAll("picture img")).toHaveLength(1);
    expect(existsSync(join(process.cwd(), "public/images/educacao/formatos/06-workshops-comentados-computador.webp"))).toBe(true);
  });

  it("avisa que as imagens são ilustrativas e não cria links nem botões", () => {
    render(<FormatMosaic />);
    expect(screen.getByText(/Imagens ilustrativas/)).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
