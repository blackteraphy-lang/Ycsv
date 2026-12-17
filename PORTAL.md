# Portal do Associado: proposta de arquitetura

Plataforma de **autoatendimento** para os sócios do Yacht Club São Vicente. Não é sistema financeiro: o **Condomob continua sendo a fonte oficial** de mensalidades, boletos, pagamentos e inadimplência. O portal só mostra o que vem dele.

## 1. Estrutura atual do projeto (preservada)
- Site institucional estático (Vite, sem framework) em `index.html`, publicado na Vercel (`ycsv.vercel.app`).
- Formulários públicos em `/formularios/` (atualização cadastral e embarcação), com a função `api/assinatura.js` que gera o PDF e envia ao Autentique.
- Nada disso muda. O portal entra como páginas novas (`/portal/` e `/secretaria/`) no mesmo projeto e no mesmo visual (marinho, branco, dourado).

## 2. Condomob: o que existe de verdade
Pesquisa feita em 16/12/2026, em fontes públicas:

| recurso | situação |
|---|---|
| API pública documentada (endpoints, tokens para terceiros) | **não encontrada**. Nenhum portal de desenvolvedor nem documentação de API |
| Integrações que o Condomob oferece | só **de entrada**: importa boletos do Superlógica (com token do Superlógica) e recebe upload de PDFs de boleto de outros sistemas para a 2ª via |
| Planilhas | edição de unidades/moradores "como Excel" e importação de consumo (água/energia) por .xls. Exportação de financeiro por planilha **não está documentada publicamente** |
| App do condômino | o próprio Condomob já tem app e área web com 2ª via de boleto para o morador |

**Conclusão:** não há como integrar automaticamente sem uma autorização ou um canal fornecido pelo próprio Condomob. Por isso o portal será feito com uma **camada de integração trocável**:

1. **Agora: importação autorizada.** A secretaria exporta do Condomob (relatório de inadimplência, extrato ou posição financeira por unidade, em planilha) e envia no painel do portal. O portal valida, mostra a prévia, grava como uma *carga* datada e exibe aos sócios "Dados do Condomob atualizados em DD/MM às HH:MM". Boletos em PDF podem ir junto (um PDF por boleto, ligado pela matrícula/unidade) ou o portal mostra o link para a 2ª via no app do Condomob.
2. **Depois, se o Condomob liberar:** um conector de API substitui a importação, com sincronização periódica (ex.: a cada hora), sem mudar as telas.

### Arquivos do banco (CNAB): remessa × retorno
- **Remessa** é o arquivo que *registra boletos* no banco. Gerar remessa pelo portal seria emitir boletos fora do Condomob: cobrança em dobro para o sócio, duas fontes de verdade e um convênio de cobrança à parte com o banco. **Não usar.**
- **Retorno** é o arquivo que o banco devolve com os boletos *pagos, baixados ou vencidos*. Ler uma cópia do retorno é só leitura e não interfere no Condomob. **Pode ser a fonte automática da situação de pagamento**: a secretaria (ou o banco, se oferecer envio automático) passa o arquivo de retorno ao portal, que marca "pago em DD/MM" no boleto correspondente pelo nosso número.
- Ainda vale a regra: valor, vencimento e PDF do boleto vêm do Condomob (planilha/PDF); o retorno só confirma o pagamento.

Resumo do fluxo sem integração nativa:

| dado | origem | como chega ao portal |
|---|---|---|
| boletos em aberto (valor, vencimento, PDF) | Condomob | planilha + PDFs enviados pela secretaria (ou link da 2ª via do Condomob) |
| pagamentos realizados | banco (arquivo de retorno CNAB 240/400) | upload do retorno pela secretaria; leitura automática |
| situação de inadimplência | calculada dos dois acima, ou o relatório de inadimplência do Condomob | automática após cada carga |
| cadastro, comunicados, documentos, protocolos | portal | preenchimento manual pela secretaria e pelos sócios |

Para o retorno preciso saber **qual banco** emite os boletos do clube e o layout (CNAB 240 ou 400); um arquivo de exemplo resolve.

O portal **nunca** cria boleto, nunca dá baixa em pagamento e nunca altera valor. Os dados financeiros são só leitura e sempre carimbados com a data da última carga.

