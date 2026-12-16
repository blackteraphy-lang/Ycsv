// Portal do Associado: login por CPF, primeiro acesso com código e painel do sócio.
import '@fontsource-variable/figtree';
import '@fontsource/instrument-serif';
import '../styles/tokens.css';
import '../styles/chrome.css';
import './portal.css';
import { cliente, acesso, esc, digitos, fmtCpf, fmtTel, fmtData, fmtDataHora, fmtReal, cpfValido, mascaraCpf, olhos, ocupado, SITUACAO } from './sb.js';

const sb = cliente('ycsv-portal');
const $ = (s, r = document) => r.querySelector(s);
const P = (k) => $(`[data-p="${k}"]`);
const sair = $('[data-sair]');

function tela(nome) {
  document.querySelectorAll('[data-tela]').forEach((t) => (t.hidden = t.dataset.tela !== nome));
  sair.hidden = nome !== 'painel';
  scrollTo(0, 0);
}

function erro(form, msg) {
  const p = $('[data-erro]', form);
  p.textContent = msg || '';
  p.hidden = !msg;
}

async function abrirSessao(s) {
  const { error } = await sb.auth.setSession({ access_token: s.access_token, refresh_token: s.refresh_token });
  if (error) throw new Error('Não foi possível abrir a sessão. Tente de novo.');
}

// ---- entrar
const fEntrar = $('[data-form="entrar"]');
const fCodigo = $('[data-form="codigo"]');
mascaraCpf($('#e-cpf'));
mascaraCpf($('#c-cpf'));
olhos();
document.querySelectorAll('[data-ir]').forEach((b) => b.addEventListener('click', () => {
  const ir = b.dataset.ir;
  const cpf = (ir === 'codigo' ? $('#e-cpf') : $('#c-cpf')).value;
  tela(ir);
  const alvo = ir === 'codigo' ? $('#c-cpf') : $('#e-cpf');
  if (cpf && !alvo.value) alvo.value = cpf;
  alvo.focus();
}));

fEntrar.addEventListener('submit', async (e) => {
  e.preventDefault();
  const cpf = digitos(fEntrar.cpf.value);
  if (!cpfValido(cpf)) return erro(fEntrar, 'Confira o CPF: ele tem 11 números.');
  if (!fEntrar.senha.value) return erro(fEntrar, 'Digite a senha.');
  erro(fEntrar);
  await ocupado($('[type=submit]', fEntrar), async () => {
    try {
      const s = await acesso('entrar', { cpf, senha: fEntrar.senha.value });
      await abrirSessao(s);
      fEntrar.reset();
      await painel();
    } catch (x) { erro(fEntrar, x.message); }
  });
});

fCodigo.codigo.addEventListener('input', () => {
  const v = fCodigo.codigo.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  fCodigo.codigo.value = v.length > 4 ? `${v.slice(0, 4)}-${v.slice(4)}` : v;
});

fCodigo.addEventListener('submit', async (e) => {
  e.preventDefault();
  const cpf = digitos(fCodigo.cpf.value);
  const senha = fCodigo.senha.value;
  if (!cpfValido(cpf)) return erro(fCodigo, 'Confira o CPF: ele tem 11 números.');
  if (fCodigo.codigo.value.replace(/[^A-Z0-9]/gi, '').length !== 8) return erro(fCodigo, 'O código tem 8 letras e números, como ABCD-2345.');
  if (senha.length < 8 || !/[A-Za-z]/.test(senha) || !/\d/.test(senha)) return erro(fCodigo, 'A senha precisa de pelo menos 8 caracteres, com letras e números.');
  if (senha !== fCodigo.senha2.value) return erro(fCodigo, 'As duas senhas não são iguais.');
  erro(fCodigo);
  await ocupado($('[type=submit]', fCodigo), async () => {
    try {
      const s = await acesso('definir-senha', { cpf, codigo: fCodigo.codigo.value, senha });
      await abrirSessao(s);
      fCodigo.reset();
      await painel();
    } catch (x) { erro(fCodigo, x.message); }
  });
});

sair.addEventListener('click', async () => {
  await sb.auth.signOut();
  tela('entrar');
});

