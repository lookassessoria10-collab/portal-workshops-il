# Hospedagem HostGator / cPanel

Este projeto e um app Next.js com rotas dinamicas, login, Server Actions e Supabase. Ele nao abre se for apenas extraido dentro do `public_html`, porque nao existe `index.html` estatico. Nesse caso o Apache mostra 403.

Use o recurso **Setup Node.js App** do cPanel.

## Configuracao sugerida

- Node.js: 20 ou superior
- Application mode: Production
- Application root: uma pasta de app Node, por exemplo `portalworkshops`
- Application URL: `https://clientes.lookassessoria.com.br/il/portalworkshops`
- Application startup file: `server.js`

## Variaveis de ambiente

Configure no painel da aplicacao Node:

```txt
NODE_ENV=production
NEXT_PUBLIC_BASE_PATH=/il/portalworkshops
NEXT_PUBLIC_SITE_URL=https://clientes.lookassessoria.com.br/il/portalworkshops
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
```

Nao coloque `.env.local` dentro da pasta publica.

## Publicacao

1. Extraia o ZIP do projeto na pasta configurada como **Application root**.
2. Rode `npm install`.
3. Rode `npm run build` com `NEXT_PUBLIC_BASE_PATH=/il/portalworkshops` configurado.
4. Configure o comando de inicializacao como `npm start` ou o arquivo inicial como `.next/standalone/server.js`.
5. No cPanel, reinicie a aplicacao Node.
6. Acesse `/api/health` para verificar se o app respondeu.

Se o plano da HostGator nao tiver Node.js App, esse projeto precisa ser hospedado em um ambiente com Node, como Vercel, Render, Railway, VPS ou outro plano com Node habilitado.
