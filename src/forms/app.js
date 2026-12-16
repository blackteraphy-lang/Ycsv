// Formulários do sócio: monta a página a partir de schemas.js, valida, comprime as fotos
// e manda tudo para /api/assinatura (que gera o PDF e cria o documento no Autentique).
import '@fontsource/instrument-serif/400.css';
import '@fontsource-variable/figtree/index.css';
import '../styles/tokens.css';
import '../styles/chrome.css';
import './forms.css';
import { chrome } from '../chrome.js';
import { FORMS, validar, visivel, soDigitos } from './schemas.js';

chrome();
const main = document.querySelector('[data-form]');
const form = main && FORMS[main.dataset.form];

// Limite do corpo de uma função da Vercel (4,5 MB) com folga.
const LIMITE = 4.3 * 1024 * 1024;
const MAX_PDF = 3 * 1024 * 1024;
const POR_CAMPO = 4;

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const mb = (n) => n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} MB`;
const hoje = () => new Date().toISOString().slice(0, 10);

// ---------------------------------------------------------------- HTML dos campos
const condicionais = []; // { el, when }

function campoHtml(f, nome = f.name) {
  const req = f.required ? '<b aria-hidden="true">*</b>' : '';
  const base = `class="fx-f fx-f--${f.type}" style="--w:${f.w || 12}" data-name="${esc(nome)}" data-type="${f.type}"`;
  const val = f.value ? ` value="${esc(f.value)}"` : '';
  const attrs = `name="${esc(nome)}" ${f.required ? 'required' : ''} ${f.autocomplete ? `autocomplete="${f.autocomplete}"` : ''} ${f.inputmode ? `inputmode="${f.inputmode}"` : ''}`;
  const id = `f-${nome.replace(/\W/g, '-')}`;
  const erro = '<small class="fx-f__e" aria-live="polite"></small>';
  if (f.type === 'radio' || f.type === 'checks') {
    const tipo = f.type === 'radio' ? 'radio' : 'checkbox';
    const ops = f.options
      .map((o) => `<label class="fx-pill"><input type="${tipo}" name="${esc(nome)}" value="${esc(o.v)}"${f.value === o.v ? ' checked' : ''} /><span>${esc(o.t)}</span></label>`)
      .join('');
    return `<fieldset ${base}><legend class="fx-f__l">${esc(f.label)}${req}</legend><div class="fx-pills">${ops}</div>${erro}</fieldset>`;
  }
  let ctrl;
  if (f.type === 'select' || f.type === 'uf') {
    ctrl = `<select id="${id}" ${attrs}><option value="">${f.type === 'uf' ? '—' : 'Escolha'}</option>${f.options.map((o) => `<option value="${esc(o.v)}">${esc(o.t)}</option>`).join('')}</select>`;
  } else if (f.type === 'textarea') {
    ctrl = `<textarea id="${id}" ${attrs} rows="3" maxlength="2000"></textarea>`;
  } else {
    const tipos = { email: 'email', tel: 'tel', date: 'date', number: 'text', cpf: 'text', cep: 'text', text: 'text' };
    const extra = {
      cpf: ' inputmode="numeric" maxlength="14" placeholder="000.000.000-00"',
      cep: ' inputmode="numeric" maxlength="9" placeholder="00000-000" autocomplete="postal-code"',
      tel: ' inputmode="tel" maxlength="15" placeholder="(13) 90000-0000"',
      date: ` max="${hoje()}" min="1900-01-01"`,
      email: ' inputmode="email" autocapitalize="off" spellcheck="false"',
    }[f.type] || '';
    ctrl = `<input id="${id}" type="${tipos[f.type] || 'text'}" ${attrs}${extra}${val} maxlength="200" />`;
  }
  return `<div ${base}><label class="fx-f__l" for="${id}">${esc(f.label)}${req}</label>${ctrl}${erro}</div>`;
}

function anexoHtml(a) {
  return `<div class="fx-up" data-anexo="${esc(a.name)}">
    <div class="fx-up__head"><strong>${esc(a.label)}${a.required ? '<b aria-hidden="true">*</b>' : ''}</strong>${a.hint ? `<small>${esc(a.hint)}</small>` : ''}</div>
    <ul class="fx-up__list"></ul>
    <label class="fx-up__add"><input type="file" accept="image/*,application/pdf" multiple /><span>Escolher arquivo ou tirar foto</span></label>
    <small class="fx-f__e" aria-live="polite"></small>
  </div>`;
}

function itemHtml(rep, n) {
  return `<div class="fx-item" data-item>
    <div class="fx-item__head"><h3>${esc(rep.item)} <span data-idx>${n}</span></h3><button type="button" class="fx-link" data-remover>Remover</button></div>
    <div class="fx-grid">${rep.campos.map((f) => campoHtml(f)).join('')}</div>
    <div class="fx-ups">${(rep.anexos || []).map(anexoHtml).join('')}</div>
  </div>`;
}

function montar() {
  const secoes = form.secoes
    .map((sec, i) => {
      const rep = sec.repetir;
      return `<section class="fx-sec" id="sec-${sec.id}" data-sec="${sec.id}">
        <header class="fx-sec__head"><span class="fx-sec__n">${String(i + 1).padStart(2, '0')}</span><h2>${esc(sec.titulo)}</h2></header>
        ${sec.nota ? `<p class="fx-note">${esc(sec.nota)}</p>` : ''}
        ${sec.campos ? `<div class="fx-grid">${sec.campos.map((f) => campoHtml(f)).join('')}</div>` : ''}
        ${rep ? `<div class="fx-items" data-repetir="${rep.nome}"></div><button type="button" class="fx-btn fx-btn--line" data-adicionar="${rep.nome}">+ Adicionar ${rep.item.toLowerCase()}</button><p class="fx-note fx-note--s" data-vazio="${rep.nome}">Sem ${rep.item.toLowerCase()}s? Deixe em branco.</p>` : ''}
        ${sec.anexos ? `<div class="fx-ups">${sec.anexos.map(anexoHtml).join('')}</div>` : ''}
        ${sec.aviso ? `<div class="fx-aviso"><strong>${esc(sec.aviso.titulo)}:</strong><ul>${sec.aviso.itens.map((t) => `<li>${esc(t)}</li>`).join('')}</ul><p>${esc(sec.aviso.fim)}</p></div>` : ''}
      </section>`;
    })
    .join('');
  const decl = form.declaracoes
    .map((d) => `<label class="fx-check" data-name="dec_${d.name}" data-type="dec"><input type="checkbox" name="dec_${d.name}" /><span>${esc(d.texto)}</span><small class="fx-f__e"></small></label>`)
    .join('');

  main.innerHTML = `
    <div class="fx-intro">
      <p class="fx-label">Área do sócio</p>
      <h1 class="fx-h1">${esc(form.titulo)}</h1>
      <p class="fx-lead">${esc(form.intro)}</p>
      <p class="fx-meta"><span><b>*</b> obrigatório</span><span data-rascunho hidden>Rascunho salvo neste aparelho · <button type="button" class="fx-link" data-apagar>apagar</button></span></p>
    </div>
    <form class="fx-form" novalidate>
      <div class="fx-resumo" role="alert" hidden></div>
      ${secoes}
      <section class="fx-sec fx-sec--fim">
        <header class="fx-sec__head"><span class="fx-sec__n">${String(form.secoes.length + 1).padStart(2, '0')}</span><h2>Declarações e envio</h2></header>
        <div class="fx-decl">${decl}</div>
        <p class="fx-total" data-total></p>
        <input class="fx-hp" type="text" name="site" tabindex="-1" autocomplete="off" aria-hidden="true" />
        <div class="fx-acoes">
          <button type="button" class="fx-btn fx-btn--line" data-previa>Ver o PDF antes</button>
          <button type="submit" class="fx-btn fx-btn--sol" data-enviar>Enviar para assinatura</button>
        </div>
        <p class="fx-note fx-note--s">Ao enviar, o Autentique manda um e-mail para você assinar. A secretaria confere os documentos e dá o visto no mesmo documento.</p>
      </section>
    </form>`;

  // condicionais (seções, campos e declarações com `when`)
  for (const sec of form.secoes) {
    const el = main.querySelector(`[data-sec="${sec.id}"]`);
    if (sec.when) condicionais.push({ el, when: sec.when });
    for (const f of sec.campos || []) if (f.when) condicionais.push({ el: el.querySelector(`[data-name="${f.name}"]`), when: f.when });
  }
  for (const d of form.declaracoes) if (d.when) condicionais.push({ el: main.querySelector(`[data-name="dec_${d.name}"]`), when: d.when });
}

// ---------------------------------------------------------------- leitura e preenchimento
const lerCampo = (wrap) => {
  const t = wrap.dataset.type;
  if (t === 'radio') return wrap.querySelector('input:checked')?.value || '';
  if (t === 'checks') return [...wrap.querySelectorAll('input:checked')].map((i) => i.value);
  if (t === 'dec') return wrap.querySelector('input').checked;
  return wrap.querySelector('input,select,textarea').value.trim();
};
const porNome = (raiz) => [...raiz.querySelectorAll('[data-name]')].filter((w) => !w.closest('[data-item]') || raiz.matches('[data-item]'));

function coletar() {
  const d = {};
  for (const w of porNome(main)) d[w.dataset.name] = lerCampo(w);
  for (const box of main.querySelectorAll('[data-repetir]'))
    d[box.dataset.repetir] = [...box.querySelectorAll('[data-item]')].map((it) => {
      const o = {};
      for (const w of it.querySelectorAll('[data-name]')) o[w.dataset.name] = lerCampo(w);
      return o;
    });
  return d;
}

function escreverCampo(wrap, v) {
  const t = wrap.dataset.type;
  if (t === 'radio' || t === 'checks') {
    const lista = Array.isArray(v) ? v : [v];
    wrap.querySelectorAll('input').forEach((i) => (i.checked = lista.includes(i.value)));
  } else if (t === 'dec') wrap.querySelector('input').checked = !!v;
  else if (v != null) wrap.querySelector('input,select,textarea').value = v;
}

function preencher(d) {
  for (const box of main.querySelectorAll('[data-repetir]')) for (const item of d[box.dataset.repetir] || []) adicionarItem(box.dataset.repetir, item);
  for (const w of porNome(main)) if (w.dataset.name in d && w.dataset.type !== 'dec') escreverCampo(w, d[w.dataset.name]);
}

// Arquivos de cada anexo, na ordem da página, com a chave que o servidor espera.
function anexosAtuais() {
  const out = {};
  for (const up of main.querySelectorAll('[data-anexo]')) {
    const item = up.closest('[data-item]');
    let key = up.dataset.anexo;
    if (item) {
      const box = item.closest('[data-repetir]');
      key = `${box.dataset.repetir}.${[...box.children].indexOf(item)}.${key}`;
    }
    up.dataset.key = `arq:${key}`;
    if (up._arqs?.length && !up.closest('[hidden]')) out[key] = up._arqs;
  }
  return out;
}

// ---------------------------------------------------------------- dependentes (repetidor)
function adicionarItem(nome, dados) {
  const sec = form.secoes.find((s) => s.repetir?.nome === nome);
  const box = main.querySelector(`[data-repetir="${nome}"]`);
  if (box.children.length >= sec.repetir.max) return null;
  box.insertAdjacentHTML('beforeend', itemHtml(sec.repetir, box.children.length + 1));
  const item = box.lastElementChild;
  if (dados) for (const w of item.querySelectorAll('[data-name]')) escreverCampo(w, dados[w.dataset.name]);
  ligarAnexos(item);
  atualizarRepetidor(nome);
  return item;
}
function atualizarRepetidor(nome) {
  const sec = form.secoes.find((s) => s.repetir?.nome === nome);
  const box = main.querySelector(`[data-repetir="${nome}"]`);
  [...box.children].forEach((it, i) => (it.querySelector('[data-idx]').textContent = i + 1));
  main.querySelector(`[data-adicionar="${nome}"]`).hidden = box.children.length >= sec.repetir.max;
  main.querySelector(`[data-vazio="${nome}"]`).hidden = box.children.length > 0;
}

// ---------------------------------------------------------------- anexos: compressão e lista
async function comprimir(file, foto) {
  const lado = foto ? 900 : 1600;
  let bmp;
  try {
    bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    // Safari antigo: <img>
    bmp = await new Promise((ok, falha) => {
      const img = new Image();
      img.onload = () => ok(img);
      img.onerror = falha;
      img.src = URL.createObjectURL(file);
    });
  }
  const w0 = bmp.width || bmp.naturalWidth, h0 = bmp.height || bmp.naturalHeight;
  const s = Math.min(1, lado / Math.max(w0, h0));
  const c = document.createElement('canvas');
  c.width = Math.round(w0 * s);
  c.height = Math.round(h0 * s);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', foto ? 0.8 : 0.72));
  return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
}

function desenharLista(up) {
  const ul = up.querySelector('.fx-up__list');
  ul.innerHTML = (up._arqs || [])
    .map(
      (f, i) => `<li class="fx-file">${f.type === 'application/pdf' ? '<span class="fx-file__pdf">PDF</span>' : `<img src="${f._url}" alt="" />`}
        <span class="fx-file__n">${esc(f.name)}<small>${mb(f.size)}</small></span>
        <button type="button" class="fx-link" data-tirar="${i}" aria-label="Remover ${esc(f.name)}">Remover</button></li>`,
    )
    .join('');
  up.querySelector('.fx-up__add span').textContent = up._arqs?.length ? 'Adicionar outro arquivo' : 'Escolher arquivo ou tirar foto';
  up.querySelector('.fx-up__add').hidden = (up._arqs?.length || 0) >= POR_CAMPO;
  up.classList.toggle('is-ok', !!up._arqs?.length);
  total();
}

function ligarAnexos(raiz) {
  for (const up of raiz.querySelectorAll('[data-anexo]')) {
    up._arqs = [];
    const input = up.querySelector('input[type=file]');
    input.addEventListener('change', async () => {
      const e = up.querySelector('.fx-f__e');
      e.textContent = '';
      up.classList.add('is-busy');
      for (const f of [...input.files].slice(0, POR_CAMPO - up._arqs.length)) {
        try {
          let out;
          if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) {
            if (f.size > MAX_PDF) throw new Error(`“${f.name}” tem ${mb(f.size)}. PDFs até 3 MB; se for maior, mande fotos das páginas.`);
            out = new File([f], f.name, { type: 'application/pdf' });
          } else {
            out = await comprimir(f, /foto/.test(up.dataset.anexo));
            out._url = URL.createObjectURL(out);
          }
          up._arqs.push(out);
        } catch (err) {
          e.textContent = err.message?.startsWith('“') ? err.message : `Não conseguimos abrir “${f.name}”. Envie em JPG, PNG ou PDF.`;
        }
      }
      input.value = '';
      up.classList.remove('is-busy');
      up.classList.remove('is-erro');
      desenharLista(up);
    });
    up.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-tirar]');
      if (!b) return;
      const [f] = up._arqs.splice(Number(b.dataset.tirar), 1);
      if (f?._url) URL.revokeObjectURL(f._url);
      desenharLista(up);
    });
  }
}

function total() {
  const soma = Object.values(anexosAtuais()).flat().reduce((s, f) => s + f.size, 0);
  const el = main.querySelector('[data-total]');
  el.textContent = soma ? `Anexos: ${mb(soma)} de ${mb(LIMITE)}.` : '';
  el.classList.toggle('is-erro', soma > LIMITE);
  return soma;
}

// ---------------------------------------------------------------- máscaras e CEP
const mascaras = {
  cpf: (d) => d.slice(0, 11).replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2'),
  cep: (d) => d.slice(0, 8).replace(/(\d{5})(\d)/, '$1-$2'),
  tel: (d) => {
    d = d.slice(0, 11);
    if (d.length <= 2) return d.length ? `(${d}` : '';
    if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
    if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
    return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  },
};

async function buscarCep(input) {
  const cep = soDigitos(input.value);
  if (cep.length !== 8) return;
  const raiz = input.closest('[data-item]') || main;
  const prefixo = input.name.replace(/cep$/, '');
  try {
    const r = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
    const j = await r.json();
    if (j.erro) return;
    const poe = (n, v) => {
      const el = raiz.querySelector(`[name="${prefixo}${n}"]`);
      if (el && !el.value && v) {
        el.value = v;
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }
    };
    poe('endereco', j.logradouro ? `${j.logradouro}, ` : '');
    poe('bairro', j.bairro);
    poe('cidade', j.localidade);
    poe('uf', j.uf);
  } catch {
    /* sem CEP automático: a pessoa digita */
  }
}

// ---------------------------------------------------------------- erros
function limparErros() {
  main.querySelectorAll('.is-erro').forEach((el) => el.classList.remove('is-erro'));
  main.querySelectorAll('.fx-f__e').forEach((el) => (el.textContent = ''));
  const r = main.querySelector('.fx-resumo');
  r.hidden = true;
}
function alvoDoErro(campo) {
  if (campo.startsWith('arq:')) return main.querySelector(`[data-key="${CSS.escape(campo)}"]`);
  const m = campo.match(/^(\w+)\.(\d+)\.(\w+)$/);
  if (m) return main.querySelector(`[data-repetir="${m[1]}"]`)?.children[Number(m[2])]?.querySelector(`[data-name="${m[3]}"]`);
  return main.querySelector(`[data-name="${CSS.escape(campo)}"]`);
}
function mostrarErros(erros) {
  limparErros();
  let primeiro = null;
  const soltos = [];
  for (const e of erros) {
    const el = alvoDoErro(e.campo);
    if (el && !el.closest('[hidden]')) {
      el.classList.add('is-erro');
      const s = el.querySelector('.fx-f__e');
      if (s && !s.textContent) s.textContent = e.msg;
      primeiro ||= el;
    } else soltos.push(e.msg);
  }
  const r = main.querySelector('.fx-resumo');
  const n = erros.length;
  r.innerHTML = `<strong>${n === 1 ? 'Falta 1 item' : `Faltam ${n} itens`} para enviar.</strong>${soltos.length ? `<ul>${soltos.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>` : ' Eles estão marcados em vermelho.'}`;
  r.hidden = false;
  (primeiro || r).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
  primeiro?.querySelector('input,select,textarea')?.focus({ preventScroll: true });
}

// ---------------------------------------------------------------- rascunho
const CHAVE = form && `ycsv-form-${form.id}`;
let tSalvar;
function salvar() {
  clearTimeout(tSalvar);
  tSalvar = setTimeout(() => {
    const d = coletar();
    for (const k of Object.keys(d)) if (k.startsWith('dec_')) delete d[k];
    try {
      localStorage.setItem(CHAVE, JSON.stringify(d));
      main.querySelector('[data-rascunho]').hidden = false;
    } catch {
      /* modo privado */
    }
  }, 400);
}

// ---------------------------------------------------------------- envio
function atualizarCondicionais() {
  const d = coletar();
  for (const { el, when } of condicionais) if (el) el.hidden = !when(d);
}

async function enviar(previa) {
  const d = coletar();
  const arqs = anexosAtuais();
  const erros = validar(form, d, arqs);
  if (total() > LIMITE) erros.push({ campo: 'total', msg: `Os anexos passaram de ${mb(LIMITE)}. Troque PDFs grandes por fotos das páginas.` });
  if (erros.length) return mostrarErros(erros);
  limparErros();

  const fd = new FormData();
  fd.append('formulario', form.id);
  fd.append('dados', JSON.stringify(d));
  fd.append('site', main.querySelector('[name=site]').value);
  for (const [k, lista] of Object.entries(arqs)) for (const f of lista) fd.append(`arq:${k}`, f, f.name);

  const botao = main.querySelector(previa ? '[data-previa]' : '[data-enviar]');
  const janela = previa ? window.open('', '_blank') : null;
  main.querySelectorAll('.fx-acoes button').forEach((b) => (b.disabled = true));
  const rotulo = botao.textContent;
  botao.textContent = previa ? 'Gerando o PDF…' : 'Enviando…';
  botao.classList.add('is-busy');
  try {
    const r = await fetch(`/api/assinatura${previa ? '?previa=1' : ''}`, { method: 'POST', body: fd });
    if (!r.ok) {
      let msg = 'Não foi possível enviar agora. Tente de novo em instantes.';
      try {
        const j = await r.json();
        if (j.erros) return mostrarErros(j.erros);
        msg = j.erro || msg;
      } catch {
        if (r.status === 413) msg = 'Os anexos ficaram grandes demais. Troque PDFs grandes por fotos das páginas.';
      }
      throw new Error(msg);
    }
    if (previa) {
      const url = URL.createObjectURL(await r.blob());
      if (janela) janela.location.href = url;
      else location.href = url;
      return;
    }
    const j = await r.json();
    try {
      localStorage.removeItem(CHAVE);
    } catch {}
    sucesso(j, d);
  } catch (e) {
    janela?.close();
    const r = main.querySelector('.fx-resumo');
    r.innerHTML = `<strong>${esc(e.message)}</strong>`;
    r.hidden = false;
    r.scrollIntoView({ block: 'center' });
  } finally {
    main.querySelectorAll('.fx-acoes button').forEach((b) => (b.disabled = false));
    botao.textContent = rotulo;
    botao.classList.remove('is-busy');
  }
}

function sucesso(j, d) {
  main.innerHTML = `<div class="fx-ok">
    <p class="fx-label">Enviado · protocolo ${esc(j.protocolo)}</p>
    <h1 class="fx-h1">Agora é só assinar.</h1>
    <p class="fx-lead">Mandamos o formulário para <strong>${esc(d.email)}</strong>. Abra o e-mail do Autentique (confira o spam), revise e assine. A secretaria recebe o mesmo documento para dar o visto${form.id === 'embarcacao' && d.marinheiro === 'sim' ? ', e o marinheiro recebe o pedido de assinatura dele' : ''}.</p>
    <div class="fx-acoes">${j.link ? `<a class="fx-btn fx-btn--sol" href="${esc(j.link)}" target="_blank" rel="noopener">Assinar agora</a>` : ''}<a class="fx-btn fx-btn--line" href="/formularios/">Voltar aos formulários</a></div>
  </div>`;
  window.scrollTo(0, 0);
}

// ---------------------------------------------------------------- início
if (form) {
  montar();
  ligarAnexos(main);
  let rascunho = null;
  try {
    rascunho = JSON.parse(localStorage.getItem(CHAVE) || 'null');
  } catch {}
  if (rascunho) {
    preencher(rascunho);
    main.querySelector('[data-rascunho]').hidden = false;
  }
  for (const box of main.querySelectorAll('[data-repetir]')) atualizarRepetidor(box.dataset.repetir);
  atualizarCondicionais();

  const el = main.querySelector('form');
  el.addEventListener('input', (ev) => {
    const t = ev.target;
    const tipo = t.closest('[data-type]')?.dataset.type;
    if (mascaras[tipo] && ev.inputType !== 'deleteContentBackward') t.value = mascaras[tipo](soDigitos(t.value));
    if (tipo === 'cep') buscarCep(t);
    const w = t.closest('.is-erro');
    if (w) {
      w.classList.remove('is-erro');
      const s = w.querySelector('.fx-f__e');
      if (s) s.textContent = '';
    }
    atualizarCondicionais();
    if (t.type !== 'file') salvar();
  });
  el.addEventListener('change', (ev) => {
    if (ev.target.type === 'radio' || ev.target.type === 'checkbox' || ev.target.tagName === 'SELECT') {
      atualizarCondicionais();
      salvar();
    }
  });
  el.addEventListener('click', (ev) => {
    const add = ev.target.closest('[data-adicionar]');
    if (add) {
      const item = adicionarItem(add.dataset.adicionar);
      item?.querySelector('input')?.focus();
      salvar();
    }
    const rem = ev.target.closest('[data-remover]');
    if (rem) {
      const item = rem.closest('[data-item]');
      const nome = item.closest('[data-repetir]').dataset.repetir;
      item.remove();
      atualizarRepetidor(nome);
      total();
      salvar();
    }
    if (ev.target.closest('[data-previa]')) enviar(true);
  });
  el.addEventListener('submit', (ev) => {
    ev.preventDefault();
    enviar(false);
  });
  main.querySelector('[data-apagar]').addEventListener('click', () => {
    if (!confirm('Apagar o rascunho e limpar o formulário?')) return;
    try {
      localStorage.removeItem(CHAVE);
    } catch {}
    location.reload();
  });
}
