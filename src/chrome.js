// Cabeçalho comum (site e formulários): menu do celular, sombra ao rolar, ano do rodapé.
export function chrome() {
  const hd = document.querySelector('[data-hd]');
  const burger = document.querySelector('[data-burger]');
  if (hd && burger) {
    const fechar = () => {
      hd.classList.remove('is-open');
      burger.setAttribute('aria-expanded', 'false');
      burger.setAttribute('aria-label', 'Abrir menu');
    };
    burger.addEventListener('click', () => {
      const abrir = !hd.classList.contains('is-open');
      hd.classList.toggle('is-open', abrir);
      burger.setAttribute('aria-expanded', String(abrir));
      burger.setAttribute('aria-label', abrir ? 'Fechar menu' : 'Abrir menu');
    });
    hd.querySelectorAll('.menu a').forEach((a) => a.addEventListener('click', fechar));
    document.addEventListener('keydown', (e) => e.key === 'Escape' && fechar());
    matchMedia('(min-width: 1080px)').addEventListener('change', fechar);
  }
  if (hd) {
    const marca = () => hd.classList.toggle('is-scrolled', scrollY > 8);
    marca();
    addEventListener('scroll', marca, { passive: true });
  }
  document.querySelectorAll('[data-ano]').forEach((el) => (el.textContent = new Date().getFullYear()));
}
