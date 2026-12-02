// O barco: a planta plotada andar por andar, na ordem física, presa ao scroll.
//
// A seção fica presa por PIN telas. O trecho do plotter começa com o topo da seção a 40% da tela (PRE telas antes
// do pin) e dura SCAN telas. Em fração desse trecho:
//   flybridge 0,06–0,34 (popa → proa) · convés 0,43–0,67 (proa → popa) · cabines 0,75–0,97 (popa → proa)
// A linha turquesa (plotter) atravessa a planta: o andar novo aparece atrás dela e o anterior some na frente dela.
// Popa à esquerda (x = 0), proa à direita (x = 1).
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { span, lerp } from './ease.js';
import { scrollToY } from './smooth.js';

export const PIN = 2.4;
export const PRE = 0.4;
export const SCAN = PIN + PRE;
const FLOORS = [[0.06, 0.34], [0.43, 0.67], [0.75, 0.97]];
const DIR = [1, -1, 1];
const HULL = [0.12, 0.88];

export const NAMES = ['Andar de cima', 'Convés principal', 'Abaixo do convés'];
// [x, y, nome, detalhe] em fração da imagem
export const PINS = [
  [
    [0.205, 0.5, 'Espreguiçadeiras', 'Quatro, viradas para a popa'],
    [0.37, 0.48, 'Mesa do flybridge', 'Almoço para oito ao ar livre'],
    [0.51, 0.4, 'Bar e pia', 'Gelo, frigobar e churrasqueira'],
    [0.6, 0.5, 'Segundo timão', 'Pilotar com a baía inteira à vista'],
    [0.81, 0.5, 'Solário de proa', 'Colchões e toldo retrátil'],
  ],
  [
    [0.06, 0.5, 'Plataforma de banho', 'Escada até a água'],
    [0.18, 0.47, 'Cockpit', 'Sofá em U e mesa de teca'],
    [0.41, 0.4, 'Salão com ar', 'Sofá, TV e janelas corridas'],
    [0.46, 0.68, 'Cozinha', 'Fogão, forno e duas geladeiras'],
    [0.61, 0.43, 'Timão', 'Posto do capitão'],
    [0.81, 0.5, 'Solário de proa', 'O lugar mais disputado'],
  ],
  [
    [0.14, 0.38, 'Cabine da tripulação', 'Dois beliches e banheiro'],
    [0.27, 0.5, 'Casa de máquinas', 'Dois motores de 1.000 hp'],
    [0.465, 0.36, 'Suíte master', 'Cama de casal e banheiro'],
    [0.47, 0.62, 'Suíte com duas camas', 'Separadas ou juntas'],
    [0.79, 0.43, 'Suíte VIP de proa', 'Cama de casal e claraboia'],
  ],
];

