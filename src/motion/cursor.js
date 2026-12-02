// Cursor próprio só com ponteiro fino: ponto que segue o mouse e anel com inércia (mix-blend difference).
// Cresce em link, botão, aba, parada e dia do calendário; some sobre campo de texto.
import { gsap } from 'gsap';

const BIG = 'a, button, [role="tab"], .stop, .cal__days button, select, label.field--route';
const OFF = 'input, textarea';

export function cursor({ reduced }) {
  if (!matchMedia('(pointer: fine)').matches) return;
  const el = document.querySelector('.cursor');
  if (!el) return;
  document.documentElement.classList.add('has-cursor');
  const dot = el.querySelector('.cursor__dot');
  const ring = el.querySelector('.cursor__ring');
  const p = { x: -100, y: -100 };
  const r = { x: -100, y: -100 };
  let seen = false;
  addEventListener('pointermove', (e) => {
    p.x = e.clientX; p.y = e.clientY;
    if (!seen) { seen = true; r.x = p.x; r.y = p.y; }
    const t = e.target;
    el.classList.toggle('is-off', !!t.closest?.(OFF));
    el.classList.toggle('is-big', !!t.closest?.(BIG));
  }, { passive: true });
  document.addEventListener('pointerleave', () => el.classList.add('is-off'));
  document.addEventListener('pointerenter', () => el.classList.remove('is-off'));
  const k = reduced ? 1 : 0.16;
  gsap.ticker.add(() => {
    r.x += (p.x - r.x) * k;
    r.y += (p.y - r.y) * k;
    dot.style.transform = `translate3d(${p.x}px, ${p.y}px, 0)`;
    ring.style.transform = `translate3d(${r.x.toFixed(1)}px, ${r.y.toFixed(1)}px, 0)`;
  });
}
