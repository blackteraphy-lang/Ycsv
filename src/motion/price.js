// A diária: o barquinho da carta navega pelo mostrador de 24 h de 7h a 22h, deixando a esteira turquesa.
// Presa por PIN telas; o barco anda entre SWEEP[0] e SWEEP[1] do pin. Os itens acendem quando ele passa
// (40% antes, 100% depois, o atual em turquesa) e a linha "agora" troca no centro num rolo curto.
// Mesmo desenho do anel: 0h embaixo, 12h em cima, sentido horário.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { span, lerp } from './ease.js';

export const PIN = 1.6;
const SWEEP = [0.08, 0.9];
const DAY = [7, 22];
export const ITEMS = [
  [7, 'abastecimento no píer'],
  [9, 'saída pela baía'],
  [11, 'mergulho na ilha'],
  [13, 'almoço no restaurante'],
  [15, 'piscina e quadras'],
  [18, 'pôr do sol'],
  [20, 'churrasqueira'],
  [22, 'barco na garagem'],
];
const NS = 'http://www.w3.org/2000/svg';
const R = 150;
const pt = (h, r = R) => {
  const a = (h / 24) * Math.PI * 2;
  return [200 - Math.sin(a) * r, 200 + Math.cos(a) * r];
};
const arcPath = (h0, h1, r = R) => {
  const [x0, y0] = pt(h0, r), [x1, y1] = pt(h1, r);
  const large = ((h1 - h0 + 24) % 24) / 24 > 0.5 ? 1 : 0;
  return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${r} ${r} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
};
const hh = (h) => `${String(h).padStart(2, '0')}h`;

export function price({ section, reduced }) {
  const pinEl = section.querySelector('.price__pin');
  const svg = section.querySelector('.dial__svg');
  const ticksG = svg.querySelector('.dial__ticks');
  const itemsG = svg.querySelector('.dial__items');
  const wake = svg.querySelector('.dial__wake');
  const boatEl = svg.querySelector('.dial__boat');
  const labels = section.querySelector('.dial__labels');
  const nowEl = section.querySelector('.dial__now');

  // trecho do dia (fio) e da noite (pontilhado) como arcos
  const day = svg.querySelector('.dial__day');
  const night = svg.querySelector('.dial__night');
  const dayP = document.createElementNS(NS, 'path');
  dayP.setAttribute('class', 'dial__day');
  dayP.setAttribute('d', arcPath(DAY[0], DAY[1]));
  const nightP = document.createElementNS(NS, 'path');
  nightP.setAttribute('class', 'dial__night');
  nightP.setAttribute('d', arcPath(DAY[1], DAY[0] + 24));
  day.replaceWith(dayP);
  night.replaceWith(nightP);

  // marcas: maiores a cada 6 h; números por dentro
  const ticks = [];
  for (let h = 0; h < 24; h++) {
    const big = h % 6 === 0;
    const [x1, y1] = pt(h, big ? 136 : 141);
    const [x2, y2] = pt(h, big ? 164 : 159);
    const g = document.createElementNS(NS, 'g');
    g.innerHTML = `<line class="${big ? 'big' : ''}" x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}"/>`;
    const [tx, ty] = pt(h, 124);
    const t = document.createElementNS(NS, 'text');
    t.setAttribute('x', tx.toFixed(2));
    t.setAttribute('y', ty.toFixed(2));
    t.textContent = h;
    g.appendChild(t);
    ticksG.appendChild(g);
    ticks.push({ h, g });
  }

  // itens no arco + rótulos em volta
  const items = ITEMS.map(([h, text]) => {
    const [x, y] = pt(h);
    const g = document.createElementNS(NS, 'g');
    g.innerHTML = `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="5.5"/>`;
    itemsG.appendChild(g);
    const [lx, ly] = pt(h, 192);
    const li = document.createElement('li');
    li.innerHTML = `<b>${hh(h)}</b>${text}`;
    li.style.left = `${(lx / 400) * 100}%`;
    li.style.top = `${(ly / 400) * 100}%`;
    const tx = lx < 196 ? '-100%' : lx > 204 ? '0%' : '-50%';
    li.style.transform = `translate(${tx}, -50%)`;
    labels.appendChild(li);
    return { h, text, g, li };
  });

  const C = 2 * Math.PI * R;
  wake.style.strokeDasharray = `0 ${C}`;
  wake.style.strokeDashoffset = `${(-DAY[0] / 24) * C}`;

  // "agora" num rolo curto
  let nowIdx = -1;
  function setNow(i) {
    if (i === nowIdx) return;
    const first = nowIdx < 0;
    nowIdx = i;
    const nu = document.createElement('span');
    nu.className = 'dial__nowin';
    nu.innerHTML = `<b>${hh(items[i].h)}</b>${items[i].text}`;
    const old = nowEl.querySelector('.dial__nowin');
    if (first || reduced) { nowEl.innerHTML = ''; nowEl.appendChild(nu); return; }
    nowEl.appendChild(nu);
    gsap.set(nu, { position: 'absolute', left: 0, right: 0, yPercent: 110 });
    gsap.set(nowEl, { position: 'relative' });
    gsap.to(old, { yPercent: -110, duration: 0.35, ease: 'proa.in', onComplete: () => old.remove() });
    gsap.to(nu, { yPercent: 0, duration: 0.7, ease: 'proa.out', delay: 0.08 });
  }

  let lastKey = '';
  function update(p) {
    const h = lerp(DAY[0], DAY[1], reduced ? 1 : span(p, SWEEP[0], SWEEP[1]));
    const key = h.toFixed(3);
    if (key === lastKey) return;
    lastKey = key;
    wake.style.strokeDasharray = `${((h - DAY[0]) / 24) * C} ${C}`;
    const [x, y] = pt(h);
    const [x2, y2] = pt(h + 0.05);
    const ang = (Math.atan2(y2 - y, x2 - x) * 180) / Math.PI + 90;
    boatEl.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${ang.toFixed(1)}) scale(1.3)`);
    let cur = 0;
    items.forEach((it, i) => { if (h >= it.h - 0.02) cur = i; });
    items.forEach((it, i) => {
      const past = h >= it.h - 0.02;
      it.g.classList.toggle('is-on', past);
      it.li.classList.toggle('is-past', past && i !== cur);
      it.li.classList.toggle('is-now', i === cur);
    });
    setNow(cur);
  }

  ScrollTrigger.create({
    trigger: section,
    start: 'top top',
    end: () => `+=${PIN * innerHeight}`,
    pin: pinEl,
    onUpdate: (self) => update(self.progress),
    onRefresh: (self) => update(self.progress),
  });

  // as marcas correm a partir das 7h quando a seção chega
  if (!reduced) {
    const order = ticks.slice(7).concat(ticks.slice(0, 7)).map((t) => t.g);
    gsap.set(order, { autoAlpha: 0 });
    ScrollTrigger.create({
      trigger: section,
      start: 'top 70%',
      once: true,
      onEnter: () => gsap.to(order, { autoAlpha: 1, duration: 0.5, ease: 'proa.out', stagger: 0.035 }),
    });
  }
  update(0);
}
