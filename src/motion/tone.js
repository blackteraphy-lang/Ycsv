// Cor de fundo das seções sem foto: abismo → verde-mar → areia → cal, presa ao scroll na fronteira.
// --bg e --fg ficam no wrapper .tone; a nav lê o tom pela luminância.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

// repetem os tokens de tokens.css
export const C = {
  abismo: '#04202c',
  verde: '#1d5e66',
  areia: '#efe6d6',
  cal: '#f7f5f0',
  tinta: '#0b2129',
};

const lum = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const toHex = (c) => {
  const m = c.match(/\d+(\.\d+)?/g);
  if (!m) return c;
  return '#' + m.slice(0, 3).map((v) => Math.round(+v).toString(16).padStart(2, '0')).join('');
};

export function tone({ wrap, routes, price }) {
  let stops = [];
  let lastKey = '';
  let light = false;

  function measure() {
    const H = innerHeight;
    const y = (el) => el.getBoundingClientRect().top + scrollY;
    const r = y(routes);
    const p = y(price);
    // [posição do scroll, fundo, texto]
    stops = [
      [r - 0.95 * H, C.abismo, C.cal],
      [r - 0.55 * H, C.verde, C.cal],
      [r - 0.15 * H, C.areia, C.tinta],
      [p - 0.65 * H, C.areia, C.tinta],
      [p - 0.2 * H, C.cal, C.tinta],
    ];
    apply(scrollY);
  }

  function at(s) {
    if (s <= stops[0][0]) return [stops[0][1], stops[0][2]];
    for (let i = 1; i < stops.length; i++) {
      const [b, bg, fg] = stops[i];
      const [a, bg0, fg0] = stops[i - 1];
      if (s <= b) {
        const t = (s - a) / (b - a);
        return [gsap.utils.interpolate(bg0, bg, t), gsap.utils.interpolate(fg0, fg, t)];
      }
    }
    const l = stops[stops.length - 1];
    return [l[1], l[2]];
  }

  function apply(s) {
    if (!stops.length) return;
    const [bg, fg] = at(s);
    const k = bg + fg;
    if (k === lastKey) return;
    lastKey = k;
    wrap.style.setProperty('--bg', bg);
    wrap.style.setProperty('--fg', fg);
    light = lum(toHex(bg)) > 0.45;
  }

  ScrollTrigger.create({
    trigger: wrap,
    start: 'top bottom',
    end: 'bottom top',
    onUpdate: () => apply(scrollY),
    onRefresh: measure,
  });
  measure();
  return { isLight: () => light };
}
