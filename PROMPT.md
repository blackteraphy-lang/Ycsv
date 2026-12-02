# Proa: landing page de iate em Angra, o dia inteiro preso ao scroll

## Antes de começar: pergunte

Antes de escrever qualquer código, faça estas perguntas, uma por vez e em linguagem simples (a pessoa pode não ser programadora):

1. **O que você quer fazer com este site?**
   - **Montar a demo como ela é**, para ver funcionando e trocar depois.
   - **Fazer o site da minha marca** com esta estrutura e estas animações.
   - **Usar só algumas peças** (uma animação ou uma seção) num site que já tenho.
2. Se for a sua marca: o nome, o que oferece e para quem, e **que material já tem** (vídeos de drone, fotos do barco ou do lugar, planta, logo, cores). Avise desde já que o dia preso ao scroll são quatro vídeos do iate da Proa quebrados em quadros: com o barco ou o lugar dela, ele só fica igual com quatro vídeos novos, filmados por ela (drone, 16:9) ou gerados por IA (o guia mostra como, passo a passo, em `arquivos/receitas/LEIA.md`). O código não tem versão sem vídeo: sem quadros novos, o dia continua mostrando o barco da demo.
3. Se forem peças: quais, e onde está o site que vai recebê-las.

Depois, em qualquer caminho, **monte primeiro a demo completa como descrita abaixo** e confira que ela roda: é o caminho testado e fica de referência. Só então aplique a marca ou extraia as peças, seguindo a seção "Personalizar" do guia. Termine com uma lista curta do que ainda é da demo e do que falta a pessoa mandar.

## A demo

Construa a landing page da **Proa**, um charter de iate em Angra dos Reis (RJ). Leia antes o guia do projeto desta pasta (`CLAUDE.md`, ou `AGENTS.md` no Codex e outros agentes: design system, curvas de movimento, regras de qualidade e como personalizar) e olhe as imagens em `arquivos/conceito/`: elas são o alvo visual de cada seção (`00-hero` a `04-reserva`). Os quatro vídeos do dia já vêm quebrados em frames em `arquivos/frames/` (`07h`, `11h`, `18h`, `22h`), e seis módulos prontos fazem a parte difícil. Use todos:

| Módulo | O que faz |
|---|---|
| `arquivos/ease.js` | as quatro curvas da casa (`proa.out`, `proa.in`, `proa.inOut`, `proa.write`) e utilitários (`span`, `lerp`, `clamp`) |
| `arquivos/type.js` | a tipografia em movimento: `textItem(el)` devolve `{ in, out, show, hide }` para qualquer bloco com título `.duo`, parágrafos `[data-lines]` e itens `[data-fade]` |
| `arquivos/reels.js` | o relógio em rolos (odômetro): `reels(el).set(minutos, girando)` |
| `arquivos/frame-scroll.js` | os frames no canvas, com mistura de quadros vizinhos e corte com borrão de movimento |
| `arquivos/day.js` | a peça principal: o pin do dia, o roteiro de vídeo, textos, relógio e o fecho na escotilha |
| `arquivos/intro.js` | a abertura (escotilha) |

O nível pedido é de site premiado (Awwwards Site of the Day), não "site bonito": nenhuma letra cortada, nenhuma transição mole, nenhum trecho morto no scroll. O guia do projeto diz como conferir.

---

## Parte 1 — O site

### Marca e tom
- **Proa**, um barco só: o **Proa 60**, iate a motor de 60 pés (18,3 m), casco branco, convés de teca, três suítes, até 8 hóspedes, tripulação de três. A diária vai das 7h às 22h e custa **R$ 14.800** (pernoite a bordo + R$ 4.200).
- A página vende o **dia**, não o barco. O relógio e a frase de cada hora são a página; o resto apoia.
- Tom: frases curtas e concretas, de quem conhece a baía. Nada de "exclusivo", "experiência única", "sofisticação".
- Paleta: abismo `#04202c` (fundo escuro, o mesmo navy das plantas), turquesa `#2fb3b8` (água; arcos, pinos, plotter; `#1f8f95` sobre fundo claro), areia `#efe6d6` (roteiros), cal `#f7f5f0` (diária e texto sobre escuro), tinta `#0b2129` (texto sobre claro), sol `#e8742c` **só** na rota, no calendário e nos botões de reserva.
- Tipografia (livres, pelo npm): **Monsieur La Doulaise** (script fina, só a palavra de abertura de cada título, 1,5em), **Instrument Serif** (títulos e números, tracking −0,022em), **Figtree** variável (texto e rótulos).

