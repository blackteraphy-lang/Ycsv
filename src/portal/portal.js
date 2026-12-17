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
const st = { unidades: [], ids: [], varias: false, carregado: {} };
const hojeSP = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const maisDias = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const matDe = (id) => st.unidades.find((u) => u.id === id)?.matricula;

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
  Object.assign(st, { unidades, ids: unidades.map((u) => u.id), varias: unidades.length > 1, carregado: {} });
  const s = unidades[0];
  const { ids, varias } = st;

  const [fin, lanc, carga, com, res] = await Promise.all([
    sb.from('financeiro_resumo').select('*').in('socio_id', ids),
    sb.from('financeiro_lancamentos').select('socio_id, descricao, vencimento, valor, situacao, link_2via, linha_digitavel').in('socio_id', ids).eq('situacao', 'aberto').order('vencimento').limit(12),
    sb.from('financeiro_cargas').select('criado_em').order('criado_em', { ascending: false }).limit(1).maybeSingle(),
    sb.from('comunicados').select('titulo, resumo, corpo, tipo, fixado, publicado_em').eq('publicado', true).order('fixado', { ascending: false }).order('publicado_em', { ascending: false }).limit(5),
    sb.from('reservas').select('id, protocolo, data, turno, status, espacos(nome)').in('socio_id', ids).gte('data', hojeSP()).in('status', ['pendente', 'confirmada']).order('data').limit(4),
  ]);
  st.atualizado = carga.data?.criado_em;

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
  const abertos = (lanc.data || []).map((l) => ({ ...l, descricao: varias && matDe(l.socio_id) ? `${l.descricao} · matrícula ${matDe(l.socio_id)}` : l.descricao }));

  P('financeiro').innerHTML = financeiro(r, abertos, st.atualizado);
  P('proximas').innerHTML = proximas(res.data || []);
  P('comunicados').innerHTML = comunicados(com.data || []);
  tela('painel');
  secao();
}

