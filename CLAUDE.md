# Guia do projeto: site do Yacht Club São Vicente

Site institucional do clube (Vite, sem framework) e formulários online do sócio com assinatura pelo Autentique. Leia antes de mexer.

## Estrutura
- `index.html`: página inicial (abertura, destaques, o clube, estrutura, náutica, associe-se, área do sócio, contato).
- `formularios/`: página dos formulários e os dois formulários (`socio/`, `embarcacao/`). Veja `FORMULARIOS.md`.
- `src/partials/cabecalho.html` e `rodape.html`: topo e rodapé comuns; o `vite.config.js` troca `<!--cabecalho-->` e `<!--rodape-->` em cada página. Mude o menu ou os contatos só ali.
- `src/styles/tokens.css` (cores e fontes), `chrome.css` (topo, botões, rodapé), `site.css` (página inicial); `src/forms/forms.css` (formulários).
- `src/main.js` e `src/chrome.js`: menu do celular, sombra do topo, entrada suave das seções.
- `api/assinatura.js`: função da Vercel que gera o PDF e envia ao Autentique.
- `portal/` e `secretaria/`: Portal do Associado e painel da equipe (código em `src/portal/`, banco e login no Supabase, função em `supabase/functions/portal-auth/`). Veja `PORTAL.md`. Nada de financeiro próprio: boletos e pagamentos vêm do Condomob.
- Fotos em `public/img/clube/` (WebP), vindas do site antigo do clube.

## Estilo: clube clássico
- Cores por variável: `--marinho` #0c2340 (fundo escuro, títulos), `--ouro` #b8935a (detalhes, botão principal), `--ouro-escuro` #8a6a36 (dourado sobre fundo claro), `--gelo` #f6f4ef (fundo), `--areia` #ece6da, `--branco`.
- Títulos em Instrument Serif; texto em Figtree. Rótulos em caixa alta, 12 px, tracking 0,24–0,26em, dourados, com um fio antes (`.eyebrow`).
- Cantos retos (2–3 px). Botões: `.btn--ouro`, `.btn--marinho`, `.btn--linha`, `.btn--claro`.
- Movimento discreto: só a entrada das seções (`data-in`) e os hovers. Respeite `prefers-reduced-motion`.
- Fontes pelo npm (Fontsource); dependências com versão travada.

## Conteúdo
- Textos em PT-BR com acento certo. Nada de informação inventada (preço, horário, CNPJ, eventos): o que o clube não informou não entra.
- Contatos oficiais: Av. Tupiniquins, 1200, Japuí, São Vicente/SP, CEP 11325-000 · (13) 3567-1200 · WhatsApp (13) 97406-6058 · secretaria@ycsv.com.br.

## Como conferir
1. `npm run dev` e abra `/`, `/formularios/`, `/portal/` e `/secretaria/`.
2. Celular (390 × 844): nada corta nem sobra para o lado; o menu abre e fecha; botões ocupam a largura.
3. Larguras 1440 e 1280: o menu cabe numa linha.
4. `npm run build` sem erro; console sem erro.
