# Guia do projeto — Proa

(Salve como `CLAUDE.md` na raiz do projeto se você usa o Claude Code, ou como `AGENTS.md` se usa o Codex, o Cursor ou outro agente. O conteúdo é o mesmo.)

Guia para construir e manter a landing page da Proa (charter de iate em Angra dos Reis, um barco só). Leia inteiro antes de codar.

## O que importa
- O nível é de site premiado (Awwwards Site of the Day). Isso quer dizer, na prática: nenhuma letra cortada, nenhuma transição mole ou genérica, nenhum trecho morto no scroll, 60 fps. Um site "bonito" com esses defeitos está reprovado.
- A página tem **uma peça principal**: o dia no barco, quatro planos de vídeo presos ao scroll (7h, 11h, 18h, 22h), com corte borrado entre eles, uma frase por hora, um relógio em rolos de 07:00 a 22:00 e o fecho de volta na escotilha. Ela vem primeiro e precisa estar perfeita antes das outras seções.
- Um objeto amarra tudo: o **relógio de bordo de 24 horas** (escotilha na abertura e no fecho, relógio do canto, mostrador da diária). Não troque por outro elemento em cada seção.
- Cada seção tem uma ideia própria e presa ao scroll quando faz sentido (planta plotada andar por andar, rota desenhada na carta, barquinho navegando no relógio, calendário de bordo). Nunca troque isso por grade de cards com ícone.
- As imagens em `arquivos/conceito/` são o alvo. Compare o resultado com elas.

## Design system
Tokens em `src/styles/tokens.css`, sempre por variável:

| Token | Valor | Uso |
|---|---|---|
| `--abismo` | `#04202c` | fundo escuro (abertura, barco, rodapé); igual ao fundo das plantas |
| `--turquesa` | `#2fb3b8` | água: arcos, pinos, plotter, linha d'água do rodapé |
| `--turquesa-escura` | `#1f8f95` | turquesa sobre fundo claro (contraste) |
| `--areia` | `#efe6d6` | fundo dos roteiros |
| `--cal` | `#f7f5f0` | fundo da diária; texto sobre escuro |
| `--tinta` | `#0b2129` | texto sobre claro |
| `--tinta-2` | `#4d5f64` | secundário sobre claro |
| `--sol` | `#e8742c` | **só** rota, calendário e botões de reserva |
| `--bg` / `--fg` | interpolados | fundo e texto das seções sem foto, mudando com o scroll (`tone.js`) |

- Títulos: uma palavra em **Monsieur La Doulaise** (1,5em, mesma linha de base) + o resto em **Instrument Serif** 400, entrelinha 1, tracking −0,022em. Números grandes com −0,02 a −0,03em.
- Texto: **Figtree** variável 400–500, 15–21 px. Rótulos: 10–11 px, caixa alta, tracking 0,24em. Relógio e números com `tabular-nums`.
- Margem lateral `--gutter: clamp(20px, 3.4vw, 56px)`; nav 96 px (72 no celular).
- Fontes pelo npm (Fontsource), nada de link externo.

## Movimento
Curvas da casa (`src/motion/ease.js`); **nunca** `power1`, `ease` ou `linear` em movimento visível fora do que é preso ao scroll.

| Curva | Uso | Duração |
|---|---|---|
| `proa.out` (0.16, 1, 0.3, 1) | entradas | 0,9–1,0 s |
| `proa.in` (0.7, 0, 0.84, 0) | saídas | 0,3–0,45 s |
| `proa.inOut` (0.76, 0, 0.24, 1) | cena: escotilha, cortina, rota trocando | 1,2–1,6 s |
| `proa.write` (0.55, 0.05, 0.3, 1) | a script sendo escrita | 0,9 s |