**Ação do clube:** pedir ao suporte do Condomob (suporte.condomob.net) se há API ou exportação programada para o financeiro e quais relatórios saem em planilha. Com um arquivo de exemplo (pode ser com dados fictícios) eu fecho o importador no formato exato.

## 3. Arquitetura

```
 navegador (site + /portal + /secretaria)        Vercel
 ───────────────────────────────────────        ───────────────────────────
  páginas Vite (HTML/JS, sem framework)   ───►   funções /api/*  (login por CPF,
        │                                        importação Condomob, PDFs)
        │ supabase-js (sessão do usuário)               │ chave de serviço (só no servidor)
        ▼                                               ▼
 Supabase (região São Paulo, sa-east-1)
  • Auth: senha, recuperação por e-mail, sessão com expiração
  • Postgres com RLS (cada sócio só lê o que é dele)
  • Storage privado (documentos, anexos, boletos) com links temporários
```

- **Por que Supabase:** login, banco, arquivos privados e regras de acesso por linha (RLS) prontos e auditáveis; dados hospedados no Brasil (bom para a LGPD); plano gratuito suficiente para começar. Já existe conector na sua conta.
- **Login por CPF:** o Supabase autentica por e-mail; uma função no servidor recebe CPF + senha, localiza o e-mail do sócio e abre a sessão. O CPF nunca vira identificador público.
- **Primeiro acesso:** a secretaria importa a lista de sócios e gera um código de acesso no painel (8 letras e números, 48 h, uso único) e manda pelo WhatsApp. O sócio digita CPF + código + senha nova. O mesmo caminho serve para "esqueci a senha". Envio automático por e-mail fica para quando o clube tiver um provedor de e-mail (SMTP ou Resend).

## 4. Módulos (entregues nesta ordem)

| # | módulo | sócio | secretaria |
|---|---|---|---|
| 1 | **Base e acesso** | login CPF + senha, primeiro acesso, esqueci a senha, sair | usuários, papéis, convite |
| 2 | **Painel** | nome, matrícula, categoria, situação cadastral, resumo financeiro do Condomob, atalhos, comunicados recentes | – |
| 3 | **Atualização cadastral** | pede alteração de dados, telefone, e-mail, endereço, dependentes, documentos, comprovante | fila de aprovação; aprova/recusa campo a campo; histórico com responsável e data. **O dado oficial só muda quando aprovado** |
| 4 | **Solicitações (protocolos)** | abre pedido com categoria, descrição e anexos; acompanha status e respostas | responde, muda status, atribui responsável |
| 5 | **Documentos** | baixa regulamentos e institucionais; envia documentos; pede declarações | publica e organiza documentos; atende pedidos |
| 6 | **Comunicados e eventos** | mural, avisos financeiros, eventos, calendário, alterações de funcionamento; aviso de novidade | publica, agenda, fixa, despublica |
| 7 | **Financeiro (Condomob)** | mensalidades, boletos em aberto (PDF ou link 2ª via), pagamentos, histórico, situação | importa a planilha do Condomob, vê o histórico de cargas |
| 8 | **Logs e LGPD** | baixa os próprios dados; vê os próprios acessos | log de atividades com filtro; quem viu/alterou o quê |

Os formulários públicos atuais (Autentique) continuam valendo; dentro do portal, a atualização cadastral passa a ter aprovação pela secretaria e pode gerar o PDF para assinatura quando for preciso.

## 5. Dados (tabelas principais)
- `socios` (oficial): matrícula, nome, CPF, categoria, situação, contatos, endereço. Só a secretaria altera.
- `dependentes` (oficial).
- `alteracoes` (pedidos do sócio): antes/depois por campo, status, quem aprovou, quando.
- `protocolos` e `protocolo_mensagens` (com anexos).
- `documentos` (público para sócios ou privado do sócio), `pedidos_documento`.
- `comunicados`, `eventos`.
- `financeiro_cargas`, `financeiro_lancamentos` (só leitura; origem Condomob, data da carga).
- `perfis` (papel: sócio, secretaria, administrador), `logs`.

