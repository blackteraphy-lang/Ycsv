# Receitas: como as imagens e os vídeos da Proa foram feitos

Os quatro vídeos do dia, as três plantas do barco, a carta náutica e o fundo da reserva foram gerados por IA, a partir destes prompts. Aqui estão eles, na ordem em que foram feitos, para você refazer tudo com o **seu** barco e o **seu** lugar. Os prompts estão em inglês porque os geradores entendem melhor; o que muda de um barco para outro está marcado em cada passo.

Nenhuma IA de código edita os vídeos que já existem: não dá para "trocar o iate pelo meu barco" dentro deles. Para o seu barco aparecer no dia, é preciso ter quatro vídeos novos, filmados ou gerados como abaixo.

## Do que você precisa

- **Um gerador de imagem que aceite foto de referência**: ChatGPT (imagens), Gemini, Midjourney (com referência de imagem) ou outro.
- **Um gerador de vídeo com "imagem para vídeo"** (você manda o primeiro quadro e ele anima) e "texto para vídeo": Kling, Seedance, Veo, Wan, Runway, Hailuo ou outro. Os vídeos da Proa foram feitos no Wan, em 1080p, com quatro clipes de 4 s, cerca de US$ 0,70 cada (US$ 2,70 no total). Conforme o modelo e a plataforma, cada clipe custa de US$ 0,50 a US$ 7.
- **Fotos boas do seu barco**: de cima (drone) e de popa, com luz de dia. É a referência que mantém o barco igual em todas as imagens.
- Para quebrar o vídeo em quadros: `ffmpeg` e `cwebp` instalados (a IA do seu editor instala).

**Se você já tem vídeos de drone do seu barco**, pule os passos 1 e 2: escolha quatro trechos de 4 s, um por hora do dia (manhã, mergulho, pôr do sol, noite), cada um com um movimento de câmera só, e vá direto ao passo 3.

## Passo a passo

1. **Primeiro quadro das 7h** (`07h-inicio`). O barco visto de cima, no centro, proa para cima, ocupando uns 65% da altura, ancorado em água clara junto à costa. Anexe a foto do seu barco. Troque nos prompts a descrição do iate ("a sleek white 60-foot motor yacht with...", repetida em todos) pela do seu barco, e o lugar (Ilha Grande, Angra dos Reis) pelo seu. Essa imagem vira o hero e a janela da escotilha: gere até ficar boa e só depois passe ao vídeo.
2. **Clipes** (`07h`, `11h`, `18h`, `22h`). 16:9, 1080p, 4 s, um movimento de câmera por clipe, sem cortes.
   - `07h`: "imagem para vídeo" com o quadro do passo 1 como primeiro quadro. O drone sobe devagar com o barco no centro.
   - `11h`, `18h`, `22h`: foram feitos como "texto para vídeo". Se o barco sair diferente de um clipe para outro, gere um primeiro quadro para cada um (com a foto do barco anexada) e use "imagem para vídeo".
   - O gerador pode inventar bandeira, letreiro ou logo no casco. Na demo isso aconteceu e foi corrigido à mão; o mais simples é gerar de novo.
   - Se o seu negócio não é um dia no barco (uma pousada, um passeio, um restaurante), mantenha as quatro horas e troque as cenas: o site conta o dia pelo relógio, qualquer que seja o lugar.
3. **Quadros**. Para cada clipe, 12 quadros por segundo, 1440 px de largura, WebP. A IA do seu editor roda algo como:
   `ffmpeg -i 07h.mp4 -vf "fps=12,scale=1440:-2:flags=lanczos" tmp/%04d.png` e depois `cwebp -q 66` em cada PNG, gravando `public/frames/07h/0001.webp`, `0002.webp`...
   Em cada pasta, um `manifest.json` com `{ "count": 48, "fps": 12, "width": 1440, "height": 810, "ext": "webp" }` (o `count` é o número de quadros). O hero (`public/img/hero.webp`, 1920 × 1080) é o primeiro quadro do clipe das 7h.
4. **Planta do convés** (`planta-conves`). Desenho de linhas claras sobre azul-marinho `#071c24`, 2100 × 800, proa para a direita. Anexe uma foto de cima do seu barco para o casco sair com a forma certa e troque a lista de cômodos pela do seu barco. Se o barco tem planta do estaleiro, anexe também.
5. **Flybridge e cabines** (`planta-flybridge`, `planta-cabines`). Anexe a planta do convés do passo 4: o casco tem que ficar exatamente no mesmo lugar nas três, porque elas trocam uma pela outra no scroll. Se o seu barco tem só um ou dois andares, a IA do seu editor tira as abas que sobram.
6. **Carta náutica** (`carta`). 16:10, sem nenhum texto. Descreva a costa e as ilhas do seu lugar. Os nomes e a rota não vão na imagem: entram por cima, no código.
7. **Fundo da reserva** (`reserva`). O barco pequeno no centro, de popa, indo para o pôr do sol. Anexe a foto do seu barco.

Depois de trocar as plantas e a carta, a IA do seu editor refaz as coordenadas dos cômodos (`PINS` em `src/motion/boat.js`) e das paradas (`ROUTES` em `src/motion/routes.js`) olhando as imagens novas.

Formatos que o site espera: quadros do dia em WebP com 1440 px (16:9), hero 1920 × 1080, plantas 2100 × 800, carta 1586 × 992, reserva 16:9 com 1672 px ou mais, tudo em WebP. A IA do seu editor converte e redimensiona.

## Sem vídeo novo

O site não tem uma versão do dia com fotos fixas: a abertura espera o primeiro vídeo baixar e o dia inteiro é desenhado a partir dos quadros. Sem vídeo do seu barco, o caminho é manter os vídeos da demo por enquanto e trocar o resto (textos, preço, roteiros, plantas, carta, reserva). Se quiser um dia com fotos fixas, peça isso à IA do seu editor como uma mudança nova no código, sabendo que o efeito de câmera e os cortes com borrão se perdem.