- **Textos de títulos e parágrafos sempre pelo `type.js`** (`textItem(el).in()/.out()`): script por máscara em degradê, serifa por palavra, parágrafo por linha. Nenhum título com `overflow: hidden` na caixa da linha: é isso que corta o traço de entrada da script e os acentos.
- O que é preso ao scroll segue o scroll direto (vídeo, plotter, rota, barquinho da diária, cor de fundo, PROA do rodapé). O que é texto entra e sai **em tempo**, disparado por uma janela do scroll, nos dois sentidos. Nunca scrube a entrada de uma frase.
- Uma suavização só: Lenis `lerp: 0.1`. Nada de `scrub: 0.5` (ou proxy com inércia) por cima: o vídeo fica atrasado em relação à página.
- Os números do scroll ficam no topo de cada módulo (`PIN`, `CLIP`, `CUT`, `TEXT`, `O` em `day.js`; `PIN`, `PRE`, `SCAN` em `boat.js`; `PIN`, `SWEEP` em `price.js`). Mudar a duração de um trecho é mudar esses números, não espalhar `start`/`end` pelo código.

## Regras de código
- Vite sem framework; dependências com versão travada.
- Uma seção por CSS em `src/sections/`; motion em `src/motion/`, um módulo por seção.
- `await document.fonts.ready` antes de medir texto. Pins do ScrollTrigger antes do Lenis; `lenis.resize()` no refresh.
- Vídeo só como frames WebP num canvas (nunca `video.currentTime`, que engasga no iOS). DPR máximo 2 (1,5 no celular). No celular, metade dos quadros.
- Borrão do corte por cópias deslocadas no canvas (o `ctx.filter` não existe no Safari): 10 cópias no desktop, 6 no celular.
- Nada de leitura de layout por quadro (meça no refresh e no resize) e nada de animação CSS infinita por cima do canvas enquanto ele rola: os dois custam quadros no celular.
- Escrever estilo só quando o valor muda (o `update` do dia roda a cada quadro).
- Texto em cima do vídeo sempre com a sombra do canto (gradiente) e `text-shadow` leve: legível em qualquer quadro.
- Plantas e carta com coordenadas em fração da imagem; o SVG da carta usa o mesmo viewBox da imagem.
- `prefers-reduced-motion`: sem abertura nem Lenis, cortes sem borrão, textos só por opacidade, planta/rota/arco prontos.
- Textos em PT-BR com acento certo; "′", "°", "·", "→" e "…" tipográficos.

## Como conferir
Olhe rolando, não só em print parado: print não mostra easing, atraso do scroll nem máscara cortando letra no meio do movimento.

1. `npm run dev` e abra no navegador. Recarregue para ver a abertura: o anel com o barco dentro, o relógio correndo até 07:00, a escotilha abrindo **sem pausa** e o relógio pousando no canto sem salto.
2. Hero: "das 7h às 22h em Angra" legível, o "d" de "das" inteiro (sem corte vertical à esquerda), nada cobrindo o texto.
3. Role devagar o dia inteiro: quatro planos, borrão em cada corte com os rolos do relógio girando (07:45 → 11:00 → 18:00 → 22:00), cada frase entrando inteira e saindo inteira. Pare no meio de uma entrada: ela termina sozinha.
4. Role rápido e devagar: o vídeo para junto com a página (sem continuar andando depois).
5. Fim do dia: a cena encolhe para a escotilha, o relógio pousa embaixo dela em 22:00 e o barco entra por baixo. Nenhuma tela vazia.
6. Barco: o plotter desenha flybridge, convés e cabines conforme você rola, apaga o andar anterior e as chamadas acendem e apagam com ele; as abas levam ao andar.
7. Roteiros: a rota se desenha com o scroll e as paradas acendem quando o barco chega; as três abas funcionam; os pontos caem na água certa.
8. Diária: o barquinho dá a volta de 7h a 22h e os oito itens acendem; o "agora" troca no centro.
9. Reserva: escolher dia, pessoas e enviar mostra a confirmação. Rodapé: PROA sobe da linha d'água.
10. Celular (390 × 844): nada corta, nada sobrepõe; a planta corre de lado. Larguras 1456 e 1280: nenhum texto fora da tela. `npm run build` sem erro; console sem erro. Se puder, confira também no Safari.

