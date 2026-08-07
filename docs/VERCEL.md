# Deploy na Vercel

Este projeto e um app Next.js. O caminho recomendado e publicar pela Vercel com um projeto Git conectado.

## Variaveis de ambiente

Configure no projeto da Vercel, em **Settings > Environment Variables**:

```txt
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
NEXT_PUBLIC_SITE_URL=https://sua-url-da-vercel-ou-dominio
```

Nao configure `NEXT_PUBLIC_BASE_PATH` na Vercel, a menos que voce va hospedar o app dentro de uma subpasta. Para o deploy padrao, deixe sem essa variavel.

## Build

A Vercel deve detectar Next.js automaticamente. Se precisar preencher manualmente:

```txt
Install Command: pnpm install
Build Command: pnpm build
Output Directory: deixe em branco
```

Depois do deploy, teste:

```txt
https://sua-url/api/health
```
