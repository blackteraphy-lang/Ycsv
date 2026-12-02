// Uma suavização só: Lenis lerp 0.1, ligado ao ticker do GSAP e ao ScrollTrigger.
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

export function smooth({ reduced }) {
  if (reduced) return null;
  const lenis = new Lenis({ lerp: 0.1, smoothWheel: true, syncTouch: false });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  ScrollTrigger.addEventListener('refresh', () => lenis.resize());
  return lenis;
}

// rolar até um alvo (px ou elemento), com ou sem Lenis
export function scrollToY(lenis, y, { immediate = false, duration = 1.6 } = {}) {
  if (lenis) lenis.scrollTo(y, { immediate, duration, easing: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2) });
  else window.scrollTo({ top: y, behavior: immediate ? 'auto' : 'smooth' });
}