## Personalizar

O site chega como a demo da Proa, um charter inventado. Esta seção vale sempre que a pessoa pedir uma mudança, hoje ou daqui a meses: trocar a marca, um texto, uma foto, os vídeos, ou levar uma seção para outro site.

### Antes de mexer
- Se ainda não sabe o objetivo, pergunte qual destes é (uma pergunta por vez, em linguagem simples):
  1. **Ver a demo funcionando** como está, para trocar depois.
  2. **O site da minha marca**, com esta estrutura e estas animações.
  3. **Só algumas peças** (uma animação ou seção) para um site que já existe.
- Para o caminho 2, pergunte o que ainda não sabe: nome da marca, o que oferece e para quem, preço e o que inclui, roteiros, cores e logo (se tiver), e **que material a pessoa já tem** (vídeos de drone, fotos do barco ou do lugar, planta, mapa). Não peça tudo de uma vez.
- Para o caminho 3, pergunte quais peças e onde fica o site de destino. Leia o código do destino antes: se for React, Next ou outro framework, adapte o módulo de `src/motion/` ao framework em vez de colar o HTML desta página.
- Diga com clareza o que muda só com texto e o que depende de material novo (tabela abaixo). Ninguém consegue "pôr o meu barco no vídeo" editando os quadros atuais: o dia mostra o iate da Proa, e o barco ou o lugar da pessoa só aparece com quatro vídeos novos, filmados ou gerados como em `arquivos/receitas/LEIA.md`.

### O que muda e onde
| o quê | onde | precisa de material novo? |
|---|---|---|
| Nome, títulos, frases das horas, textos, preço, contatos, linha legal | `index.html` (a palavra PROA aparece na abertura `.intro__word`, na nav `.nav__word` e no rodapé `.foot__word`, letra por letra) | não |
| Coordenadas e nomes dos lugares | `index.html`: `.intro__coord`, a lista `ul.where` do dia e os `<text class="chart__name">` da carta | não |
| Cores da marca | `src/styles/tokens.css` e as cores de fundo do scroll em `C` (`src/motion/tone.js`), que repetem os tokens | não |
| Fontes | `@fontsource` no `package.json` + `--f-script`, `--f-serif` e `--f-sans` em `tokens.css`; a script precisa de folga na caixa (ver "Movimento") | não |
| Marca (casco visto de cima) e favicon | SVG inline no `index.html` (de `src/assets/marca.svg`) e `public/favicon.svg` | o logo dela, em SVG |
| Horas do dia e duração de cada trecho | `CLIPS`, `HOURS`, `PIN`, `CLIP`, `CUT`, `TEXT` e `MIN` no topo de `src/motion/day.js`; as quatro `article.hour` no `index.html` | não, se manter quatro planos |
| Ficha do barco (comprimento, hóspedes...) | colunas com `data-count` no `index.html` | não |
| Cômodos da planta | `PINS` e `NAMES` em `src/motion/boat.js` (x, y em fração da imagem) | só se trocar a planta |
| Roteiros e paradas | `ROUTES` em `src/motion/routes.js` (coordenadas na carta, viewBox 1586 × 992), abas no `index.html` e o `<select name="roteiro">` da reserva | só se trocar a carta |
| Itens da diária | `ITEMS` em `src/motion/price.js`; preço em `.dial__price` no `index.html` | não |
| Dias já fretados no calendário | `TAKEN` em `src/motion/book.js` | não |
| Tirar uma seção | apague o HTML, o import do CSS e a chamada dela no `src/main.js`, e confira a cor de fundo em `tone.js` na fronteira que mudou | não |
| Plantas do barco | `public/img/planta-flybridge.webp`, `planta-conves.webp`, `planta-cabines.webp` | sim: plantas do barco dela (receitas) |
| Carta náutica | `public/img/carta.webp` | sim, se o lugar mudar (receitas) |
| Fundo da reserva | `public/img/reserva.webp` | sim, para mostrar o barco dela |
| O dia (os quatro vídeos) e a foto do hero | `public/frames/07h`, `11h`, `18h`, `22h` (com `manifest.json`) + `public/img/hero.webp` (o 1º quadro das 7h) | sim: quatro vídeos novos |