export function boat({ section, reduced, lenis }) {
  const pinEl = section.querySelector('.boat__pin');
  const box = section.querySelector('.plan__box');
  const move = section.querySelector('.plan__move');
  const imgs = [...section.querySelectorAll('.plan__img')];
  const line = section.querySelector('.plan__line');
  const pinsEl = section.querySelector('.plan__pins');
  const legend = section.querySelector('.plan__legend');
  const tabs = [...section.querySelectorAll('.boat__tabs button')];
  const tabline = section.querySelector('.boat__tabline');
  const levels = [...section.querySelectorAll('.boat__side .lv')];
  const floorName = section.querySelector('.boat__floor');
  let mobile = innerWidth < 760;

  // ---- chamadas
  const callouts = PINS.map((list, f) =>
    list.map(([x, y, name, detail], i) => {
      const el = document.createElement('div');
      el.className = `pin ${y < 0.5 ? 'pin--up' : 'pin--down'}${x > 0.72 ? ' pin--right' : ''}`;
      el.style.left = `${x * 100}%`;
      el.style.top = `${y * 100}%`;
      el.innerHTML = `<i class="pin__dot">${i + 1}</i><i class="pin__wire"></i><span class="pin__label"><span><b>${name}</b><em>${detail}</em></span></span>`;
      pinsEl.appendChild(el);
      const dot = el.querySelector('.pin__dot');
      const wire = el.querySelector('.pin__wire');
      const label = el.querySelector('.pin__label > span');
      gsap.set(label, { yPercent: 110 });
      return { f, x, y, el, dot, wire, label, on: false, tl: null };
    }),
  );
  const all = callouts.flat();
  // numeração no celular não aparece no desktop
  if (!mobile) all.forEach((c) => (c.dot.textContent = ''));

  function toggle(c, on, labelOn = on) {
    if (c.on === on && c.labelOn === labelOn) return;
    const was = c.on;
    c.on = on;
    c.labelOn = labelOn;
    if (was === on && on) {
      // só o rótulo muda: o andar que está saindo fica só com ponto e fio
      gsap.to(c.label, { yPercent: labelOn ? 0 : 110, duration: labelOn ? 0.7 : 0.3, ease: labelOn ? 'proa.out' : 'proa.in', overwrite: true });
      return;
    }
    c.tl?.kill();
    if (reduced) {
      gsap.set(c.dot, { scale: on ? 1 : 0 });
      gsap.set(c.wire, { scaleY: on ? 1 : 0 });
      gsap.set(c.label, { yPercent: on ? 0 : 110 });
    } else if (on) {
      c.tl = gsap.timeline()
        .to(c.dot, { scale: 1, duration: 0.5, ease: 'back.out(2.4)' }, 0)
        .to(c.wire, { scaleY: 1, duration: 0.6, ease: 'proa.out' }, 0.12)
        .to(c.label, { yPercent: labelOn ? 0 : 110, duration: 0.7, ease: 'proa.out' }, 0.32);
    } else {
      c.tl = gsap.timeline()
        .to(c.label, { yPercent: 110, duration: 0.3, ease: 'proa.in' }, 0)
        .to(c.wire, { scaleY: 0, duration: 0.3, ease: 'proa.in' }, 0.05)
        .to(c.dot, { scale: 0, duration: 0.3, ease: 'proa.in' }, 0.12);
    }
    c.legend?.classList.toggle('is-on', on);
  }

  // ---- legenda (celular): os itens do andar atual
  let legendFloor = -1;
  function buildLegend(f) {
    if (f === legendFloor) return;
    legendFloor = f;
    legend.innerHTML = '';
    callouts[f].forEach((c, i) => {
      const li = document.createElement('li');
      li.innerHTML = `<i>${String(i + 1).padStart(2, '0')}</i>${c.label.querySelector('b').textContent}`;
      li.classList.toggle('is-on', c.on);
      legend.appendChild(li);
      c.legend = li;
    });
    callouts.forEach((list, k) => k !== f && list.forEach((c) => (c.legend = null)));
  }

  // ---- geometria (medida no refresh)
  let W = 0, H = 0, MW = 0;
  function measure() {
    mobile = innerWidth < 760;
    if (mobile) {
      H = move.offsetHeight;
      W = (H * 21) / 8;
      box.style.width = `${W}px`;
    } else {
      box.style.width = '';
      W = box.offsetWidth;
      H = box.offsetHeight;
    }
    MW = move.offsetWidth;
    all.forEach((c) => {
      // o casco ocupa ~12%–88% da altura da planta: o fio sai dele com uma folga
      const len = c.y < 0.5 ? (c.y - HULL[0]) * H + 18 : (HULL[1] - c.y) * H + 18;
      c.wire.style.height = `${len}px`;
      if (c.y < 0.5) c.el.querySelector('.pin__label').style.bottom = `${len + 4}px`;
      else c.el.querySelector('.pin__label').style.top = `${len + 4}px`;
    });
    const t = tabs[activeTab] || tabs[0];
    tabline.style.width = `${t.offsetWidth}px`;
    tabline.style.transform = `translateX(${t.offsetLeft}px)`;
    lastKey = '';
    update(lastP);
  }

  // ---- estado
  const lineX = (k, p) => {
    let x = span(p, FLOORS[k][0], FLOORS[k][1]);
    if (reduced) x = x >= 0.5 ? 1 : 0; // movimento reduzido: o andar troca pronto, sem plotter
    return DIR[k] > 0 ? x : 1 - x;
  };
  // faixa visível [l, r] do andar k na posição p
  function range(k, p) {
    const [a, b] = FLOORS[k];
    if (p < a) return [0, 0];
    if (p <= b) {
      const x = lineX(k, p);
      return DIR[k] > 0 ? [0, x] : [x, 1];
    }
    const n = FLOORS[k + 1];
    if (!n || p < n[0]) return [0, 1];
    if (p <= n[1]) {
      const x = lineX(k + 1, p);
      return DIR[k + 1] > 0 ? [x, 1] : [0, x];
    }
    return [0, 0];
  }

  let activeTab = 0;
  let lastP = 0;
  let lastKey = '';
  let nameNow = -1;
  function setTab(k) {
    if (k === activeTab && nameNow === k) return;
    activeTab = k;
    tabs.forEach((t, i) => { t.classList.toggle('is-on', i === k); t.setAttribute('aria-selected', i === k); });
    const t = tabs[k];
    tabline.style.width = `${t.offsetWidth}px`;
    tabline.style.transform = `translateX(${t.offsetLeft}px)`;
    levels.forEach((l, i) => l.classList.toggle('is-on', i === k));
    if (nameNow !== k) {
      const first = nameNow < 0;
      nameNow = k;
      const old = floorName.querySelector('span');
      const nu = document.createElement('span');
      nu.textContent = NAMES[k];
      if (first || reduced) { floorName.innerHTML = ''; floorName.appendChild(nu); }
      else {
        floorName.appendChild(nu);
        gsap.set(floorName, { position: 'relative' });
        gsap.set(nu, { position: 'absolute', left: 0, top: 0, yPercent: 110 });
        gsap.to(old, { yPercent: -110, duration: 0.4, ease: 'proa.in', onComplete: () => old.remove() });
        gsap.to(nu, { yPercent: 0, duration: 0.8, ease: 'proa.out', delay: 0.1, onComplete: () => gsap.set(nu, { position: 'static' }) });
      }
    }
    if (mobile) buildLegend(k);
  }

  function update(p) {
    lastP = p;
    // andar ativo: o último que já começou a ser desenhado
    let k = 0;
    for (let i = 0; i < FLOORS.length; i++) if (p >= FLOORS[i][0] - 0.03) k = i;
    // linha
    let lx = 0, la = 0;
    for (let i = 0; i < FLOORS.length; i++) {
      const [a, b] = FLOORS[i];
      if (p >= a - 0.025 && p <= b + 0.025) {
        lx = lineX(i, p);
        la = reduced ? 0 : Math.min(span(p, a - 0.025, a), 1 - span(p, b, b + 0.025));
      }
    }
    const ranges = FLOORS.map((_, i) => range(i, p));
    const key = `${p.toFixed(4)}|${W}`;
    if (key !== lastKey) {
      lastKey = key;
      imgs.forEach((img, i) => {
        const [l, r] = ranges[i];
        img.style.clipPath = r - l <= 0 ? 'inset(0 100% 0 0)' : `inset(0 ${((1 - r) * 100).toFixed(3)}% 0 ${(l * 100).toFixed(3)}%)`;
      });
      line.style.transform = `translate3d(${(lx * W).toFixed(1)}px, 0, 0)`;
      line.style.opacity = la.toFixed(3);
      if (mobile) {
        // a planta corre de lado com o plotter fixo no meio
        const focus = la > 0 ? lx : (k === 1 ? lineX(1, Math.min(p, FLOORS[1][1])) : lineX(k, Math.min(p, FLOORS[k][1])));
        const tx = Math.min(0, Math.max(MW - W, MW / 2 - focus * W));
        box.style.transform = `translate3d(${tx.toFixed(1)}px, 0, 0)`;
      }
    }
    all.forEach((c) => {
      const [l, r] = ranges[c.f];
      const on = r - l > 0 && c.x >= l - 0.002 && c.x <= r + 0.002;
      toggle(c, on, on && c.f === k);
    });
    setTab(k);
  }

  ScrollTrigger.create({
    trigger: section,
    start: 'top top',
    end: () => `+=${PIN * innerHeight}`,
    pin: pinEl,
  });
  const scan = ScrollTrigger.create({
    trigger: section,
    start: `top ${(PRE * 100).toFixed(0)}%`,
    end: () => `+=${SCAN * innerHeight}`,
    onUpdate: (self) => update(self.progress),
    onRefresh: (self) => { measure(); update(self.progress); },
  });

  // abas levam o scroll até o fim daquele andar
  tabs.forEach((t, i) =>
    t.addEventListener('click', () => {
      const y = scan.start + FLOORS[i][1] * SCAN * innerHeight + 4;
      scrollToY(typeof lenis === 'function' ? lenis() : lenis, y, { duration: 1.4 });
    }),
  );

  // ficha: linhas que se desenham e números que contam
  const specs = [...section.querySelectorAll('.spec')];
  const fmt = (v, dec) => v.toLocaleString('pt-BR', { minimumFractionDigits: dec, maximumFractionDigits: dec, useGrouping: false });
  specs.forEach((s) => {
    const b = s.querySelector('[data-count]');
    const to = parseFloat(b.dataset.count);
    const from = parseFloat(b.dataset.from || '0');
    const dec = +(b.dataset.dec || 0);
    s._n = { b, to, from, dec };
    if (!reduced) { b.textContent = fmt(from, dec); gsap.set(s, { '--d': 0 }); }
    else gsap.set(s, { '--d': 1 });
  });
  if (!reduced) {
    ScrollTrigger.create({
      trigger: section.querySelector('.specs'),
      start: 'top 82%',
      once: true,
      onEnter: () => {
        specs.forEach((s, i) => {
          gsap.to(s, { '--d': 1, duration: 1.2, ease: 'proa.out', delay: i * 0.08 });
          const o = { v: s._n.from };
          gsap.to(o, { v: s._n.to, duration: 1.8, ease: 'proa.out', delay: 0.15 + i * 0.08, onUpdate: () => (s._n.b.textContent = fmt(s._n.dec ? o.v : Math.round(o.v), s._n.dec)) });
        });
      },
    });
  }

  addEventListener('resize', measure);
  measure();
  setTab(0);
  return { scan };
}
