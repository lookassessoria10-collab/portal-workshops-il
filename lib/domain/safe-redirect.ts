// Destino após o login do painel. Aceita apenas caminhos internos do próprio painel para
// impedir redirecionamento aberto (ex.: `//site-malicioso.com`, `/\site.com`, `https://...`).
export const DEFAULT_PANEL_PATH = "/painel";

export function safePanelRedirect(value: unknown, fallback = DEFAULT_PANEL_PATH) {
  if (typeof value !== "string") return fallback;
  const path = value.trim();
  if (path !== value || path.length > 512) return fallback;
  if (/[\u0000-\u001f\u007f\\]/.test(path)) return fallback;
  if (path !== DEFAULT_PANEL_PATH && !/^\/painel[/?#]/.test(path)) return fallback;
  // Conferência final: resolvido contra uma origem fictícia, precisa continuar nela.
  try {
    const url = new URL(path, "https://painel.invalid");
    if (url.origin !== "https://painel.invalid") return fallback;
  } catch {
    return fallback;
  }
  return path;
}