### A assinatura: um relógio de bordo de 24 horas
Um objeto só amarra a página inteira: um anel fino com 24 marcas (0h embaixo, 12h em cima, números 00 · 06 · 12 · 18). Ele é a **escotilha** da abertura, vira o **relógio em rolos** do canto durante o dia, volta como escotilha no **fecho** do dia e reaparece como o **mostrador da diária**. O tempo de verdade do produto (7h → 22h) é sempre o arco turquesa desse anel.

### Títulos (todos)
"Palavra em script" + "frase em serifa", na mesma linha de base. A script aparece como tinta de pena: uma máscara em degradê corre da esquerda para a direita (0,9 s, `proa.write`); a caixa dela tem folga grande (~0,35em) para o traço de entrada nunca encostar na borda. A serifa sobe **palavra por palavra**, cada palavra na própria máscara com folga para acento e descendente (1 s, `proa.out`, stagger 0,06 s). Parágrafos sobem **linha por linha** (SplitText com máscara). Na saída, a script "desescreve" e as palavras sobem por cima em 0,4 s (`proa.in`). Tudo isso é o `type.js`.

### Abertura: a escotilha
Tela abismo. No centro o anel (até 480 px, 56% da altura da tela) com uma janela redonda por dentro dos números, mostrando o primeiro quadro do vídeo das 7h ampliado 1,3×: o barco visto de cima, como por uma escotilha. Embaixo, o relógio em rolos **corre de 00:00 a 07:00 acompanhando o download** do primeiro vídeo (nunca passa dele, leva no mínimo 1,4 s), o dois-pontos pisca e o arco turquesa enche de 0h a 7h. No pé, "PROA" com tracking largo à esquerda e "ANGRA DOS REIS · 23°00′ S 44°18′ W" à direita.
Às 07:00, sem pausa, a escotilha abre até cobrir a tela (1,35 s, `proa.inOut`), a imagem assenta de 1,3× para 1×, o anel cresce e some, o relógio voa ao canto inferior direito e o título do hero começa a ser escrito no meio do movimento; a nav desce e a barra de progresso sobe. `?hd` no endereço segura às 07:00 até os quatro conjuntos Full HD baixarem (para gravar vídeo). Movimento reduzido: sem abertura. O `intro.js` precisa do `<script>` e do `<style>` crítico **inline no `<head>`** (a classe `intro-on` e o `clip-path: circle(0)` no palco), senão o hero pisca antes da escotilha.

### A peça principal: o dia
Seção de tela cheia presa ao scroll por **8,15 alturas de tela**. Um `<canvas>` desenha os quadros dos quatro vídeos, um depois do outro. Posições em telas dentro do pin:

| Trecho | Plano | Relógio | Frase (script + serifa) e janela | Texto curto | Lugar (canto direito) |
|---|---|---|---|---|---|
| 0–0,25 | 1º quadro das 7h parado (hero) | 07:00 | hero 0 → 0,32 | — | — |
| 0,25–2,05 | 07h: vista de cima, o iate ancorado junto à pedra da Ilha Grande; a câmera sobe | 07:00 → 07:45 | "às 7h," + "café na proa…" 0,40 → 1,75 | Âncora na Enseada do Sítio Forte. A água ainda parada e o café passado a bordo. | ILHA GRANDE · 23°09′ S 44°15′ W |
| 2,35–3,95 | 11h: drone baixo pela popa, gente pulando na Lagoa Azul | 11:00 → 11:45 | "às 11h," + "a Lagoa Azul…" 2,45 → 3,70 | Três metros de água transparente até o fundo. Máscara, nadadeira e ninguém com pressa. | LAGOA AZUL · 23°05′ S 44°14′ W |
| 4,25–5,85 | 18h: pôr do sol de popa, o barco navegando para o sol | 18:00 → 18:45 | "às 18h," + "o sol atrás da popa…" 4,35 → 5,60 | Volta devagar pela baía, espumante gelado e as ilhas virando silhueta. | BAÍA DA ILHA GRANDE · 23°04′ S 44°19′ W |
| 6,15–7,45 | 22h: o iate iluminado na água escura, luzes debaixo d'água | 22:00 | "às 22h," + "luz debaixo d'água." 6,25 → 7,30 | Jantar ancorado no Saco do Céu, com as luzes do casco acesas. Quem quiser, dorme a bordo. | SACO DO CÉU · 23°06′ S 44°13′ W |
| 7,45–8,15 | **fecho**: a cena encolhe de volta para a escotilha, o anel volta e o arco desenha 7h → 22h; o relógio sai do canto e pousa embaixo da escotilha em 22:00; legenda "07:00 → 22:00 · QUINZE HORAS A BORDO" | 22:00 | — | — | — |

- **Cada plano é um momento; o corte é um salto de horas.** Os cortes ficam entre os planos (2,05–2,35, 3,95–4,25, 5,85–6,15): a imagem **borra na direção do corte** (horizontal, horizontal, vertical), dá um zoom de 5% e troca de plano no meio do borrão, enquanto o relógio **gira os rolos** até a hora seguinte. Dentro do plano o relógio anda minuto a minuto (cada virada 0,45 s).
- **Os textos não acompanham o scroll**: cada frase tem a sua janela e entra ou sai em tempo (curvas da casa) quando o scroll cruza a borda dela, nos dois sentidos. Ninguém vê frase pela metade nem em câmera lenta. O vídeo, ao contrário, segue o scroll direto: a única suavização é o Lenis (`lerp: 0.1`); nada de `scrub` com atraso por cima.
- **Hero**, como em `conceito/00-hero.jpg`: nav (casco visto de cima em traço fino + "PROA" em serifa com tracking 0,42em; à direita "O dia · O barco · Roteiros · Diária" e o botão de linha "Reservar"). No canto inferior esquerdo, "das 7h" (script) + "às 22h em Angra" (serifa, ~4,8vw); embaixo, em três linhas, "Um iate de 60 pés, cinco ilhas, / uma tripulação de três. / O roteiro é o dia." No pé: à esquerda a barra de progresso fina (360 px) com marcas 07 · 11 · 18 · 22 que acendem no meio de cada corte; no centro um círculo com um fio que pinga e "SCROLL PARA NAVEGAR" (some quando o hero sai); à direita o relógio em rolos.
- Uma sombra do canto inferior esquerdo deixa o texto 100% legível sobre qualquer quadro.
- O pin solta em 8,15 e a escotilha sobe junto com a página enquanto a seção do barco entra por baixo: nenhuma tela vazia entre as duas.

### As outras seções (uma ideia própria cada, nada de cards)
O fundo das três seções sem foto não é fixo: `--bg` e `--fg` mudam com o scroll na fronteira (abismo → verde-mar `#1d5e66` → areia → cal), e a nav troca de tom junto.

