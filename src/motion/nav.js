// Nav fixa: transparente durante o dia; depois some ao descer e volta ao subir (direção do Lenis), com véu.
// O tom (claro/escuro) segue a superfície debaixo dela; o link da seção atual fica sublinhado.
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { scrollToY } from './smooth.js';

export function nav({ el, lenis, dayEnd, toneApi, jumps = {} }) {
  const links = [...el.querySelectorAll('[data-nav]')];
  const surfaces = [...document.querySelectorAll('[data-tone]')].filter((s) => s !== el);
  const wrap = document.querySelector('.tone');
  let marks = [];
  let lastY = scrollY;
  let hidden = false;
  let veil = false;
  let lightNow = null;
  let onLink = '';

  function measure() {
    const y = (n) => n.getBoundingClientRect().top + scrollY;
    marks = surfaces.map((s) => ({ s, top: y(s), bottom: y(s) + s.offsetHeight, tone: s.dataset.tone }));
  }

  function update(sy = scrollY, dir = 0) {
    const end = dayEnd();
    // some/volta
    const wantHide = sy > end + 40 && dir > 0;
    const wantShow = dir < 0 || sy <= end + 40;
    if (wantHide && !hidden) { hidden = true; el.classList.add('is-hidden'); }
    else if (wantShow && hidden) { hidden = false; el.classList.remove('is-hidden'); }
    const v = sy > end - 10;
    if (v !== veil) { veil = v; el.classList.toggle('is-veil', v); }

    // tom pela superfície embaixo da nav
    const probe = sy + 40;
    let light = false;
    for (const m of marks) {
      if (probe >= m.top && probe < m.bottom) {
        if (m.s.closest('.tone') === wrap && wrap) light = toneApi.isLight();
        else light = m.tone === 'light';
        break;
      }
    }
    if (light !== lightNow) { lightNow = light; el.classList.toggle('is-light', light); }

    // seção atual
    const mid = sy + innerHeight * 0.45;
    let cur = '';
    for (const a of links) {
      const t = document.getElementById(a.dataset.nav);
      if (!t) continue;
      const m = marks.find((mm) => mm.s === t);
      if (m && mid >= m.top && mid < m.bottom) cur = a.dataset.nav;
    }
    if (cur !== onLink) {
      onLink = cur;
      links.forEach((a) => a.classList.toggle('is-on', a.dataset.nav === cur));
    }
  }

  if (lenis) lenis.on('scroll', (l) => update(l.scroll, l.direction));
  else addEventListener('scroll', () => { const d = Math.sign(scrollY - lastY); lastY = scrollY; update(scrollY, d); }, { passive: true });
  ScrollTrigger.addEventListener('refresh', () => { measure(); update(); });
  measure();
  update();

  // âncoras pela rolagem suave
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href').slice(1);
    let y;
    if (jumps[id] != null) y = typeof jumps[id] === 'function' ? jumps[id]() : jumps[id];
    else if (id === 'top' || id === '') y = 0;
    else {
      const t = document.getElementById(id);
      if (!t) return;
      y = t.getBoundingClientRect().top + scrollY;
    }
    e.preventDefault();
    scrollToY(lenis, y, { duration: Math.min(2.6, 1 + Math.abs(y - scrollY) / innerHeight / 6) });
  });
}
