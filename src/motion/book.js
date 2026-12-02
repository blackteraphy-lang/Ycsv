// Reserva: fundo assentando com o scroll, painel que abre como cortina (1,2 s, proa.inOut) a 82% da tela e
// calendário de bordo do mês seguinte com os dias acendendo em diagonal. Sem back-end: o envio só confirma na tela.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

// dias sem visita no mês do calendário (a secretaria informa; vazio = todos livres)
export const TAKEN = [];
// WhatsApp da secretaria (ycsv.com.br/contato)
export const WHATSAPP = '5513974066058';
const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

export function book({ section, reduced }) {
  const bg = section.querySelector('.book__bg img');
  const panel = section.querySelector('.panel');
  const form = panel;
  const monthEl = section.querySelector('.cal__month');
  const daysEl = section.querySelector('.cal__days');
  const dateIn = form.querySelector('[name="data"]');
  const out = form.querySelector('output[name="pessoas"]');
  const msg = form.querySelector('.panel__msg');

  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const y = first.getFullYear(), m = first.getMonth();
  const total = new Date(y, m + 1, 0).getDate();
  const lead = first.getDay();
  monthEl.textContent = `${MONTHS[m]} ${y}`;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  let chosen = null;
  const cells = [];
  for (let i = 0; i < lead; i++) daysEl.appendChild(document.createElement('li'));
  for (let d = 1; d <= total; d++) {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = d;
    const past = new Date(y, m, d) < today;
    const taken = TAKEN.includes(d);
    if (past) b.disabled = true;
    if (taken) { b.disabled = true; b.classList.add('is-taken'); b.setAttribute('aria-label', `${d}, sem visitas`); }
    b.addEventListener('click', () => pick(d, b));
    li.appendChild(b);
    daysEl.appendChild(li);
    const idx = lead + d - 1;
    cells.push({ d, b, row: Math.floor(idx / 7), col: idx % 7 });
  }
  function pick(d, b) {
    cells.forEach((c) => c.b.classList.toggle('is-on', c.b === b));
    chosen = d;
    dateIn.value = `${d} de ${MONTHS[m].toLowerCase()}`;
    msg.textContent = '';
    msg.classList.remove('is-err');
  }
  const firstFree = cells.find((c) => !c.b.disabled && c.d >= 4) || cells.find((c) => !c.b.disabled);
  if (firstFree) pick(firstFree.d, firstFree.b);

  form.querySelectorAll('[data-step]').forEach((b) =>
    b.addEventListener('click', () => {
      out.value = Math.min(8, Math.max(1, +out.value + +b.dataset.step));
    }),
  );
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const nome = form.nome.value.trim();
    const zap = form.whatsapp.value.replace(/\D/g, '');
    if (!chosen || !nome || zap.length < 10) {
      msg.classList.add('is-err');
      msg.textContent = !chosen ? 'Escolha um dia no calendário.' : !nome ? 'Falta o seu nome.' : 'Confira o WhatsApp, com DDD.';
      return;
    }
    msg.classList.remove('is-err');
    const pessoas = `${out.value} ${+out.value === 1 ? 'pessoa' : 'pessoas'}`;
    msg.textContent = `Pronto, ${nome.split(' ')[0]}: visita em ${dateIn.value}, ${pessoas}. Abrimos o WhatsApp da secretaria com o pedido.`;
    gsap.fromTo(msg, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.7, ease: 'proa.out' });
    const texto = `Olá! Quero agendar uma visita ao Yacht Club São Vicente.\nData: ${dateIn.value}\nPessoas: ${out.value}\nInteresse: ${form.interesse.value}\nNome: ${nome}\nWhatsApp: ${form.whatsapp.value.trim()}`;
    window.open(`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(texto)}`, '_blank', 'noopener');
  });

  if (reduced) {
    gsap.set(panel, { clipPath: 'inset(0% 0 0 0)' });
    return;
  }
  gsap.fromTo(bg, { scale: 1.14 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: section, start: 'top bottom', end: 'top top', scrub: true } });
  const buttons = cells.map((c) => c.b);
  gsap.set(buttons, { autoAlpha: 0 });
  ScrollTrigger.create({
    trigger: panel,
    start: 'top 82%',
    once: true,
    onEnter: () => {
      gsap.fromTo(panel, { clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0% 0 0 0)', duration: 1.2, ease: 'proa.inOut' });
      cells.forEach((c) => gsap.to(c.b, { autoAlpha: 1, duration: 0.5, ease: 'proa.out', delay: 0.55 + (c.row + c.col) * 0.045, clearProps: 'opacity,visibility' }));
    },
  });
}
