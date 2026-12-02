// Roteiros: a rota tracejada desenhada pelo scroll na carta, com o barquinho na ponta.
// A rota se desenha enquanto a carta entra (topo dela a 95% da tela → pé dela a 92%; 60% no celular).
// Cada ponto cresce quando o barco chega e a parada da lista acende. Trocar de aba apaga para trás (0,45 s)
// e desenha a nova (1,6 s). Coordenadas no viewBox da carta (1586 × 992).
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

// Carta ilustrativa: continente em cima e à esquerda (São Vicente, Santos), Guarujá à direita embaixo.
// Distâncias estimadas, ida e volta a partir do pontão do clube: confirmar com a secretaria.
export const ROUTES = [
  {
    name: 'Porchat',
    miles: 10,
    stops: [
      ['07:00', 'Pontão do clube, Japuí', 395, 235],
      ['08:30', 'Praia de Itaquitanduva', 335, 520],
      ['10:30', 'Ilha Porchat', 585, 445],
      ['13:00', 'Ilha Urubuqueçaba', 975, 350],
      ['17:30', 'Pôr do sol na baía', 780, 290],
    ],
  },
  {
    name: 'Ilha das Palmas',
    miles: 16,
    stops: [
      ['07:00', 'Pontão do clube, Japuí', 395, 235],
      ['09:30', 'Ilha das Palmas', 1265, 305],
      ['12:30', 'Praia do Góes', 875, 545],
      ['17:30', 'Pôr do sol no Porchat', 590, 440],
    ],
  },
  {
    name: 'Moela',
    miles: 26,
    stops: [
      ['07:00', 'Pontão do clube, Japuí', 395, 235],
      ['10:00', 'Ilha da Moela', 1380, 278],
      ['13:00', 'Costa do Guarujá', 1420, 470],
      ['15:30', 'Ilha das Palmas', 1265, 305],
      ['18:00', 'Pôr do sol na baía', 780, 290],
    ],
  },
];
const NS = 'http://www.w3.org/2000/svg';

// curva suave pelos pontos (Catmull-Rom → Bézier)
function segments(pts) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const t = 1 / 6;
    const c1 = [p1[0] + (p2[0] - p0[0]) * t, p1[1] + (p2[1] - p0[1]) * t];
    const c2 = [p2[0] - (p3[0] - p1[0]) * t, p2[1] - (p3[1] - p1[1]) * t];
    out.push(`C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0]} ${p2[1]}`);
  }
  return out;
}