// ---- seções (#inicio, #financeiro, #reservas, #dados)
const SECOES = ['inicio', 'financeiro', 'reservas', 'dados'];
addEventListener('hashchange', () => { if (st.ids.length) secao(); });
async function secao() {
  const nome = SECOES.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'inicio';
  document.querySelectorAll('[data-secao]').forEach((a) => (a.dataset.secao === nome ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  document.querySelectorAll('[data-painel]').forEach((x) => (x.hidden = x.dataset.painel !== nome));
  if (location.hash && nome !== 'inicio') $('.pt-secoes').scrollIntoView({ block: 'start' });
  if (st.carregado[nome]) return;
  st.carregado[nome] = true;
  try {
    if (nome === 'financeiro') await historico();
    if (nome === 'reservas') await reservas();
    if (nome === 'dados') await meusDados();
  } catch {
    st.carregado[nome] = false;
  }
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
    <p class="pt-nota">Dados do Condomob atualizados em ${fmtDataHora(atualizado)}. Pagamentos recentes podem levar alguns dias para aparecer. Para a 2ª via, use o aplicativo Condomob. Em caso de diferença, vale o Condomob.</p>`;
}

// ---- histórico financeiro
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
async function historico() {
  const alvo = P('historico');
  if (!st.atualizado) {
    alvo.innerHTML = '<p class="pt-vazio">Os dados financeiros do Condomob ainda não foram carregados no portal.</p>';
    $('.pt-filtros').hidden = true;
    return;
  }
  alvo.innerHTML = '<p class="pt-nota">Carregando…</p>';
  const { data, error } = await sb.from('financeiro_lancamentos')
    .select('socio_id, descricao, tipo, vencimento, valor, situacao, pago_em, valor_pago, link_2via')
    .in('socio_id', st.ids).order('vencimento', { ascending: false }).order('descricao').limit(2000);
  if (error) { alvo.innerHTML = '<p class="pt-erro">Não foi possível carregar o histórico. Tente de novo.</p>'; throw error; }
  const lista = data || [];
  const anos = [...new Set(lista.map((l) => l.vencimento.slice(0, 4)))].sort().reverse();
  const fAno = $('[data-f="ano"]');
  fAno.innerHTML = `${anos.map((a) => `<option>${a}</option>`).join('')}<option value="">Todos</option>`;
  const anoAtual = hojeSP().slice(0, 4);
  if (anos.includes(anoAtual)) fAno.value = anoAtual;
  const fUni = $('[data-f="unidade"]');
  $('[data-f-unidade]').hidden = !st.varias;
  fUni.innerHTML = `<option value="">Todos</option>${st.unidades.map((u) => `<option value="${u.id}">Matrícula ${esc(u.matricula)}</option>`).join('')}`;
  const desenhar = () => {
    const ano = fAno.value, uni = fUni.value, sit = $('[data-f="situacao"]').value;
    const hoje = hojeSP();
    const f = lista.filter((l) => (!ano || l.vencimento.startsWith(ano)) && (!uni || l.socio_id === uni) && (!sit || l.situacao === sit));
    const soma = (k, fn) => f.filter(fn).reduce((t, l) => t + Number(l[k] || 0), 0);
    const cobrado = soma('valor', (l) => l.situacao !== 'cancelado');
    const pago = f.filter((l) => l.situacao === 'pago').reduce((t, l) => t + Number(l.valor_pago ?? l.valor), 0);
    const aberto = soma('valor', (l) => l.situacao === 'aberto');
    const vencido = soma('valor', (l) => l.situacao === 'aberto' && l.vencimento < hoje);
    const grupos = [];
    for (const l of f) {
      const k = l.vencimento.slice(0, 7);
      if (grupos.at(-1)?.k !== k) grupos.push({ k, itens: [] });
      grupos.at(-1).itens.push(l);
    }
    const selo = (l) => {
      if (l.situacao === 'pago') return `<span class="pt-selo" data-s="regular">Paga</span><small>${l.pago_em ? `em ${fmtData(l.pago_em)}` : 'Condomob'}${l.valor_pago != null && Number(l.valor_pago) !== Number(l.valor) ? ` · ${fmtReal(l.valor_pago)}` : ''}</small>`;
      if (l.situacao === 'cancelado') return '<span class="pt-selo" data-s="desligado">Cancelada</span>';
      return l.vencimento < hoje ? '<span class="pt-selo" data-s="suspenso">Vencida</span>' : '<span class="pt-selo" data-s="pendente">A vencer</span>';
    };
    alvo.innerHTML = `
      <dl class="pt-totais">
        <div><dt>Cobrado</dt><dd>${fmtReal(cobrado)}</dd></div>
        <div><dt>Pago</dt><dd>${fmtReal(pago)}</dd></div>
        <div class="${aberto ? 'is-alerta' : ''}"><dt>Em aberto</dt><dd>${fmtReal(aberto)}</dd>${vencido ? `<small>${fmtReal(vencido)} vencido</small>` : ''}</div>
      </dl>
      ${f.length ? grupos.map((g) => `
        <h3 class="pt-h3">${MESES[Number(g.k.slice(5)) - 1]} de ${g.k.slice(0, 4)}</h3>
        <ul class="pt-hist">${g.itens.map((l) => `
          <li>
            <span><strong>${esc(l.descricao)}</strong><small>${st.varias ? `Matrícula ${esc(matDe(l.socio_id))} · ` : ''}Vence em ${fmtData(l.vencimento)}</small></span>
            <span class="pt-valor">${fmtReal(l.valor)}</span>
            <span class="pt-hist__st">${selo(l)}</span>
          </li>`).join('')}</ul>`).join('') : '<p class="pt-vazio">Nenhuma cobrança com estes filtros.</p>'}
      <p class="pt-nota">Cobranças e situação vêm do Condomob (${fmtDataHora(st.atualizado)}); a data de pagamento vem do retorno do banco quando disponível. Para 2ª via e comprovantes, use o aplicativo Condomob. Em caso de diferença, vale o Condomob.</p>`;
  };
  document.querySelectorAll('[data-f]').forEach((x) => x.addEventListener('change', desenhar));
  desenhar();
}

// ---- reservas
const STATUS_RES = { pendente: 'Aguardando a secretaria', confirmada: 'Confirmada', recusada: 'Recusada', cancelada: 'Cancelada' };
const SELO_RES = { pendente: 'pendente', confirmada: 'regular', recusada: 'suspenso', cancelada: 'desligado' };
const seloRes = (r) => `<span class="pt-selo" data-s="${SELO_RES[r.status]}">${STATUS_RES[r.status]}</span>`;

function proximas(lista) {
  if (!lista.length) return '<p class="pt-vazio">Nenhuma reserva marcada. <a class="pt-link" href="#reservas">Pedir reserva</a></p>';
  return `<ul class="pt-res">${lista.map((r) => `
    <li><span><strong>${esc(r.espacos?.nome || 'Espaço')}</strong><small>${fmtData(r.data)} · ${esc(r.turno)}</small></span>${seloRes(r)}</li>`).join('')}</ul>`;
}

async function reservas() {
  const alvo = P('reservar');
  alvo.innerHTML = '<p class="pt-nota">Carregando…</p>';
  const { data: espacos, error } = await sb.from('espacos').select('id, nome, descricao, regras, capacidade, turnos, antecedencia_min_dias, antecedencia_max_dias').eq('ativo', true).order('ordem').order('nome');
  if (error) { alvo.innerHTML = '<p class="pt-erro">Não foi possível carregar os espaços. Tente de novo.</p>'; throw error; }
  await minhas();
  if (!espacos?.length) {
    alvo.innerHTML = '<p class="pt-vazio">A secretaria ainda não abriu espaços para reserva pelo portal. Para reservar, fale com a secretaria pelo WhatsApp (13) 97406-6058.</p>';
    return;
  }
  alvo.innerHTML = `
    <form class="pt-form pt-form--res" data-form="reserva" novalidate>
      <label class="pt-campo"><span>Espaço</span><select name="espaco">${espacos.map((e) => `<option value="${e.id}">${esc(e.nome)}</option>`).join('')}</select></label>
      <div class="pt-espaco" data-espaco></div>
      ${st.varias ? `<label class="pt-campo"><span>Título</span><select name="socio">${st.unidades.map((u) => `<option value="${u.id}">Matrícula ${esc(u.matricula)}</option>`).join('')}</select></label>` : ''}
      <div class="pt-linha">
        <label class="pt-campo"><span>Data</span><input type="date" name="data" required /></label>
        <label class="pt-campo"><span>Horário</span><select name="turno" required></select></label>
      </div>
      <label class="pt-campo"><span>Número de pessoas (opcional)</span><input type="number" name="convidados" min="1" inputmode="numeric" /></label>
      <label class="pt-campo"><span>Observação (opcional)</span><textarea name="observacao" rows="3" maxlength="1000"></textarea></label>
      <p class="pt-erro" role="alert" data-erro hidden></p>
      <button class="btn btn--marinho pt-cheio" type="submit">Enviar pedido</button>
      <p class="pt-nota">O pedido fica aguardando a confirmação da secretaria, que responde aqui no portal.</p>
    </form>`;
  const f = $('[data-form="reserva"]');
  const espaco = () => espacos.find((e) => e.id === f.espaco.value);
  const turnos = async () => {
    const e = espaco();
    const livres = new Set(e.turnos);
    if (f.data.value) {
      const { data: oc } = await sb.rpc('ocupacao', { p_espaco: e.id, p_de: f.data.value, p_ate: f.data.value });
      (oc || []).forEach((o) => livres.delete(o.turno));
    }
    f.turno.innerHTML = e.turnos.map((t) => `<option value="${esc(t)}" ${livres.has(t) ? '' : 'disabled'}>${esc(t)}${livres.has(t) ? '' : ' (ocupado)'}</option>`).join('');
    const primeiro = e.turnos.find((t) => livres.has(t));
    if (primeiro) f.turno.value = primeiro;
  };
  const trocaEspaco = () => {
    const e = espaco();
    const hoje = hojeSP();
    f.data.min = maisDias(hoje, e.antecedencia_min_dias);
    f.data.max = maisDias(hoje, e.antecedencia_max_dias);
    if (f.data.value && (f.data.value < f.data.min || f.data.value > f.data.max)) f.data.value = '';
    f.convidados.max = e.capacidade || '';
    $('[data-espaco]').innerHTML = `
      ${e.descricao ? `<p>${esc(e.descricao)}</p>` : ''}
      <p class="pt-nota">${e.capacidade ? `Até ${e.capacidade} pessoas · ` : ''}reserva de ${e.antecedencia_min_dias ? `${e.antecedencia_min_dias} dia(s)` : 'hoje'} até ${e.antecedencia_max_dias} dias à frente.</p>
      ${e.regras ? `<details class="pt-regras"><summary>Regras de uso</summary><div>${esc(e.regras).replace(/\n/g, '<br>')}</div></details>` : ''}`;
    turnos();
  };
  f.espaco.addEventListener('change', trocaEspaco);
  f.data.addEventListener('change', turnos);
  trocaEspaco();
  f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const e = espaco();
    if (!f.data.value) return erro(f, 'Escolha a data.');
    if (f.data.value < f.data.min || f.data.value > f.data.max) return erro(f, `Escolha uma data entre ${fmtData(f.data.min)} e ${fmtData(f.data.max)}.`);
    if (!f.turno.value || f.turno.selectedOptions[0]?.disabled) return erro(f, 'Este dia não tem horário livre. Escolha outra data.');
    const conv = f.convidados.value ? Number(f.convidados.value) : null;
    if (conv != null && (conv < 1 || (e.capacidade && conv > e.capacidade))) return erro(f, e.capacidade ? `O número de pessoas vai de 1 a ${e.capacidade}.` : 'Confira o número de pessoas.');
    erro(f);
    await ocupado($('[type=submit]', f), async () => {
      const { data: r, error: er } = await sb.rpc('reservar', {
        p_socio: f.socio ? f.socio.value : st.ids[0], p_espaco: e.id, p_data: f.data.value, p_turno: f.turno.value,
        p_convidados: conv, p_observacao: f.observacao.value.trim() || null,
      });
      if (er) { erro(f, er.code === 'P0001' ? er.message : 'Não foi possível enviar o pedido. Tente de novo.'); await turnos(); return; }
      f.reset();
      trocaEspaco();
      erro(f);
      $('[data-espaco]').insertAdjacentHTML('beforebegin', `<p class="pt-ok" role="status">Pedido enviado. Protocolo <strong>${esc(r.protocolo)}</strong>. Acompanhe a resposta em “Minhas reservas”.</p>`);
      await minhas();
    });
  });
}

async function minhas() {
  const alvo = P('minhas');
  const { data } = await sb.from('reservas').select('id, protocolo, data, turno, convidados, observacao, status, resposta, criado_em, socio_id, espacos(nome)').in('socio_id', st.ids).order('data', { ascending: false }).limit(100);
  const hoje = hojeSP();
  const lista = data || [];
  const futuras = lista.filter((r) => r.data >= hoje).reverse();
  const passadas = lista.filter((r) => r.data < hoje);
  const item = (r) => `
    <li>
      <div class="pt-res__l">
        <strong>${esc(r.espacos?.nome || 'Espaço')}</strong>
        <small>${fmtData(r.data)} · ${esc(r.turno)}${r.convidados ? ` · ${r.convidados} pessoas` : ''}${st.varias ? ` · matrícula ${esc(matDe(r.socio_id))}` : ''}</small>
        <small>Protocolo ${esc(r.protocolo)}</small>
        ${r.resposta ? `<small class="pt-res__resp">Secretaria: ${esc(r.resposta)}</small>` : ''}
      </div>
      <div class="pt-res__d">${seloRes(r)}${['pendente', 'confirmada'].includes(r.status) && r.data >= hoje ? `<button class="pt-link pt-link--botao" type="button" data-cancelar="${r.id}">Cancelar</button>` : ''}</div>
    </li>`;
  alvo.innerHTML = lista.length
    ? `${futuras.length ? `<ul class="pt-res">${futuras.map(item).join('')}</ul>` : '<p class="pt-vazio">Nenhuma reserva futura.</p>'}
       ${passadas.length ? `<details class="pt-regras"><summary>Reservas anteriores (${passadas.length})</summary><ul class="pt-res">${passadas.map(item).join('')}</ul></details>` : ''}`
    : '<p class="pt-vazio">Você ainda não pediu nenhuma reserva.</p>';
  P('proximas').innerHTML = proximas(futuras.filter((r) => ['pendente', 'confirmada'].includes(r.status)).slice(0, 4));
}

document.addEventListener('click', async (ev) => {
  const b = ev.target.closest('[data-cancelar]');
  if (!b || !confirm('Cancelar esta reserva?')) return;
  await ocupado(b, async () => {
    const { error } = await sb.rpc('cancelar_reserva', { p_id: b.dataset.cancelar });
    if (error) alert(error.code === 'P0001' ? error.message : 'Não foi possível cancelar. Tente de novo.');
    await minhas();
  });
});

// ---- comunicados e dados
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

async function meusDados() {
  const s = st.unidades[0];
  const { data: deps } = await sb.from('dependentes').select('nome, parentesco, nascimento').in('socio_id', st.ids).order('nome');
  const end = [s.endereco, s.bairro, [s.cidade, s.uf].filter(Boolean).join('/'), s.cep && `CEP ${String(s.cep).replace(/(\d{5})(\d{3})/, '$1-$2')}`].filter(Boolean).join(' · ');
  const item = (k, v) => `<div><dt>${k}</dt><dd>${v ? esc(v) : '<span class="pt-mudo">Não informado</span>'}</dd></div>`;
  P('dados').innerHTML = `
    <dl class="pt-dados">
      ${item('CPF', fmtCpf(s.cpf))}
      ${item('Nascimento', fmtData(s.nascimento))}
      ${item('E-mail', s.email)}
      ${item('Celular', fmtTel(s.celular))}
      ${item('WhatsApp', fmtTel(s.whatsapp))}
      ${item('Telefone', fmtTel(s.telefone))}
      ${item('Endereço', end)}
    </dl>
    <h3 class="pt-h3">${st.varias ? 'Títulos' : 'Título'}</h3>
    <ul class="pt-deps">${st.unidades.map((u) => `<li><strong>Matrícula ${esc(u.matricula)}</strong><span>${esc(u.categoria || '')} · ${SITUACAO[u.situacao] || esc(u.situacao)}</span></li>`).join('')}</ul>
    <h3 class="pt-h3">Dependentes</h3>
    ${deps?.length
      ? `<ul class="pt-deps">${deps.map((d) => `<li><strong>${esc(d.nome)}</strong><span>${esc(d.parentesco)}${d.nascimento ? ` · ${fmtData(d.nascimento)}` : ''}</span></li>`).join('')}</ul>`
      : '<p class="pt-vazio">Nenhum dependente cadastrado.</p>'}
    <p class="pt-nota">Para corrigir algum dado, envie a atualização cadastral. A secretaria confere antes de alterar o cadastro oficial.</p>`;
}

sb.auth.onAuthStateChange((ev) => {
  if (ev === 'SIGNED_OUT') tela('entrar');
});

painel().catch(() => tela('entrar'));
