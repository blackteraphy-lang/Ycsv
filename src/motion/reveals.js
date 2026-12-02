// Títulos de seção que entram uma vez, reserva e rodapé (a palavra grande subindo da linha d'água).
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { revealOnce } from './type.js';

export function reveals({ reduced }) {
  const once = (sel, start) => document.querySelectorAll(sel).forEach((el) => revealOnce(el, { reduced, start, ScrollTrigger }));
  once('.boat__head', 'top 72%');
  once('.routes__side .routes__title', 'top 80%');
  once('.price__title', 'top 70%');
  once('.price__side', 'top 75%');
  once('.book__copy', 'top 75%');

  // rodapé
  const foot = document.querySelector('.foot');
  const time = foot.querySelector('.foot__time');
  const night = foot.querySelector('.foot__night');
  const word = foot.querySelector('.foot__word');
  word.innerHTML = [...word.textContent].map((c) => `<span>${c === ' ' ? '&nbsp;' : c}</span>`).join('');
  const letters = [...word.children];
  if (reduced) return;

  gsap.set(time, { autoAlpha: 0, y: 30 });
  gsap.set(night, { '--m': 100 });
  night.style.webkitMaskImage = night.style.maskImage = 'linear-gradient(90deg, #000 calc((100 - var(--m)) * 1.2% - 20%), transparent calc((100 - var(--m)) * 1.2%))';
  ScrollTrigger.create({
    trigger: foot,
    start: 'top 60%',
    once: true,
    onEnter: () => {
      gsap.to(time, { autoAlpha: 1, y: 0, duration: 1.1, ease: 'proa.out' });
      gsap.to(night, { '--m': 0, duration: 1.1, ease: 'proa.write', delay: 0.35 });
    },
  });
  // letras sobem de trás da linha d'água com o scroll, uma depois da outra
  const n = letters.length;
  gsap.set(letters, { yPercent: 102 });
  ScrollTrigger.create({
    trigger: word,
    start: 'top bottom',
    end: 'bottom bottom',
    endTrigger: foot,
    onUpdate: (self) => {
      letters.forEach((l, i) => {
        const a = (i / n) * 0.45;
        const t = Math.min(1, Math.max(0, (self.progress - a) / 0.55));
        const e = 1 - Math.pow(1 - t, 3);
        l.style.transform = `translate3d(0, ${((1 - e) * 102).toFixed(2)}%, 0)`;
      });
    },
  });
}