1. **O barco — a planta plotada** (abismo com grade fina de prancheta, `conceito/01-barco.jpg`). Uma tela presa por **2,4 telas**: no alto "o barco" (script) + "inteiro para vocês" e, à direita, "Proa 60, casco de 2019, reformado em 2025. Cabe um dia inteiro aqui dentro."; uma barra com as abas "01 FLYBRIDGE · 02 CONVÉS · 03 CABINES" (traço turquesa deslizando até a ativa) e, à direita, uma miniatura do barco de lado com o andar atual aceso e o nome dele ("ANDAR DE CIMA", "CONVÉS PRINCIPAL", "ABAIXO DO CONVÉS"); embaixo, a planta (`arquivos/img/planta-*.webp`, `mix-blend-mode: lighten`).
   - **A planta desce com o scroll, andar por andar, na ordem física**: uma linha turquesa com brilho (o plotter) atravessa a planta e o andar novo aparece atrás dela enquanto o anterior some na frente dela (`clip-path: inset()` nos dois). O plotter vai e volta: flybridge da popa à proa, convés da proa à popa, cabines da popa à proa. O trecho começa com o topo da seção a 40% da tela; em fração desse trecho (2,8 telas): flybridge 0,06–0,34, convés 0,43–0,67, cabines 0,75–0,97.
   - As chamadas de cada cômodo acendem quando a linha passa por elas e apagam quando a linha volta: ponto turquesa (0,5 s com overshoot), fio até fora do casco (0,6 s) e rótulo com detalhe saindo da máscara (0,7 s). Clicar numa aba leva o scroll até o fim daquele andar. Pinos (x, y em fração da imagem):
     - Flybridge: Espreguiçadeiras (0.205, 0.5) · Mesa do flybridge (0.37, 0.48) · Bar e pia (0.51, 0.4) · Segundo timão (0.6, 0.5) · Solário de proa (0.81, 0.5).
     - Convés: Plataforma de banho (0.06, 0.5) · Cockpit (0.18, 0.47) · Salão com ar (0.41, 0.4) · Cozinha (0.46, 0.68) · Timão (0.61, 0.43) · Solário de proa (0.81, 0.5).
     - Cabines: Cabine da tripulação (0.14, 0.38) · Casa de máquinas (0.27, 0.5) · Suíte master (0.465, 0.36) · Suíte com duas camas (0.47, 0.62) · Suíte VIP de proa (0.79, 0.43).
   - Depois do pin, seis colunas entre fios (a linha de cima se desenha), rótulo em caixa alta e valor em serifa grande **contando** até o número: COMPRIMENTO 18,3 m · HÓSPEDES 8 · SUÍTES 3 · TRIPULAÇÃO 3 · VELOCIDADE 26 nós · REFORMA 2025.
2. **Roteiros — carta náutica** (areia, `conceito/02-roteiros.jpg`): à esquerda "três" (script turquesa) em cima de "roteiros, um dia", abas "Ilha Grande · Lagoas · Gipóia" com sublinhado laranja, a lista de paradas (hora · lugar, entre fios) e "42 MILHAS NÁUTICAS · 5 PARADAS". À direita a carta (`arquivos/img/carta.webp`, 1586 × 992) com um SVG por cima no mesmo viewBox: nomes em serifa (Angra dos Reis, Baía da Ilha Grande, Ilha Grande em itálico) e a **rota tracejada laranja desenhada pelo scroll** enquanto a carta entra na tela (do topo dela a 95% da altura da tela até o pé dela a 92%; 60% no celular), terminando com a carta inteira à vista, com um barquinho na ponta; cada ponto numerado cresce na carta e a parada correspondente acende na lista (o fio dela enche de laranja) quando o barco chega nela. Trocar de aba apaga a rota para trás (0,45 s) e desenha a nova (1,6 s). A carta assenta devagar com o scroll (1,08× → 1×, −4% → +4%). Passar o mouse numa parada acende o ponto. Paradas (coordenadas na carta):
   - Ilha Grande: 07:00 Marina, Angra (452, 300) · 09:30 Lagoa Verde (760, 668) · 11:00 Lagoa Azul (905, 590) · 14:00 Saco do Céu (1100, 470) · 18:00 Pôr do sol na baía (1300, 330) — 42 milhas.
   - Lagoas: Marina · 09:00 Ilha da Cataguá (700, 470) · 11:00 Lagoa Azul · 13:30 Lagoa Verde · 17:30 Praia do Abraãozinho (1120, 400) — 36 milhas.
   - Gipóia: Marina · 09:30 Praia do Dentista, Gipóia (585, 520) · 13:00 Ilhas Botinas (470, 490) · 17:30 Pôr do sol na Gipóia (690, 420) — 24 milhas, 4 paradas.