// ---- painel
async function painel() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return tela('entrar');
  // A mesma pessoa pode ter várias unidades (títulos): todas aparecem no painel.
  const { data: todas, error } = await sb.from('socios').select('*').eq('user_id', session.user.id).order('matricula');
  const unidades = (todas || []).filter((u) => u.situacao !== 'desligado');
  if (error || !unidades.length) {
    await sb.auth.signOut();
    tela('entrar');
    return erro(fEntrar, 'Não encontramos o seu cadastro ativo. Fale com a secretaria.');
  }
  unidades.sort((a, b) => a.matricula.localeCompare(b.matricula, 'pt-BR', { numeric: true }));
  const s = unidades[0];
  const ids = unidades.map((u) => u.id);
  const varias = unidades.length > 1;

  const [fin, lanc, carga, com, deps] = await Promise.all([
    sb.from('financeiro_resumo').select('*').in('socio_id', ids),
    sb.from('financeiro_lancamentos').select('socio_id, descricao, vencimento, valor, situacao, link_2via, linha_digitavel').in('socio_id', ids).eq('situacao', 'aberto').order('vencimento').limit(12),
    sb.from('financeiro_cargas').select('criado_em').order('criado_em', { ascending: false }).limit(1).maybeSingle(),
    sb.from('comunicados').select('titulo, resumo, corpo, tipo, fixado, publicado_em').eq('publicado', true).order('fixado', { ascending: false }).order('publicado_em', { ascending: false }).limit(5),
    sb.from('dependentes').select('nome, parentesco, nascimento').in('socio_id', ids).order('nome'),
  ]);

  const hora = new Date().getHours();
  P('saudacao').textContent = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';
  P('nome').textContent = s.nome;
  const selo = (u) => `<span class="pt-selo" data-s="${esc(u.situacao)}">${SITUACAO[u.situacao] || esc(u.situacao)}</span>`;
  P('resumo').innerHTML = varias
    ? `<p class="pt-nota">Você tem ${unidades.length} títulos no clube.</p>
       <ul class="pt-unidades">${unidades.map((u) => `<li><span class="pt-unidades__n">Matrícula ${esc(u.matricula)}</span><span>${esc(u.categoria || '')}</span>${selo(u)}</li>`).join('')}</ul>`
    : `<dl class="pt-resumo">
         <div><dt>Matrícula</dt><dd>${esc(s.matricula)}</dd></div>
         <div><dt>Categoria</dt><dd>${esc(s.categoria || '')}</dd></div>
         <div><dt>Situação</dt><dd>${selo(s)}</dd></div>
       </dl>`;

  // Soma o resumo financeiro das unidades.
  const r = (fin.data || []).reduce((t, x) => ({
    em_aberto: t.em_aberto + Number(x.em_aberto || 0), total_aberto: t.total_aberto + Number(x.total_aberto || 0),
    vencidos: t.vencidos + Number(x.vencidos || 0), total_vencido: t.total_vencido + Number(x.total_vencido || 0),
    proximo_vencimento: [t.proximo_vencimento, x.proximo_vencimento].filter(Boolean).sort()[0] || null,
    ultimo_pagamento: [t.ultimo_pagamento, x.ultimo_pagamento].filter(Boolean).sort().pop() || null,
  }), { em_aberto: 0, total_aberto: 0, vencidos: 0, total_vencido: 0, proximo_vencimento: null, ultimo_pagamento: null });
  const mat = Object.fromEntries(unidades.map((u) => [u.id, u.matricula]));
  const abertos = (lanc.data || []).map((l) => ({ ...l, descricao: varias && mat[l.socio_id] ? `${l.descricao} · matrícula ${mat[l.socio_id]}` : l.descricao }));

  P('financeiro').innerHTML = financeiro(r, abertos, carga.data?.criado_em);
  P('comunicados').innerHTML = comunicados(com.data || []);
  P('dados').innerHTML = dados(s, deps.data || []);
  tela('painel');
}

