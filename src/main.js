// Página inicial: estilos, menu do celular, cabeçalho com sombra e entrada suave das seções.
import '@fontsource/instrument-serif/400.css';
import '@fontsource-variable/figtree/index.css';
import './styles/tokens.css';
import './styles/chrome.css';
import './styles/site.css';
import { chrome } from './chrome.js';

chrome();

document.documentElement.classList.add('js');
const itens = document.querySelectorAll('[data-in]');
if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) {
  itens.forEach((el) => el.classList.add('is-in'));
} else {
  const io = new IntersectionObserver(
    (entradas) => {
      for (const e of entradas) {
        if (!e.isIntersecting) continue;
        // pequeno atraso em cascata entre irmãos que entram juntos
        const irmaos = [...e.target.parentElement.children].filter((c) => c.hasAttribute('data-in'));
        e.target.style.transitionDelay = `${Math.min(irmaos.indexOf(e.target), 5) * 70}ms`;
        e.target.classList.add('is-in');
        io.unobserve(e.target);
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.12 },
  );
  itens.forEach((el) => io.observe(el));
}