3. **A diária — o dia no relógio** (cal, `conceito/03-diaria.jpg`). Uma tela presa por **1,6 tela**: à esquerda "a diária" (script) em cima de "das 7h às 22h". No centro o mostrador de 24 horas (o mesmo desenho do anel; marcas maiores a cada 6 h; o trecho fora do dia pontilhado). **O barquinho da carta navega pelo arco** de 7h a 22h entre 8% e 90% do pin, deixando o arco turquesa grosso como esteira; no centro "R$ 14.800" em serifa grande, "ATÉ 8 PESSOAS" e uma linha "agora" que troca de item num rolo curto ("07h café na proa" → …). Em volta, os itens acendem quando o barco passa (40% antes, 100% depois, o atual em turquesa): 07h café na proa · 09h travessia · 11h mergulho · 13h almoço do chef · 16h caiaque e stand-up · 18h pôr do sol · 20h jantar · 22h desembarque. À direita "Combustível, tripulação, comida e bebida inclusos. Pernoite a bordo: + R$ 4.200." e o botão de linha laranja "Escolher a data" (a seta entra no hover). As marcas do mostrador correm a partir das 7h quando a seção chega.
4. **Reserva** (`conceito/04-reserva.jpg`): fundo `arquivos/img/reserva.webp` (a popa navegando para o pôr do sol), assentando de 1,14× para 1× com o scroll, sombra à esquerda e embaixo. "reserve" (script) em cima de "o seu dia" grande; "Respondemos pelo WhatsApp em até uma hora, das 7h às 22h." À direita um painel abismo translúcido com blur que **abre como cortina** de baixo para cima (1,2 s, `proa.inOut`) quando chega a 82% da tela, com os dias do calendário acendendo em diagonal: calendário do mês seguinte (passados apagados, já fretados riscados, o escolhido num círculo laranja), DATA, PESSOAS (− 4 +, de 1 a 8), ROTEIRO (select), NOME, WHATSAPP (linha que desenha no foco) e o botão laranja cheio "Reservar o dia" (seta entra no hover). Sem back-end: o envio só confirma na tela.
5. **Rodapé — boa noite** (abismo, uma tela inteira): "22:00" em serifa enorme e "boa noite." em script turquesa embaixo; três colunas entre fios: "Marina Ponta do Cais, / Angra dos Reis, RJ" · e-mail e WhatsApp · Instagram, Roteiros. Embaixo, "PROA" na largura toda, **subindo de trás de uma linha d'água turquesa** letra por letra com o scroll. Linha legal: "Proa Charter Náutico Ltda. · CNPJ 48.311.270/0001-62 · Embarcação inscrita na Capitania dos Portos do Rio de Janeiro · © 2026".

### Nav e cursor
- Nav fixa, transparente durante o dia. Depois do dia, some ao descer e volta ao subir (direção do Lenis) com um véu em degradê; o tom (claro/escuro) segue a superfície debaixo dela; o link da seção atual fica sublinhado. Toda seção começa com padding maior que a altura da nav.
- Cursor próprio só com ponteiro fino: ponto que segue o mouse e anel que vem atrás com inércia, em `mix-blend-mode: difference`; cresce em link, botão, aba, parada e dia do calendário; some sobre campo de texto.

### Celular
Tão caprichado quanto o desktop. O dia usa os mesmos frames em "cover" (metade dos quadros, borrão mais leve); no título, a palavra em script vai para a linha de cima; a sombra sobe do pé até 60% da tela; o lugar da hora vai para o alto, embaixo da nav; a barra de progresso fica acima de "SCROLL PARA NAVEGAR". No barco, a planta fica com 34% da altura da tela (mais larga que ela) e **corre de lado** com o plotter fixo no meio; pinos numerados e a legenda em duas colunas embaixo, acendendo junto. Roteiros com a carta embaixo da lista. Diária com o mostrador e a linha "agora" (sem os rótulos em volta). Reserva com o painel embaixo do título. Rodapé em uma coluna.

