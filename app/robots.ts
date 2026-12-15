import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  return {
    rules: [
      { userAgent: "*", allow: ["/", "/workshops/", "/politica-de-privacidade", "/educacao"], disallow: ["/painel", "/login", "/inscricao-recebida", "/api/", "/educacao/inicio", "/educacao/experiencias", "/educacao/meus-estudos", "/educacao/favoritos", "/educacao/perfil", "/educacao/boas-vindas", "/educacao/convite", "/educacao/confirmar", "/educacao/nova-senha"] }
    ],
    sitemap: `${baseUrl}/sitemap.xml`
  };
}