## 6. Segurança e LGPD
- RLS em todas as tabelas: sócio só enxerga as próprias linhas; secretaria por papel; nada financeiro é gravável pelo sócio.
- Arquivos em bucket privado, entregues por link assinado de poucos minutos; nunca URL pública.
- Senhas com o Auth do Supabase (hash bcrypt), limite de tentativas, sessão expira; senha mínima com 8 caracteres.
- Chave de serviço só nas funções do servidor (variável da Vercel), nunca no navegador.
- Log de login, visualização de documento, alteração aprovada, resposta de protocolo e importação.
- Validação no navegador e no banco (CPF, e-mail, CEP, tamanho de arquivo, tipo real do arquivo).
- Separação: site e formulários são públicos; tudo em `/portal` e `/secretaria` exige sessão; páginas com `noindex`.
- Aviso de privacidade e consentimento no primeiro acesso; o sócio pode baixar os próprios dados. O clube precisa indicar o encarregado (DPO) e o texto da política de privacidade.

## 7. O que preciso do clube
1. **Ok para criar o projeto Supabase** (região São Paulo) na sua organização do Supabase.
2. **Lista de sócios** para a carga inicial (matrícula, nome, CPF, categoria, situação, e-mail, celular), em planilha. Pode ser exportada do Condomob.
3. **Resposta do Condomob** sobre API/exportação e um arquivo de exemplo do relatório financeiro; o banco dos boletos e um arquivo de retorno CNAB de exemplo.
4. Regulamentos e documentos institucionais em PDF; categorias de solicitação que a secretaria usa.
5. Nome e e-mail do encarregado de dados (LGPD) e quem terá acesso de secretaria.

## 8. O que já está no ar (módulo 1 e painel)

**Supabase:** projeto `ycsv-portal` (`ngdxzfllumowjcdgykiw`, São Paulo).
- Tabelas: `socios`, `dependentes`, `perfis`, `equipe_convites`, `codigos_acesso`, `tentativas_login`, `comunicados`, `financeiro_cargas`, `financeiro_lancamentos`, `logs`; visão `financeiro_resumo`. RLS em todas.
- Histórico automático: um gatilho (`audita`) grava em `logs` toda inclusão, alteração e exclusão em `socios`, `dependentes` e `comunicados`, com quem fez e os campos antes → depois.
- Função `portal-auth` (código em `supabase/functions/portal-auth/index.ts`), ações:
  - `entrar` (CPF + senha; 5 erros em 15 min bloqueiam o CPF; mesma mensagem para CPF inexistente ou senha errada);
  - `definir-senha` (CPF + código + senha nova);
  - `ativar-equipe` (e-mail convidado + código + senha);
  - `gerar-codigo` (só equipe; códigos da equipe só o administrador).
- O sócio entra no Auth com um e-mail interno `<id do sócio>@portal.ycsv.local`; o CPF não sai do banco.

**Páginas:**
- `/portal/`: entrar, primeiro acesso, painel com matrícula, categoria, situação, financeiro (só aparece depois da primeira carga do Condomob), atalhos, comunicados e "meus dados" (somente leitura).
- `/secretaria/`:
  - sócios: busca, cadastro, edição, importação de CSV do Excel e código de acesso com envio pelo WhatsApp;
  - comunicados;
  - equipe (convite e bloqueio, só administrador);
  - registro de atividades.
- Código em `src/portal/` (`sb.js` liga ao Supabase com a chave publicável; `importar.js` lê o CSV).

**Planilha de sócios:**
- Formato principal: o relatório "Cadastro de Unidades" do Condomob, salvo como CSV no Excel. O importador acha o cabeçalho sozinho (fica na 4ª linha) e lê Unidade, Grupo, Proprietário, Cpf/Cnpj, Email, Fone 1/2, endereço, Cidade ("Cidade - UF") e Bloqueado.
- Grupo do Condomob → categoria: Sócio Proprietário → Proprietário; Sócios Proprietários - Casas → Proprietário (casa); Contribuinte, Familia e Remido → a mesma; Proponente → Proponente (situação pendente); Sócios Desligados ou Bloqueado = Sim → desligado, sem categoria. O grupo original fica em `grupo_condomob`.
- Unidade com CNPJ é ignorada (o portal é por CPF).
- Também aceita uma planilha simples: matricula, nome, cpf, categoria e as opcionais situacao, email, celular, whatsapp, telefone, nascimento, estado_civil, endereco, bairro, cidade, uf, cep.
- A mesma matrícula atualiza o cadastro; ninguém é apagado.