export function routes({ section, reduced }) {
  const chart = section.querySelector('.chart');
  const move = section.querySelector('.chart__move');
  const svg = section.querySelector('.chart__svg');
  const pathEl = svg.querySelector('.route__path');
  const reveal = svg.querySelector('.route__reveal');
  const dotsG = svg.querySelector('.route__dots');
  const boatEl = svg.querySelector('.route__boat');
  const list = section.querySelector('.stops');
  const miles = section.querySelector('.routes__miles');
  const tabs = [...section.querySelectorAll('.routes__tabs button')];
  const mobile = () => innerWidth < 900;

  let route = 0;
  let L = 0;
  let stopLen = [];
  let dots = [];
  let items = [];
  const draw = { scroll: 0, k: 1 };
  let lastKey = '';

  function build(k) {
    route = k;
    const r = ROUTES[k];
    const pts = r.stops.map((s) => [s[2], s[3]]);
    const segs = segments(pts);
    const d = `M${pts[0][0]} ${pts[0][1]} ${segs.join(' ')}`;
    pathEl.setAttribute('d', d);
    reveal.setAttribute('d', d);
    L = pathEl.getTotalLength();
    // comprimento até cada parada
    stopLen = [0];
    const tmp = document.createElementNS(NS, 'path');
    for (let i = 1; i < pts.length; i++) {
      tmp.setAttribute('d', `M${pts[0][0]} ${pts[0][1]} ${segs.slice(0, i).join(' ')}`);
      stopLen.push(tmp.getTotalLength());
    }
    reveal.style.strokeDasharray = `${L} ${L + 10}`;
    // pontos
    dotsG.innerHTML = '';
    dots = pts.map(([x, y], i) => {
      const g = document.createElementNS(NS, 'g');
      g.setAttribute('class', 'route__dot');
      g.innerHTML = `<circle r="17"></circle><text>${i + 1}</text>`;
      g.setAttribute('transform', `translate(${x} ${y}) scale(0)`);
      dotsG.appendChild(g);
      return { g, x, y, s: { v: 0 }, on: false };
    });
    // lista
    list.innerHTML = '';
    items = r.stops.map(([t, name], i) => {
      const li = document.createElement('li');
      li.className = 'stop';
      li.innerHTML = `<span>${t}</span><b>${name}</b>`;
      li.addEventListener('pointerenter', () => hover(i, true));
      li.addEventListener('pointerleave', () => hover(i, false));
      list.appendChild(li);
      return li;
    });
    miles.textContent = `${r.miles} milhas náuticas · ${r.stops.length} paradas`;
    lastKey = '';
  }

  function hover(i, on) {
    const d = dots[i];
    if (!d) return;
    d.g.classList.toggle('is-hover', on);
    d.hover = on;
    paintDot(d);
  }
  function paintDot(d) {
    const s = d.s.v * (d.hover ? 1.25 : 1);
    d.g.setAttribute('transform', `translate(${d.x} ${d.y}) scale(${s.toFixed(3)})`);
  }
  function setDot(d, on) {
    if (d.on === on) return;
    d.on = on;
    gsap.killTweensOf(d.s);
    if (reduced) { d.s.v = on ? 1 : 0; paintDot(d); return; }
    gsap.to(d.s, { v: on ? 1 : 0, duration: on ? 0.6 : 0.3, ease: on ? 'back.out(2.2)' : 'proa.in', onUpdate: () => paintDot(d) });
  }

  function render() {
    const f = Math.max(0, Math.min(1, draw.scroll * draw.k));
    const key = `${route}|${f.toFixed(4)}`;
    if (key === lastKey) return;
    lastKey = key;
    const len = f * L;
    reveal.style.strokeDashoffset = `${L - len}`;
    const p = pathEl.getPointAtLength(Math.max(0.01, len));
    const q = pathEl.getPointAtLength(Math.min(L, len + 4));
    const p0 = len + 4 > L ? pathEl.getPointAtLength(Math.max(0, len - 4)) : p;
    const q0 = len + 4 > L ? p : q;
    const ang = (Math.atan2(q0.y - p0.y, q0.x - p0.x) * 180) / Math.PI + 90;
    boatEl.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${ang.toFixed(1)}) scale(1.6)`);
    boatEl.style.opacity = f > 0.001 ? 1 : 0;
    dots.forEach((d, i) => {
      const on = f > 0.001 && len >= stopLen[i] - 1;
      setDot(d, on);
      items[i]?.classList.toggle('is-on', on);
    });
  }

  build(0);
  ScrollTrigger.create({
    trigger: chart,
    start: 'top 95%',
    end: () => (mobile() ? 'bottom 60%' : 'bottom 92%'),
    onUpdate: (self) => { draw.scroll = reduced ? 1 : self.progress; render(); },
    onRefresh: (self) => { draw.scroll = reduced ? 1 : self.progress; render(); },
  });
  if (!reduced) {
    gsap.fromTo(move, { scale: 1.08, yPercent: -4 }, {
      scale: 1, yPercent: 4, ease: 'none',
      scrollTrigger: { trigger: chart, start: 'top bottom', end: 'bottom top', scrub: true },
    });
  }

  let switching;
  tabs.forEach((t, i) =>
    t.addEventListener('click', () => {
      if (i === route && !switching) return;
      tabs.forEach((b, j) => b.setAttribute('aria-selected', j === i));
      switching?.kill();
      const swap = () => {
        build(i);
        render();
        section.querySelectorAll('.stop').forEach((li, k) => gsap.from(li, { autoAlpha: 0, y: 10, duration: 0.6, ease: 'proa.out', delay: k * 0.05 }));
      };
      if (reduced) { swap(); return; }
      switching = gsap.timeline({ onComplete: () => (switching = null) })
        .to(draw, { k: 0, duration: 0.45, ease: 'proa.inOut', onUpdate: render })
        .add(swap)
        .to(draw, { k: 1, duration: 1.6, ease: 'proa.inOut', onUpdate: render });
    }),
  );

  render();
}
