// Ordem: curvas primeiro, fontes prontas antes de medir texto, todos os pins antes do Lenis,
// depois a nav e a abertura.
import './motion/ease.js';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource/monsieur-la-doulaise/400.css';
import '@fontsource-variable/figtree/index.css';

import './styles/tokens.css';
import './styles/base.css';
import './sections/intro.css';
import './sections/nav.css';
import './sections/day.css';
import './sections/boat.css';
import './sections/routes.css';
import './sections/price.css';
import './sections/book.css';
import './sections/foot.css';

import { day, HD } from './motion/day.js';
import { intro } from './motion/intro.js';
import { boat } from './motion/boat.js';
import { routes } from './motion/routes.js';
import { price } from './motion/price.js';
import { book } from './motion/book.js';
import { reveals } from './motion/reveals.js';
import { tone } from './motion/tone.js';
import { nav } from './motion/nav.js';
import { cursor } from './motion/cursor.js';
import { smooth } from './motion/smooth.js';

gsap.registerPlugin(ScrollTrigger);
gsap.config({ nullTargetWarn: false });
ScrollTrigger.config({ ignoreMobileResize: true });

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

async function boot() {
  scrollTo(0, 0);
  await Promise.all([
    document.fonts.load('1em "Monsieur La Doulaise"'),
    document.fonts.load('1em "Instrument Serif"'),
    document.fonts.load('italic 1em "Instrument Serif"'),
    document.fonts.load('1em "Figtree Variable"'),
  ]).catch(() => {});
  await document.fonts.ready;

  // pins (na ordem da página) antes do Lenis
  let lenis = null;
  const dia = day({ section: document.querySelector('.day'), reduced });
  boat({ section: document.querySelector('.boat'), reduced, lenis: () => lenis });
  routes({ section: document.querySelector('.routes'), reduced });
  price({ section: document.querySelector('.price'), reduced });
  book({ section: document.querySelector('.book'), reduced });
  reveals({ reduced });
  lenis = smooth({ reduced });
  const toneApi = tone({
    wrap: document.querySelector('.tone'),
    routes: document.querySelector('.routes'),
    price: document.querySelector('.price'),
  });
  ScrollTrigger.refresh();

  nav({
    el: document.querySelector('.nav'),
    lenis,
    toneApi,
    dayEnd: () => dia.st.end,
    jumps: { dia: () => dia.jumpTo(1), top: 0 },
  });
  cursor({ reduced });

  intro({
    dia,
    lenis,
    reduced,
    hold: HD ? dia.ready : null,
  });

  // imagens tardias mudam alturas: refaz as medidas
  addEventListener('load', () => ScrollTrigger.refresh());
}

boot();