### Material da pessoa
Para cada peça visual, ofereça estes caminhos, do mais simples para o mais trabalhoso, e deixe a pessoa escolher:
1. **Manter a imagem da demo por enquanto** e trocar o resto. O site fica pronto hoje, mas com o iate da Proa no vídeo, na planta e na reserva: diga isso.
2. **Usar o que ela já tem.** Antes de trocar, confira:
   - Vídeos do dia: quatro clipes 16:9, de 4 s ou mais, Full HD, câmera com um movimento só (drone subindo, deslizando ou orbitando), sem cortes nem texto, um por hora do dia. Quebre cada um em quadros como em `arquivos/receitas/LEIA.md` (12 fps, 1440 px, WebP) e troque `public/frames/<hora>/`; o hero (`public/img/hero.webp`, 1920 × 1080) é o primeiro quadro do primeiro clipe.
   - Fundo da reserva: foto 16:9 com 1672 px de largura ou mais, o barco pequeno no meio e água escura no terço de baixo (o texto fica à esquerda e embaixo).
   - Plantas: desenho de linhas claras sobre o fundo `#071c24`, 2100 × 800 (21:8), o casco no mesmo lugar nas três. Planta de estaleiro em PDF serve como base, mas precisa ser redesenhada nesse estilo; depois refaça os `PINS`.
   - Carta: 1586 × 992 (16:10), sem nenhum texto na imagem (os nomes vêm do SVG); depois refaça as coordenadas de `ROUTES`.
   - Vídeo tremido, vertical, escuro ou com corte no meio estraga o dia: diga isso e proponha o caminho 3.
3. **Gerar com IA** seguindo `arquivos/receitas/LEIA.md`: são os prompts que fizeram cada imagem e cada clipe da demo. Troque a descrição do barco (repetida em todos os prompts) e do lugar pelos dela e adapte cada prompt; a pessoa roda no gerador de imagem e de vídeo que usar e devolve os arquivos. Você converte e quebra os vídeos em quadros.
4. **Sem vídeo novo**: o código não tem uma versão do dia com fotos fixas. Sem os quadros, a abertura não abre (o relógio conta o download do primeiro vídeo e fica em 00:00), e com o movimento reduzido o canvas fica vazio e só a foto do hero aparece atrás dos textos durante as 8 telas do pin. Se a pessoa não tiver vídeo, mantenha os da demo por enquanto e deixe isso na lista do fim; não invente um modo sem vídeo sem ela pedir.

### Regras ao trocar
- As regras de motion acima continuam valendo: texto entra e sai em tempo pelo `type.js`, nunca preso ao scroll; o vídeo segue o scroll direto; nenhum corte sem borrão.
- Quadros novos: `manifest.json` com `{ count, fps, width, height, ext }`, quadros `0001.webp`, `0002.webp`... e 12 fps (nunca acima de 24). Se o clipe tiver outra duração, ajuste `CLIP` e `TEXT` em `day.js` para cada frase ainda caber no seu plano.
- Planta e pinos andam juntos, carta e rotas também: trocou a imagem, refaça as coordenadas e confira cada ponto no lugar certo.
- Nada de texto, preço, CNPJ, telefone ou depoimento inventado como se fosse da marca: o que a pessoa não informou fica marcado como `[preencher]` e entra na lista do fim.
- Depois de cada troca, rode o "Como conferir" de novo nos trechos que mudaram, e no fim liste para a pessoa o que ficou da demo (vídeos, plantas, carta, fotos, textos) e o que falta ela mandar.