### Movimento reduzido
Com `prefers-reduced-motion`: sem abertura e sem rolagem suave; cortes sem borrão; textos trocam por opacidade; planta, rota e arco já aparecem prontos.

---

## Parte 2 — Como construir (stack)

- **Vite sem framework**: HTML, CSS e JS puros. Instale com versão travada (`npm i -E`): `gsap@3.15.0` (usa `ScrollTrigger`, `SplitText` e `CustomEase`, que vêm no pacote), `lenis@1.3.26`, `@fontsource/instrument-serif@5.3.0`, `@fontsource/monsieur-la-doulaise@5.3.0`, `@fontsource-variable/figtree@5.3.0`.
- Estrutura: `index.html` com todas as seções; `src/styles/tokens.css` (variáveis) e `base.css`; **um CSS por seção** em `src/sections/` (`intro`, `nav`, `day`, `boat`, `routes`, `price`, `book`, `foot`); **motion em módulos** em `src/motion/`: os seis prontos de `arquivos/` + `boat.js`, `routes.js`, `price.js`, `book.js`, `reveals.js` (reserva e rodapé), `tone.js` (cor de fundo), `nav.js`, `cursor.js`, `smooth.js`.
- Copie `arquivos/frames/*` para `public/frames/`, `arquivos/img/*` para `public/img/` e `arquivos/favicon.svg` para `public/`. A marca (`arquivos/marca.svg`) entra inline no HTML (cor por `currentColor`).
- Marcação que `day.js` espera dentro de `section.day`: `.day__stage` (com `img.day__still`, `canvas.day__canvas`, `.day__shade`), `.port` com um `<svg viewBox="0 0 300 300">` contendo `circle.port__track`, `circle.port__arc` (r = 140) e `g.port__ticks`; `.day__copy` com `.hero` (título `.duo` + `p[data-lines]`), quatro `article.hour` (título `.duo` + `p.hour__p[data-lines]`), `ul.where` com quatro `li[data-lines]` e `p.day__caption[data-lines]`; e o `.hud` com `.hud__track` (`.hud__fill`, `.hud__ticks li`), `.hud__hint` e `.hud__clock` (vazio: o `reels.js` monta os rolos). Títulos: `<h2 class="duo"><span class="s">às 7h,</span> <span class="r">café na proa…</span></h2>`.
- `day({ section, reduced })` cria o pin e devolve o que a abertura usa; `intro({ dia, hold, lenis, reduced, onReveal })`. Em `main.js`: importe `ease.js` primeiro (registra as curvas), espere `document.fonts.ready` antes de medir texto, crie **todos os pins antes do Lenis** (`lenis.resize()` no refresh do ScrollTrigger), e só então a nav e a abertura.
- Os frames normais têm 12 fps a 1440 px (o `frame-scroll.js` mistura dois quadros vizinhos, então o scrub fica liso). Para refazer a partir de `arquivos/video/*.mp4`: `fps=12`, 1440 px, WebP q66 (o das 7h em q56). Nunca acima de 24 fps.
- `?hd` (para gravar vídeo da página): gere `public/frames-hd/<hora>/` a 24 fps, 1920 px, WebP q92 e deixe fora do git e do deploy (`.gitignore` e `.vercelignore`).
- Desempenho: nada de animação CSS infinita por cima do canvas enquanto ele rola (o dois-pontos do relógio só pisca na abertura; o pingo do "scroll" pausa quando o aviso some); nenhuma leitura de layout (`getBoundingClientRect`, `offsetWidth`) a cada quadro: meça no refresh.
- No fim: `npm run build` precisa passar e o console fica limpo; o `dist/` sobe em qualquer hospedagem estática.
