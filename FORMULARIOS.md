# Formulários online do sócio

Dois formulários, no endereço `/formularios/` do site:

| formulário | endereço | quem assina no Autentique |
|---|---|---|
| Atualização cadastral do sócio e dependentes | `/formularios/socio/` | sócio + visto da secretaria |
| Ficha de embarcação e marinheiro | `/formularios/embarcacao/` | sócio + marinheiro (se houver) + visto da secretaria |

## Como funciona
1. O sócio preenche pelo celular ou computador e anexa fotos e PDFs. As fotos são reduzidas no próprio aparelho antes do envio.
2. Quem preenche pode ver o PDF antes de enviar ("Ver o PDF antes").
3. Ao enviar, o servidor (`api/assinatura.js`) confere tudo de novo, monta **um PDF único**: o formulário, as declarações, as linhas de assinatura e todos os documentos anexados no fim, cada um com legenda. Depois cria o documento no Autentique.
4. O Autentique manda o pedido de assinatura por e-mail para o sócio (o marinheiro recebe por e-mail ou, se não tiver, pelo WhatsApp). A secretaria entra como "aprovador" (o visto) no mesmo documento. O PDF assinado, com os anexos, fica guardado no Autentique.

O rascunho fica salvo no aparelho enquanto a pessoa preenche (sem os arquivos) e é apagado depois do envio.

## Configurar (uma vez, na Vercel)
Em *Settings → Environment Variables* do projeto:

| variável | o que é |
|---|---|
| `AUTENTIQUE_TOKEN` | token da API, no painel do Autentique (Configurações → API). **Obrigatório.** |
| `SECRETARIA_EMAIL` | e-mail que dá o visto, ex.: `secretaria@ycsv.com.br` (vários separados por vírgula) |
| `SECRETARIA_ACAO` | `APPROVE` (padrão, "visto") ou `SIGN` (assinatura) |
| `AUTENTIQUE_PASTA` | id de uma pasta no Autentique para guardar os documentos (opcional) |
| `ORIGENS` | domínios aceitos, ex.: `https://ycsv.com.br,https://www.ycsv.com.br` (opcional, recomendado) |

Sem o token, o formulário funciona até a prévia do PDF e o envio mostra "assinatura ainda não configurada".

## Testar no computador
```bash
npm run dev
```
Abra `http://localhost:5173/formularios/`. Para enviar de verdade ao Autentique em teste, crie um arquivo `.env.local` (não vai para o Git) com `AUTENTIQUE_TOKEN=...` e `SECRETARIA_EMAIL=...`.

## Mudar perguntas, textos ou documentos
Tudo está em `src/forms/schemas.js`: seções, campos (obrigatório ou não, largura), anexos pedidos, declarações e quem assina. A página e o PDF se ajustam sozinhos.

## Limites
- Anexos somam no máximo 4,3 MB por envio (limite das funções da Vercel). Fotos são comprimidas automaticamente e cabem com folga; PDFs vão como estão (até 3 MB cada). Se o clube precisar de mais, o próximo passo é guardar os anexos num armazenamento (ex.: Supabase Storage) e mandar só o formulário ao Autentique.
- Cada envio cria um documento no Autentique e consome do plano do clube.