function financeiro(r, abertos, atualizado) {
  if (!atualizado) {
    return `<p class="pt-vazio">Os dados financeiros do Condomob ainda não foram carregados no portal. Para boletos e 2ª via, use o aplicativo Condomob ou fale com a secretaria.</p>`;
  }
  const vencido = Number(r?.vencidos || 0) > 0;
  const linhas = abertos.map((l) => `
    <li>
      <span><strong>${esc(l.descricao)}</strong><small>Vence em ${fmtData(l.vencimento)}</small></span>
      <span class="pt-valor">${fmtReal(l.valor)}</span>
      ${l.link_2via ? `<a class="pt-link" href="${esc(l.link_2via)}" target="_blank" rel="noopener">2ª via</a>` : '<span></span>'}
    </li>`).join('');
  return `
    <div class="pt-fin__st ${vencido ? 'is-alerta' : r?.em_aberto ? '' : 'is-ok'}">
      ${vencido
        ? `<strong>${r.vencidos} ${r.vencidos > 1 ? 'boletos vencidos' : 'boleto vencido'}</strong><span>${fmtReal(r.total_vencido)} em atraso</span>`
        : r?.em_aberto
          ? `<strong>Em dia</strong><span>${r.em_aberto} em aberto, a vencer${r.proximo_vencimento ? `: próximo em ${fmtData(r.proximo_vencimento)}` : ''}</span>`
          : `<strong>Nada em aberto</strong><span>${r?.ultimo_pagamento ? `Último pagamento em ${fmtData(r.ultimo_pagamento)}` : 'Sem boletos pendentes'}</span>`}
    </div>
    ${linhas ? `<ul class="pt-boletos">${linhas}</ul>` : ''}
    <p class="pt-nota">Dados do Condomob atualizados em ${fmtDataHora(atualizado)}. Pagamentos recentes podem levar alguns dias para aparecer. Em caso de diferença, vale o Condomob.</p>`;
}

const TIPO = { geral: 'Geral', financeiro: 'Financeiro', evento: 'Evento', funcionamento: 'Funcionamento' };
function comunicados(lista) {
  if (!lista.length) return '<p class="pt-vazio">Nenhum comunicado no momento.</p>';
  return `<ul class="pt-com">${lista.map((c) => `
    <li>
      <details>
        <summary>
          <span class="pt-com__m">${c.fixado ? '<b>Fixado</b> · ' : ''}${TIPO[c.tipo] || ''} · ${fmtData(c.publicado_em)}</span>
          <strong>${esc(c.titulo)}</strong>
          ${c.resumo ? `<span class="pt-com__r">${esc(c.resumo)}</span>` : ''}
        </summary>
        <div class="pt-com__c">${esc(c.corpo).replace(/\n/g, '<br>')}</div>
      </details>
    </li>`).join('')}</ul>`;
}

function dados(s, deps) {
  const end = [s.endereco, s.bairro, [s.cidade, s.uf].filter(Boolean).join('/'), s.cep && `CEP ${String(s.cep).replace(/(\d{5})(\d{3})/, '$1-$2')}`].filter(Boolean).join(' · ');
  const item = (k, v) => `<div><dt>${k}</dt><dd>${v ? esc(v) : '<span class="pt-mudo">Não informado</span>'}</dd></div>`;
  return `
    <dl class="pt-dados">
      ${item('CPF', fmtCpf(s.cpf))}
      ${item('Nascimento', fmtData(s.nascimento))}
      ${item('E-mail', s.email)}
      ${item('Celular', fmtTel(s.celular))}
      ${item('WhatsApp', fmtTel(s.whatsapp))}
      ${item('Endereço', end)}
    </dl>
    <h3 class="pt-h3">Dependentes</h3>
    ${deps.length
      ? `<ul class="pt-deps">${deps.map((d) => `<li><strong>${esc(d.nome)}</strong><span>${esc(d.parentesco)}${d.nascimento ? ` · ${fmtData(d.nascimento)}` : ''}</span></li>`).join('')}</ul>`
      : '<p class="pt-vazio">Nenhum dependente cadastrado.</p>'}
    <p class="pt-nota">Para corrigir algum dado, envie a atualização cadastral. A secretaria confere antes de alterar o cadastro oficial.</p>`;
}

sb.auth.onAuthStateChange((ev) => {
  if (ev === 'SIGNED_OUT') tela('entrar');
});

painel().catch(() => tela('entrar'));