**Várias unidades por pessoa:** cada unidade do Condomob é uma linha em `socios` (matrícula = unidade). Linhas com o mesmo CPF dividem um login: o código pode ser gerado em qualquer unidade e o painel mostra todos os títulos, somando o financeiro. Unidade desligada não dá acesso.

**Carga inicial (16/12/2026):** 96 unidades do Condomob (89 regulares, 3 proponentes, 4 desligadas), 87 CPFs; unidade 999 (CNPJ) ignorada.

**Financeiro (aba Financeiro da secretaria):**
- *Cobranças do Condomob:* relatório "Cobranças Geradas por Período" (todas as cobranças), exportado em Excel. O arquivo sai como .xls, mas é .xlsx por dentro; o portal lê direto no navegador (`src/portal/xlsx.js`, sem dependência). CSV também serve.
  - Liga cada cobrança ao sócio pela unidade (= matrícula); a chave é o número "Doc" do Condomob, então reenviar o mesmo relatório só atualiza.
  - Liquidada → pago; Vencida e a vencer → aberto; Cancelada → cancelado. Status desconhecido aparece como problema e não entra.
  - Confere a soma com o total do relatório e mostra a prévia antes de gravar. Unidade sem sócio no portal (com CNPJ, por exemplo) fica de fora.
- *Retorno do banco:* arquivo CNAB 400 do Itaú (.RET), só leitura. Liga pelo nosso número.
  - Liquidação (06, 08, 10) → pago, com data e valor pago (título + juros/multa − descontos).
  - Outras ocorrências (baixa etc.) só ficam anotadas em `banco_ocorrencia`.
  - Registro que não está nas cobranças importadas aparece na prévia e não é gravado.
  - Pagamento confirmado pelo banco não volta para "aberto" se uma planilha mais antiga do Condomob chegar depois.
- Cada carga fica em `financeiro_cargas` (quem, quando, arquivo) e no registro de atividades.
- Código: `src/portal/financeiro.js` (leitura dos dois formatos) e a aba em `secretaria.js`.

**Área do sócio (seções):** Início (resumo financeiro, atalhos, próximas reservas, comunicados), Financeiro (histórico completo com filtro por ano, título e situação; totais de cobrado, pago e em aberto; data e valor pagos quando vêm do retorno do banco), Reservas e Meus dados (títulos e dependentes). As seções usam o endereço `#inicio`, `#financeiro`, `#reservas`, `#dados`.

**Reservas de espaços:**
- O clube decide quais espaços abrir. A secretaria cadastra em Reservas › Espaços e regras: nome, descrição, horários que o sócio escolhe (ex.: "Dia inteiro" ou "Manhã, Tarde, Noite"), capacidade, antecedência mínima e máxima, limite de reservas ativas por sócio e regras de uso. Nada disso vem pronto: sem espaço ativo, o portal manda o sócio falar com a secretaria.
- O sócio pede pelo portal (função `reservar`, que confere dono do título, unidade não desligada, horário, prazos, capacidade, limite e vaga livre). Cada pedido recebe um protocolo (R2026-00001) e fica "Aguardando a secretaria".
- A secretaria confirma ou recusa (recusa e cancelamento pedem o motivo, que aparece para o sócio). O sócio pode cancelar a própria reserva até o dia.
- O mesmo espaço, dia e horário não aceita dois pedidos ativos (índice único). Ver a ocupação (`ocupacao`) não mostra quem reservou.
- Sem cobrança: taxas de uso, se houver, seguem pelo Condomob.
- Tudo fica no registro de atividades.

**Primeiro administrador:**
- Abra `/secretaria/`, toque em "Primeiro acesso ou nova senha".
- Use o e-mail convidado e o código de ativação passado na conversa.
- Depois, convide o restante da equipe pela aba Equipe.

**Próximos módulos:**
1. atualização cadastral com aprovação;
2. protocolos;
3. documentos (Storage privado);
4. eventos e calendário;
5. LGPD (baixar os próprios dados).
