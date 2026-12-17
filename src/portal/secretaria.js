// Painel da secretaria: sócios (cadastro, importação, código de acesso), comunicados, equipe e registro.
import '@fontsource-variable/figtree';
import '@fontsource/instrument-serif';
import '../styles/tokens.css';
import '../styles/chrome.css';
import './portal.css';
import { cliente, acesso, esc, digitos, fmtCpf, fmtData, fmtDataHora, olhos, ocupado, SITUACAO } from './sb.js';
import { lerCsv, normalizaSocio, CATEGORIAS, COLUNAS } from './importar.js';
import { lerCobrancas, lerRetorno, PAGOU } from './financeiro.js';
import { ehXlsx, lerXlsx } from './xlsx.js';

const sb = cliente('ycsv-equipe');
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const sair = $('[data-sair]');
const dlg = $('[data-dialogo]');
const dlgC = $('[data-dialogo-c]');
let eu = null;
let socios = [];

function tela(nome) {
  $$('[data-tela]').forEach((t) => (t.hidden = t.dataset.tela !== nome));
  sair.hidden = nome !== 'painel';
}
function erro(form, msg) {
  const p = $('[data-erro]', form);
  p.textContent = msg || '';
  p.hidden = !msg;
}
function abrir(html) {
  dlgC.innerHTML = html;
  dlg.showModal();
  $$('[data-fechar]', dlgC).forEach((b) => b.addEventListener('click', () => dlg.close()));
  return dlgC;
}
dlg.addEventListener('click', (e) => e.target === dlg && dlg.close());
const token = async () => (await sb.auth.getSession()).data.session?.access_token;

async function abrirSessao(s) {
  const { error } = await sb.auth.setSession({ access_token: s.access_token, refresh_token: s.refresh_token });
  if (error) throw new Error('Não foi possível abrir a sessão. Tente de novo.');
}

// ---------------------------------------------------------------- acesso
olhos();
const fEntrar = $('[data-form="entrar"]');
const fAtivar = $('[data-form="ativar"]');
$$('[data-ir]').forEach((b) => b.addEventListener('click', () => tela(b.dataset.ir)));
fAtivar.codigo.addEventListener('input', () => {
  const v = fAtivar.codigo.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  fAtivar.codigo.value = v.length > 4 ? `${v.slice(0, 4)}-${v.slice(4)}` : v;
});

fEntrar.addEventListener('submit', async (e) => {
  e.preventDefault();
  erro(fEntrar);
  await ocupado($('[type=submit]', fEntrar), async () => {
    const { error } = await sb.auth.signInWithPassword({ email: fEntrar.email.value.trim().toLowerCase(), password: fEntrar.senha.value });
    if (error) return erro(fEntrar, /invalid/i.test(error.message) ? 'E-mail ou senha incorretos.' : 'Não foi possível entrar. Tente de novo.');
    fEntrar.reset();
    await iniciar();
  });
});

fAtivar.addEventListener('submit', async (e) => {
  e.preventDefault();
  erro(fAtivar);
  await ocupado($('[type=submit]', fAtivar), async () => {
    try {
      const s = await acesso('ativar-equipe', { email: fAtivar.email.value, nome: fAtivar.nome.value, codigo: fAtivar.codigo.value, senha: fAtivar.senha.value });
      await abrirSessao(s);
      fAtivar.reset();
      await iniciar();
    } catch (x) { erro(fAtivar, x.message); }
  });
});

sair.addEventListener('click', async () => {
  await sb.auth.signOut();
  $('[data-quem]').textContent = '';
  tela('entrar');
});

async function iniciar() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return tela('entrar');
  const { data: p } = await sb.from('perfis').select('user_id, papel, nome, ativo').eq('user_id', session.user.id).maybeSingle();
  if (!p?.ativo || (p.papel !== 'secretaria' && p.papel !== 'admin')) {
    await sb.auth.signOut();
    tela('entrar');
    return erro(fEntrar, 'Este acesso não é da equipe do clube.');
  }
  eu = p;
  $('[data-quem]').textContent = `${p.nome} · ${p.papel === 'admin' ? 'Administrador' : 'Secretaria'}`;
  $('[data-so-admin]').hidden = p.papel !== 'admin';
  tela('painel');
  aba('socios');
}

// ---------------------------------------------------------------- abas
$$('[data-aba]').forEach((b) => b.addEventListener('click', () => aba(b.dataset.aba)));
function aba(nome) {
  $$('[data-aba]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.aba === nome)));
  $$('[data-painel]').forEach((p) => (p.hidden = p.dataset.painel !== nome));
  contaPendentes();
  ({ socios: carregaSocios, financeiro: carregaFinanceiro, reservas: carregaReservas, comunicados: carregaComunicados, equipe: carregaEquipe, registro: carregaRegistro })[nome]();
}

// ---------------------------------------------------------------- sócios
async function carregaSocios() {
  const todos = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await sb.from('socios').select('*').order('nome').range(de, de + 999);
    if (error) { $('[data-contagem]').textContent = 'Não foi possível carregar os sócios.'; return; }
    todos.push(...data);
    if (data.length < 1000) break;
  }
  socios = todos;
  desenhaSocios();
}

const semAcento = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const busca = $('[data-busca]');
busca.addEventListener('input', () => desenhaSocios());

function desenhaSocios() {
  const q = semAcento(busca.value.trim());
  const qd = digitos(q);
  const lista = q ? socios.filter((s) => semAcento(s.nome).includes(q) || semAcento(s.matricula).includes(q) || (qd.length >= 3 && s.cpf.includes(qd))) : socios;
  const pessoas = new Set(socios.filter((s) => s.situacao !== 'desligado').map((s) => s.cpf)).size;
  const comAcesso = new Set(socios.filter((s) => s.user_id).map((s) => s.cpf)).size;
  $('[data-contagem]').textContent = socios.length
    ? `${socios.length} unidades · ${pessoas} sócios ativos (por CPF) · ${comAcesso} com acesso ao portal${q ? ` · ${lista.length} encontrados` : ''}`
    : 'Nenhum sócio cadastrado ainda. Importe a planilha do clube ou cadastre um a um.';
  $('[data-lista]').innerHTML = lista.slice(0, 300).map((s) => `
    <tr>
      <td>${esc(s.matricula)}</td>
      <td><strong>${esc(s.nome)}</strong></td>
      <td class="pt-num">${fmtCpf(s.cpf)}</td>
      <td>${s.categoria ? esc(s.categoria) : '<span class="pt-mudo">—</span>'}</td>
      <td><span class="pt-selo" data-s="${esc(s.situacao)}">${SITUACAO[s.situacao] || esc(s.situacao)}</span></td>
      <td>${s.user_id ? 'Ativo' : '<span class="pt-mudo">Sem senha</span>'}</td>
      <td class="pt-acoes-l">
        ${s.situacao === 'desligado' ? '' : `<button class="pt-link pt-link--botao" data-codigo="${s.id}">Código</button>`}
        <button class="pt-link pt-link--botao" data-editar="${s.id}">Editar</button>
      </td>
    </tr>`).join('') + (lista.length > 300 ? `<tr><td colspan="7" class="pt-mudo">Mostrando 300 de ${lista.length}. Refine a busca.</td></tr>` : '');
}

$('[data-lista]').addEventListener('click', (e) => {
  const c = e.target.closest('[data-codigo]');
  const ed = e.target.closest('[data-editar]');
  if (c) gerarCodigo(socios.find((s) => s.id === c.dataset.codigo), c);
  if (ed) editar(socios.find((s) => s.id === ed.dataset.editar));
});
$('[data-novo]').addEventListener('click', () => editar(null));
$('[data-importar]').addEventListener('click', importar);

async function gerarCodigo(s, btn) {
  if (s.user_id && !confirm(`${s.nome} já tem senha. Gerar um código para criar uma senha nova?`)) return;
  await ocupado(btn, async () => {
    try {
      const r = await acesso('gerar-codigo', { socio_id: s.id }, await token());
      const fone = digitos(s.whatsapp || s.celular);
      const msg = `Olá, ${s.nome.split(' ')[0]}! Seu código de acesso ao Portal do Associado do Yacht Club São Vicente é ${r.codigo}. Ele vale até ${fmtDataHora(r.expira_em)} e só pode ser usado uma vez. Acesse ${location.origin}/portal/, toque em “Primeiro acesso ou esqueci a senha” e crie sua senha.`;
      abrir(`
        <h2 class="pt-h2">Código de acesso</h2>
        <p class="pt-nota">${esc(s.nome)} · CPF ${fmtCpf(s.cpf)}</p>
        <p class="pt-codigo">${esc(r.codigo)}</p>
        <p class="pt-nota">Vale até ${fmtDataHora(r.expira_em)}, uma vez só. Códigos anteriores deste sócio foram cancelados. Passe o código só ao próprio sócio.</p>
        <div class="pt-acoes">
          ${fone.length >= 10 ? `<a class="btn btn--ouro" target="_blank" rel="noopener" href="https://wa.me/55${fone}?text=${encodeURIComponent(msg)}">Enviar por WhatsApp</a>` : '<span class="pt-mudo">Sem celular no cadastro.</span>'}
          <button class="btn btn--linha" type="button" data-copiar>Copiar mensagem</button>
          <button class="btn btn--linha" type="button" data-fechar>Fechar</button>
        </div>`);
      $('[data-copiar]', dlgC).addEventListener('click', (e) => navigator.clipboard.writeText(msg).then(() => (e.target.textContent = 'Copiada')));
    } catch (x) { alert(x.message); }
  });
}

const CAMPOS = [
  ['matricula', 'Matrícula', 3, 'text', true], ['nome', 'Nome completo', 9, 'text', true],
  ['cpf', 'CPF', 4, 'cpf', true], ['categoria', 'Categoria', 4, 'categoria'], ['situacao', 'Situação', 4, 'situacao', true],
  ['email', 'E-mail', 6, 'email'], ['celular', 'Celular', 3, 'tel'], ['whatsapp', 'WhatsApp', 3, 'tel'],
  ['telefone', 'Telefone', 4, 'tel'], ['nascimento', 'Nascimento', 4, 'date'], ['estado_civil', 'Estado civil', 4, 'text'],
  ['endereco', 'Endereço', 8, 'text'], ['bairro', 'Bairro', 4, 'text'],
  ['cidade', 'Cidade', 5, 'text'], ['uf', 'UF', 3, 'text'], ['cep', 'CEP', 4, 'text'],
];

function editar(s) {
  const v = (k) => esc(s?.[k] ?? '');
  const campo = ([k, rot, w, tipo, obrig]) => {
    let inp;
    if (tipo === 'categoria') inp = `<select name="${k}"><option value="">Sem categoria (desligado)</option>${CATEGORIAS.map((c) => `<option ${(s ? s.categoria : 'Proprietário') === c ? 'selected' : ''}>${c}</option>`).join('')}</select>`;
    else if (tipo === 'situacao') inp = `<select name="${k}">${Object.entries(SITUACAO).map(([a, b]) => `<option value="${a}" ${(s?.situacao || 'regular') === a ? 'selected' : ''}>${b}</option>`).join('')}</select>`;
    else inp = `<input name="${k}" type="${tipo === 'date' ? 'date' : tipo === 'email' ? 'email' : 'text'}" ${tipo === 'cpf' || tipo === 'tel' ? 'inputmode="numeric"' : ''} value="${k === 'cpf' ? fmtCpf(s?.cpf) : v(k)}" ${obrig ? 'required' : ''} ${k === 'uf' ? 'maxlength="2"' : ''} />`;
    return `<label class="pt-campo" style="--w:${w}"><span>${rot}${obrig ? ' *' : ''}</span>${inp}</label>`;
  };
  const c = abrir(`
    <form class="pt-form" data-form="socio" novalidate>
      <h2 class="pt-h2">${s ? 'Editar sócio' : 'Novo sócio'}</h2>
      <div class="pt-g12">${CAMPOS.map(campo).join('')}</div>
      ${s ? `<p class="pt-nota">Acesso ao portal: ${s.user_id ? 'ativo' : 'sem senha'}. Cadastrado em ${fmtData(s.criado_em)}. Toda alteração fica no registro de atividades.</p>` : ''}
      <p class="pt-erro" role="alert" data-erro hidden></p>
      <div class="pt-acoes">
        <button class="btn btn--marinho" type="submit">Salvar</button>
        <button class="btn btn--linha" type="button" data-fechar>Cancelar</button>
        ${s && eu.papel === 'admin' ? '<button class="pt-link pt-link--botao pt-perigo" type="button" data-excluir>Excluir cadastro</button>' : ''}
      </div>
    </form>`);
  const f = $('form', c);
  f.cpf.addEventListener('input', () => (f.cpf.value = fmtCpf(f.cpf.value)));
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const obj = {};
    CAMPOS.forEach(([k]) => (obj[k] = f[k].value.trim()));
    const { linha, erros } = normalizaSocio(obj);
    if (erros.length) return erro(f, erros.join(' '));
    erro(f);
    await ocupado($('[type=submit]', f), async () => {
      const q = s ? sb.from('socios').update(linha).eq('id', s.id) : sb.from('socios').insert(linha);
      const { error } = await q;
      if (error) return erro(f, /duplicate|unique/i.test(error.message) ? 'Já existe sócio com esta matrícula.' : 'Não foi possível salvar.');
      dlg.close();
      carregaSocios();
    });
  });
  $('[data-excluir]', c)?.addEventListener('click', async () => {
    if (!confirm(`Excluir o cadastro de ${s.nome}? Dependentes e dados financeiros dele no portal também saem. O Condomob não é alterado.`)) return;
    const { error } = await sb.from('socios').delete().eq('id', s.id);
    if (error) return erro(f, 'Não foi possível excluir.');
    dlg.close();
    carregaSocios();
  });
}

function importar() {
  const c = abrir(`
    <h2 class="pt-h2">Importar planilha de sócios</h2>
    <p class="pt-nota"><strong>Do Condomob:</strong> exporte o <em>Cadastro de Unidades</em> (todos os grupos), abra no Excel e use <strong>Arquivo › Salvar como › CSV</strong>. A unidade vira a matrícula e o grupo vira a categoria; “Sócios Desligados” e unidades bloqueadas entram como desligados.</p>
    <p class="pt-nota"><strong>Outra planilha:</strong> colunas obrigatórias <strong>matricula, nome, cpf</strong> e categoria (${CATEGORIAS.join(', ')}). Opcionais: ${COLUNAS.filter((k) => !['matricula', 'nome', 'cpf', 'categoria'].includes(k)).join(', ')}.</p>
    <p class="pt-nota">A mesma matrícula é atualizada com os dados da planilha; as novas são incluídas. Ninguém é apagado e a senha do portal não muda. A mesma pessoa pode ter várias unidades: ela entra uma vez, com o CPF, e vê todas.</p>
    <label class="pt-campo"><span>Arquivo CSV</span><input type="file" accept=".csv,text/csv" data-arquivo /></label>
    <div data-previa></div>
    <div class="pt-acoes"><button class="btn btn--marinho" type="button" data-enviar disabled>Importar</button><button class="btn btn--linha" type="button" data-fechar>Fechar</button></div>`);
  let validas = [];
  $('[data-arquivo]', c).addEventListener('change', async (e) => {
    const arq = e.target.files[0];
    if (!arq) return;
    const buf = await arq.arrayBuffer();
    let txt = new TextDecoder('utf-8').decode(buf);
    if (txt.includes('�')) txt = new TextDecoder('windows-1252').decode(buf); // Excel em português
    const lido = lerCsv(txt);
    const { linhas, faltam } = lido;
    if (faltam.length) {
      $('[data-previa]', c).innerHTML = `<p class="pt-erro">Faltam as colunas: ${faltam.join(', ')}.</p>`;
      return;
    }
    validas = [];
    const ruins = [];
    const ignoradas = [];
    const vistos = new Set();
    const { linhaCabecalho } = lido;
    linhas.forEach((l, i) => {
      const n = linhaCabecalho + i + 1;
      const { linha, erros, ignorar } = normalizaSocio(l);
      if (ignorar) return ignoradas.push(`Linha ${n} (${l.matricula || 's/ matrícula'}): ${erros.join(' ')}`);
      if (!erros.length && vistos.has(linha.matricula)) erros.push('Matrícula repetida na planilha.');
      if (erros.length) ruins.push(`Linha ${n} (${l.matricula || 's/ matrícula'}): ${erros.join(' ')}`);
      else { vistos.add(linha.matricula); validas.push(linha); }
    });
    const cont = (k) => validas.filter((v) => v.situacao === k).length;
    $('[data-previa]', c).innerHTML = `
      <p class="pt-nota"><strong>${validas.length}</strong> prontos para importar (${cont('regular')} regulares, ${cont('pendente')} pendentes, ${cont('desligado')} desligados)${ruins.length ? ` · <strong>${ruins.length}</strong> com problema (ficam de fora)` : ''}${ignoradas.length ? ` · ${ignoradas.length} ignorada(s)` : ''}.</p>
      ${ruins.length ? `<ul class="pt-problemas">${ruins.slice(0, 50).map((r) => `<li>${esc(r)}</li>`).join('')}</ul>` : ''}
      ${ignoradas.length ? `<p class="pt-nota">${ignoradas.map(esc).join('<br>')}</p>` : ''}`;
    $('[data-enviar]', c).disabled = !validas.length;
  });
  $('[data-enviar]', c).addEventListener('click', async (e) => {
    await ocupado(e.target, async () => {
      let ok = 0;
      const falhas = [];
      for (let i = 0; i < validas.length; i += 200) {
        const parte = validas.slice(i, i + 200);
        const { error } = await sb.from('socios').upsert(parte, { onConflict: 'matricula' });
        if (!error) { ok += parte.length; continue; }
        // um a um para achar o problema
        for (const l of parte) {
          const r = await sb.from('socios').upsert(l, { onConflict: 'matricula' });
          if (r.error) falhas.push(`${l.matricula} ${l.nome}: não gravou (${r.error.message}).`);
          else ok++;
        }
      }
      await sb.rpc('registrar', { p_acao: 'importacao_socios', p_detalhe: { gravados: ok, falhas: falhas.length } });
      $('[data-previa]', c).innerHTML = `<p class="pt-nota"><strong>${ok}</strong> sócios gravados.</p>${falhas.length ? `<ul class="pt-problemas">${falhas.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}`;
      e.target.disabled = true;
      carregaSocios();
    });
  });
}

// ---------------------------------------------------------------- financeiro (Condomob + retorno do banco)
const ORIGEM = { condomob_planilha: 'Planilha do Condomob', retorno_bancario: 'Retorno do banco', condomob_api: 'Condomob (API)' };
const real = (n) => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const partes = (lista, n = 150) => Array.from({ length: Math.ceil(lista.length / n) }, (_, i) => lista.slice(i * n, i * n + n));

async function carregaFinanceiro() {
  const [cargas, abertos] = await Promise.all([
    sb.from('financeiro_cargas').select('criado_em, origem, arquivo_nome, registros, observacao').order('criado_em', { ascending: false }).limit(20),
    sb.from('financeiro_lancamentos').select('valor, vencimento').eq('situacao', 'aberto'),
  ]);
  const hoje = new Date().toISOString().slice(0, 10);
  const ab = abertos.data || [];
  const venc = ab.filter((l) => l.vencimento < hoje);
  $('[data-fin-resumo]').innerHTML = cargas.data?.length
    ? `<p class="pt-nota"><strong>${ab.length}</strong> cobranças em aberto (${real(ab.reduce((t, l) => t + Number(l.valor), 0))}), das quais <strong>${venc.length}</strong> vencidas (${real(venc.reduce((t, l) => t + Number(l.valor), 0))}).</p>`
    : '<p class="pt-vazio">Nenhuma carga ainda. Comece pelas cobranças do Condomob.</p>';
  $('[data-fin-cargas]').innerHTML = (cargas.data || []).map((c) => `
    <tr><td>${fmtDataHora(c.criado_em)}</td><td>${ORIGEM[c.origem] || esc(c.origem)}</td><td>${esc(c.arquivo_nome || '')}</td><td>${c.registros}</td><td>${esc(c.observacao || '')}</td></tr>`).join('')
    || '<tr><td colspan="5" class="pt-mudo">Nenhuma carga.</td></tr>';
}

$('[data-fin-condomob]').addEventListener('click', importarCobrancas);
$('[data-fin-retorno]').addEventListener('click', lerRetornoBanco);

function importarCobrancas() {
  const c = abrir(`
    <h2 class="pt-h2">Cobranças do Condomob</h2>
    <p class="pt-nota">No Condomob, abra o relatório <strong>Cobranças Geradas por Período</strong> (todas as cobranças) e exporte em Excel. Envie o arquivo aqui como veio, .xls ou .xlsx; CSV também serve.</p>
    <p class="pt-nota">Cada cobrança é ligada ao sócio pela unidade (matrícula) e atualizada pelo número Doc. Liquidada vira paga; vencida e a vencer ficam em aberto. Um pagamento já confirmado pelo retorno do banco não volta para aberto.</p>
    <label class="pt-campo"><span>Arquivo</span><input type="file" accept=".xls,.xlsx,.csv" data-arquivo /></label>
    <div data-previa></div>
    <div class="pt-acoes"><button class="btn btn--marinho" type="button" data-enviar disabled>Importar</button><button class="btn btn--linha" type="button" data-fechar>Fechar</button></div>`);
  let plano = null;
  $('[data-arquivo]', c).addEventListener('change', async (e) => {
    const arq = e.target.files[0];
    plano = null;
    $('[data-enviar]', c).disabled = true;
    if (!arq) return;
    const prev = $('[data-previa]', c);
    prev.innerHTML = '<p class="pt-nota">Lendo…</p>';
    try {
      const buf = await arq.arrayBuffer();
      let linhas;
      if (ehXlsx(buf)) linhas = await lerXlsx(buf);
      else {
        let t = new TextDecoder('utf-8').decode(buf);
        if (t.includes('�')) t = new TextDecoder('windows-1252').decode(buf);
        if (/^\s*<|\u0000/.test(t.slice(0, 512)) || buf.byteLength > 8 && new Uint8Array(buf)[0] === 0xd0) {
          throw new Error('Este arquivo está no formato antigo do Excel. Abra no Excel e salve como .xlsx ou CSV.');
        }
        const sep = (t.split('\n')[3] || t).split(';').length > (t.split('\n')[3] || t).split(',').length ? ';' : ',';
        linhas = t.split(/\r?\n/).map((l) => l.split(sep).map((x) => x.replace(/^"|"$/g, '')));
      }
      const lido = lerCobrancas(linhas);
      if (lido.erro) { prev.innerHTML = `<p class="pt-erro">${esc(lido.erro)}</p>`; return; }
      const { data: ss, error } = await sb.from('socios').select('id, matricula');
      if (error) throw new Error('Não consegui ler os sócios.');
      const porMat = Object.fromEntries(ss.map((x) => [x.matricula, x.id]));
      const semSocio = lido.itens.filter((i) => !porMat[i.unidade]);
      const itens = lido.itens.filter((i) => porMat[i.unidade]);
      const atuais = {};
      for (const p of partes(itens.map((i) => i.doc))) {
        const { data } = await sb.from('financeiro_lancamentos').select('doc, situacao, banco_em').in('doc', p);
        (data || []).forEach((l) => { atuais[l.doc] = l; });
      }
      const mantidos = [];
      const registros = itens.map((i) => {
        const a = atuais[i.doc];
        let situacao = i.situacao;
        if (a?.situacao === 'pago' && a.banco_em && situacao === 'aberto') { situacao = 'pago'; mantidos.push(i); }
        return {
          socio_id: porMat[i.unidade], doc: i.doc, nosso_numero: i.nosso_numero, tipo: i.tipo, competencia: i.competencia,
          descricao: i.descricao, vencimento: i.vencimento, valor: i.valor, situacao, status_condomob: i.status, atualizado_em: new Date().toISOString(),
        };
      });
      const hoje = new Date().toISOString().slice(0, 10);
      const ab = registros.filter((r) => r.situacao === 'aberto');
      const venc = ab.filter((r) => r.vencimento < hoje);
      const novos = registros.filter((r) => !atuais[r.doc]).length;
      plano = { registros, arquivo: arq.name, periodo: lido.periodo, semSocio: semSocio.length };
      const soma = lido.itens.reduce((t, i) => t + i.valor, 0);
      prev.innerHTML = `
        <p class="pt-nota">${lido.periodo ? `<strong>${esc(lido.periodo)}</strong> · ` : ''}${lido.itens.length} cobranças lidas, ${real(soma)}${lido.total != null ? (Math.abs(lido.total - soma) < 0.01 ? ' (confere com o total do relatório)' : ` <strong>(o relatório diz ${real(lido.total)})</strong>`) : ''}.</p>
        <p class="pt-nota"><strong>${registros.length}</strong> prontas: ${novos} novas e ${registros.length - novos} atualizadas · ${registros.length - ab.length} pagas · ${ab.length} em aberto, ${venc.length} vencidas (${real(venc.reduce((t, r) => t + r.valor, 0))}).</p>
        ${semSocio.length ? `<p class="pt-nota">${semSocio.length} sem sócio no portal (ficam de fora): ${semSocio.slice(0, 10).map((i) => `unidade ${esc(i.unidade)} (${esc(i.pagador)})`).join(', ')}${semSocio.length > 10 ? '…' : ''}.</p>` : ''}
        ${mantidos.length ? `<p class="pt-nota">${mantidos.length} continuam pagas porque o banco já confirmou o pagamento, embora o Condomob ainda as mostre em aberto: ${mantidos.slice(0, 10).map((i) => `unidade ${esc(i.unidade)} Doc ${esc(i.doc)}`).join(', ')}.</p>` : ''}
        ${lido.erros.length ? `<ul class="pt-problemas">${lido.erros.slice(0, 50).map((r) => `<li>${esc(r)}</li>`).join('')}</ul>` : ''}`;
      $('[data-enviar]', c).disabled = !registros.length;
    } catch (err) {
      prev.innerHTML = `<p class="pt-erro">${esc(err.message || 'Não consegui ler o arquivo.')}</p>`;
    }
  });
  $('[data-enviar]', c).addEventListener('click', async (e) => {
    if (!plano) return;
    await ocupado(e.target, async () => {
      const prev = $('[data-previa]', c);
      const { data: carga, error } = await sb.from('financeiro_cargas').insert({
        origem: 'condomob_planilha', arquivo_nome: plano.arquivo, registros: plano.registros.length, criado_por: eu.user_id,
        observacao: plano.periodo || null, detalhe: { sem_socio: plano.semSocio },
      }).select('id').single();
      if (error) { prev.innerHTML = `<p class="pt-erro">Não foi possível registrar a carga.</p>`; return; }
      let ok = 0;
      const falhas = [];
      for (const p of partes(plano.registros)) {
        const lote = p.map((r) => ({ ...r, carga_id: carga.id }));
        const r = await sb.from('financeiro_lancamentos').upsert(lote, { onConflict: 'doc' });
        if (!r.error) { ok += lote.length; continue; }
        for (const l of lote) {
          const r1 = await sb.from('financeiro_lancamentos').upsert(l, { onConflict: 'doc' });
          if (r1.error) falhas.push(`Doc ${l.doc}: não gravou (${r1.error.message}).`); else ok++;
        }
      }
      await sb.rpc('registrar', { p_acao: 'importacao_financeiro', p_detalhe: { carga: carga.id, gravados: ok, falhas: falhas.length } });
      prev.innerHTML = `<p class="pt-nota"><strong>${ok}</strong> cobranças gravadas. Os sócios já veem a situação no portal.</p>${falhas.length ? `<ul class="pt-problemas">${falhas.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}`;
      e.target.disabled = true;
      plano = null;
      carregaFinanceiro();
    });
  });
}

function lerRetornoBanco() {
  const c = abrir(`
    <h2 class="pt-h2">Retorno do banco</h2>
    <p class="pt-nota">Envie o arquivo de retorno da cobrança do Itaú (CNAB 400, extensão .RET). O portal só lê: marca como paga a cobrança liquidada, com data e valor, e anota baixas. Não envia nada ao banco nem ao Condomob.</p>
    <label class="pt-campo"><span>Arquivo de retorno</span><input type="file" accept=".ret,.RET,.txt" data-arquivo /></label>
    <div data-previa></div>
    <div class="pt-acoes"><button class="btn btn--marinho" type="button" data-enviar disabled>Confirmar</button><button class="btn btn--linha" type="button" data-fechar>Fechar</button></div>`);
  let plano = null;
  $('[data-arquivo]', c).addEventListener('change', async (e) => {
    const arq = e.target.files[0];
    plano = null;
    $('[data-enviar]', c).disabled = true;
    if (!arq) return;
    const prev = $('[data-previa]', c);
    const lido = lerRetorno(new TextDecoder('windows-1252').decode(await arq.arrayBuffer()));
    if (lido.erro) { prev.innerHTML = `<p class="pt-erro">${esc(lido.erro)}</p>`; return; }
    const achados = {};
    for (const p of partes(lido.registros.map((r) => r.nosso_numero))) {
      const { data } = await sb.from('financeiro_lancamentos').select('id, nosso_numero, situacao, descricao, valor, socios(matricula, nome)').in('nosso_numero', p);
      (data || []).forEach((l) => { achados[l.nosso_numero] = l; });
    }
    const usar = lido.registros.filter((r) => achados[r.nosso_numero]);
    const fora = lido.registros.filter((r) => !achados[r.nosso_numero]);
    const pagos = usar.filter((r) => PAGOU.has(r.ocorrencia));
    plano = { usar, achados, arquivo: arq.name, data: lido.data, fora: fora.length };
    const li = (r) => {
      const l = achados[r.nosso_numero];
      return `<li><strong>${esc(r.nome_ocorrencia)}</strong> · nosso número ${esc(r.nosso_numero)} · ${l ? `unidade ${esc(l.socios?.matricula)} ${esc(l.socios?.nome)}` : esc(r.nome)} · ${real(r.valor)}${r.pago != null ? ` · pago ${real(r.pago)} em ${fmtData(r.data)}` : ''}</li>`;
    };
    prev.innerHTML = `
      <p class="pt-nota">${lido.banco}, arquivo de ${fmtData(lido.data)}: ${lido.registros.length} registros · <strong>${pagos.length}</strong> pagamentos a confirmar · ${usar.length - pagos.length} outras ocorrências.</p>
      ${usar.length ? `<ul class="pt-lista-fin">${usar.map(li).join('')}</ul>` : ''}
      ${fora.length ? `<p class="pt-nota">${fora.length} não estão nas cobranças importadas do Condomob e ficam de fora:</p><ul class="pt-lista-fin pt-mudo">${fora.map(li).join('')}</ul>` : ''}
      ${lido.erros.length ? `<ul class="pt-problemas">${lido.erros.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}`;
    $('[data-enviar]', c).disabled = !usar.length;
  });
  $('[data-enviar]', c).addEventListener('click', async (e) => {
    if (!plano) return;
    await ocupado(e.target, async () => {
      const prev = $('[data-previa]', c);
      const { data: carga, error } = await sb.from('financeiro_cargas').insert({
        origem: 'retorno_bancario', arquivo_nome: plano.arquivo, registros: plano.usar.length, criado_por: eu.user_id,
        observacao: `Itaú, ${fmtData(plano.data)}`, detalhe: { fora: plano.fora },
      }).select('id').single();
      if (error) { prev.innerHTML = '<p class="pt-erro">Não foi possível registrar a carga.</p>'; return; }
      let ok = 0;
      const falhas = [];
      for (const r of plano.usar) {
        const l = plano.achados[r.nosso_numero];
        const mud = { banco_ocorrencia: `${r.ocorrencia} ${r.nome_ocorrencia}`, banco_em: r.data, carga_id: carga.id, atualizado_em: new Date().toISOString() };
        if (PAGOU.has(r.ocorrencia)) Object.assign(mud, { situacao: 'pago', pago_em: r.data, valor_pago: r.pago });
        const { error: er } = await sb.from('financeiro_lancamentos').update(mud).eq('id', l.id);
        if (er) falhas.push(`Nosso número ${r.nosso_numero}: não gravou.`); else ok++;
      }
      await sb.rpc('registrar', { p_acao: 'retorno_bancario', p_detalhe: { carga: carga.id, gravados: ok, falhas: falhas.length } });
      prev.innerHTML = `<p class="pt-nota"><strong>${ok}</strong> registros conferidos e gravados.</p>${falhas.length ? `<ul class="pt-problemas">${falhas.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}`;
      e.target.disabled = true;
      plano = null;
      carregaFinanceiro();
    });
  });
}

// ---------------------------------------------------------------- reservas
const STATUS_RES = { pendente: 'Aguardando', confirmada: 'Confirmada', recusada: 'Recusada', cancelada: 'Cancelada' };
const SELO_RES = { pendente: 'pendente', confirmada: 'regular', recusada: 'suspenso', cancelada: 'desligado' };
const hojeSP = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
let reservasLista = [];

async function contaPendentes() {
  const { count } = await sb.from('reservas').select('id', { count: 'exact', head: true }).eq('status', 'pendente').gte('data', hojeSP());
  const b = $('[data-cont-res]');
  b.textContent = count || '';
  b.hidden = !count;
}

$('[data-res-filtro]').addEventListener('change', carregaReservas);
async function carregaReservas() {
  const filtro = $('[data-res-filtro]').value;
  let q = sb.from('reservas').select('*, espacos(nome), socios(matricula, nome, celular, whatsapp)');
  if (filtro === 'pendente') q = q.eq('status', 'pendente').gte('data', hojeSP()).order('data');
  else if (filtro === 'futuras') q = q.eq('status', 'confirmada').gte('data', hojeSP()).order('data');
  else q = q.order('data', { ascending: false });
  const { data, error } = await q.limit(300);
  const alvo = $('[data-res-lista]');
  if (error) { alvo.innerHTML = '<tr><td colspan="6" class="pt-mudo">Não foi possível carregar as reservas.</td></tr>'; return; }
  reservasLista = data || [];
  alvo.innerHTML = reservasLista.map((r) => `
    <tr>
      <td>${fmtData(r.data)}<br><span class="pt-mudo">${esc(r.turno)}</span></td>
      <td>${esc(r.espacos?.nome || '')}<br><span class="pt-mudo">${esc(r.protocolo)}</span></td>
      <td>${esc(r.socios?.nome || '')}<br><span class="pt-mudo">Matrícula ${esc(r.socios?.matricula || '')}</span></td>
      <td>${r.convidados ?? '—'}</td>
      <td><span class="pt-selo" data-s="${SELO_RES[r.status]}">${STATUS_RES[r.status]}</span></td>
      <td class="pt-acoes-l"><button class="pt-link pt-link--botao" data-reserva="${r.id}">${r.status === 'pendente' ? 'Responder' : 'Ver'}</button></td>
    </tr>`).join('') || `<tr><td colspan="6" class="pt-mudo">${filtro === 'pendente' ? 'Nenhum pedido aguardando resposta.' : 'Nenhuma reserva.'}</td></tr>`;
  contaPendentes();
}

$('[data-res-lista]').addEventListener('click', (e) => {
  const b = e.target.closest('[data-reserva]');
  if (b) responderReserva(reservasLista.find((r) => r.id === b.dataset.reserva));
});

function responderReserva(r) {
  const tel = digitos(r.socios?.whatsapp || r.socios?.celular || '');
  const ativa = ['pendente', 'confirmada'].includes(r.status) && r.data >= hojeSP();
  const c = abrir(`
    <h2 class="pt-h2">Reserva ${esc(r.protocolo)}</h2>
    <dl class="pt-dados">
      <div><dt>Espaço</dt><dd>${esc(r.espacos?.nome || '')}</dd></div>
      <div><dt>Data</dt><dd>${fmtData(r.data)} · ${esc(r.turno)}</dd></div>
      <div><dt>Sócio</dt><dd>${esc(r.socios?.nome || '')} · matrícula ${esc(r.socios?.matricula || '')}</dd></div>
      <div><dt>Pessoas</dt><dd>${r.convidados ?? 'Não informado'}</dd></div>
      <div><dt>Pedido em</dt><dd>${fmtDataHora(r.criado_em)}</dd></div>
      <div><dt>Situação</dt><dd><span class="pt-selo" data-s="${SELO_RES[r.status]}">${STATUS_RES[r.status]}</span>${r.decidido_em ? ` <span class="pt-mudo">em ${fmtDataHora(r.decidido_em)}</span>` : ''}</dd></div>
    </dl>
    ${r.observacao ? `<p class="pt-nota"><strong>Observação do sócio:</strong> ${esc(r.observacao)}</p>` : ''}
    ${ativa ? `<label class="pt-campo"><span>Resposta ao sócio (aparece no portal)</span><textarea rows="3" maxlength="1000" data-resposta>${esc(r.resposta || '')}</textarea></label>` : r.resposta ? `<p class="pt-nota"><strong>Resposta:</strong> ${esc(r.resposta)}</p>` : ''}
    <p class="pt-erro" role="alert" data-erro hidden></p>
    <div class="pt-acoes">
      ${r.status === 'pendente' && ativa ? '<button class="btn btn--marinho" type="button" data-decide="confirmada">Confirmar</button><button class="btn btn--linha" type="button" data-decide="recusada">Recusar</button>' : ''}
      ${r.status === 'confirmada' && ativa ? '<button class="btn btn--linha" type="button" data-decide="cancelada">Cancelar reserva</button>' : ''}
      ${tel.length >= 10 ? `<a class="btn btn--linha" href="https://wa.me/55${tel}" target="_blank" rel="noopener">WhatsApp do sócio</a>` : ''}
      <button class="btn btn--linha" type="button" data-fechar>Fechar</button>
    </div>`);
  $$('[data-decide]', c).forEach((b) => b.addEventListener('click', async () => {
    const status = b.dataset.decide;
    const resposta = $('[data-resposta]', c)?.value.trim() || null;
    if (status !== 'confirmada' && !resposta) return erro(c, 'Escreva o motivo na resposta ao sócio.');
    await ocupado(b, async () => {
      const { error } = await sb.from('reservas').update({ status, resposta, decidido_por: eu.user_id, decidido_em: new Date().toISOString(), atualizado_em: new Date().toISOString() }).eq('id', r.id);
      if (error) return erro(c, 'Não foi possível gravar. Tente de novo.');
      dlg.close();
      carregaReservas();
    });
  }));
}

$('[data-espacos]').addEventListener('click', listaEspacos);
async function listaEspacos() {
  const { data } = await sb.from('espacos').select('*').order('ordem').order('nome');
  const c = abrir(`
    <h2 class="pt-h2">Espaços para reserva</h2>
    <p class="pt-nota">Só aparecem no portal os espaços ativos. Os horários, a antecedência e as regras ficam a critério do clube.</p>
    ${data?.length ? `<ul class="pt-res">${data.map((e) => `
      <li><div class="pt-res__l"><strong>${esc(e.nome)}</strong><small>${e.turnos.map(esc).join(' · ')}${e.capacidade ? ` · até ${e.capacidade} pessoas` : ''}</small></div>
      <div class="pt-res__d"><span class="pt-selo" data-s="${e.ativo ? 'regular' : 'desligado'}">${e.ativo ? 'Ativo' : 'Fora do portal'}</span><button class="pt-link pt-link--botao" type="button" data-espaco="${e.id}">Editar</button></div></li>`).join('')}</ul>`
      : '<p class="pt-vazio">Nenhum espaço cadastrado.</p>'}
    <div class="pt-acoes"><button class="btn btn--marinho" type="button" data-novo-espaco>Novo espaço</button><button class="btn btn--linha" type="button" data-fechar>Fechar</button></div>`);
  $('[data-novo-espaco]', c).addEventListener('click', () => editaEspaco(null));
  $$('[data-espaco]', c).forEach((b) => b.addEventListener('click', () => editaEspaco(data.find((e) => e.id === b.dataset.espaco))));
}

function editaEspaco(e) {
  const c = abrir(`
    <h2 class="pt-h2">${e ? 'Editar espaço' : 'Novo espaço'}</h2>
    <form class="pt-form" data-form="espaco" novalidate>
      <label class="pt-campo"><span>Nome</span><input name="nome" maxlength="80" required value="${esc(e?.nome || '')}" /></label>
      <label class="pt-campo"><span>Descrição (opcional)</span><input name="descricao" maxlength="300" value="${esc(e?.descricao || '')}" /></label>
      <label class="pt-campo"><span>Horários que o sócio pode escolher</span><input name="turnos" required value="${esc((e?.turnos || ['Dia inteiro']).join(', '))}" /><small>Separe por vírgula. Ex.: Dia inteiro · ou Manhã, Tarde, Noite · ou 18h às 23h.</small></label>
      <div class="pt-linha">
        <label class="pt-campo"><span>Capacidade (pessoas)</span><input name="capacidade" type="number" min="1" inputmode="numeric" value="${e?.capacidade ?? ''}" /></label>
        <label class="pt-campo"><span>Reservas ativas por sócio</span><input name="limite_ativas" type="number" min="1" inputmode="numeric" value="${e?.limite_ativas ?? ''}" /><small>Vazio: sem limite.</small></label>
      </div>
      <div class="pt-linha">
        <label class="pt-campo"><span>Antecedência mínima (dias)</span><input name="antecedencia_min_dias" type="number" min="0" max="365" inputmode="numeric" required value="${e?.antecedencia_min_dias ?? 1}" /></label>
        <label class="pt-campo"><span>Até quantos dias à frente</span><input name="antecedencia_max_dias" type="number" min="1" max="730" inputmode="numeric" required value="${e?.antecedencia_max_dias ?? 60}" /></label>
      </div>
      <label class="pt-campo"><span>Regras de uso (aparecem para o sócio)</span><textarea name="regras" rows="5" maxlength="3000">${esc(e?.regras || '')}</textarea></label>
      <div class="pt-linha">
        <label class="pt-campo"><span>Ordem na lista</span><input name="ordem" type="number" inputmode="numeric" value="${e?.ordem ?? 0}" /></label>
        <label class="pt-check"><input type="checkbox" name="ativo" ${e?.ativo === false ? '' : 'checked'} /> Aberto para reserva no portal</label>
      </div>
      <p class="pt-erro" role="alert" data-erro hidden></p>
      <div class="pt-acoes"><button class="btn btn--marinho" type="submit">Salvar</button><button class="btn btn--linha" type="button" data-voltar>Voltar</button></div>
    </form>`);
  const f = $('[data-form="espaco"]', c);
  $('[data-voltar]', c).addEventListener('click', listaEspacos);
  f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const num = (k) => (f[k].value === '' ? null : Number(f[k].value));
    const turnos = [...new Set(f.turnos.value.split(',').map((t) => t.trim()).filter(Boolean))];
    const reg = {
      nome: f.nome.value.trim(), descricao: f.descricao.value.trim() || null, regras: f.regras.value.trim() || null, turnos,
      capacidade: num('capacidade'), limite_ativas: num('limite_ativas'), antecedencia_min_dias: num('antecedencia_min_dias') ?? 0,
      antecedencia_max_dias: num('antecedencia_max_dias') ?? 60, ordem: num('ordem') ?? 0, ativo: f.ativo.checked, atualizado_em: new Date().toISOString(),
    };
    if (reg.nome.length < 2) return erro(f, 'Dê um nome ao espaço.');
    if (!turnos.length || turnos.length > 8 || turnos.some((t) => t.length > 40)) return erro(f, 'Informe de 1 a 8 horários, separados por vírgula.');
    if (reg.antecedencia_max_dias < reg.antecedencia_min_dias) return erro(f, 'O prazo máximo tem de ser maior que a antecedência mínima.');
    if ((reg.capacidade != null && reg.capacidade < 1) || (reg.limite_ativas != null && reg.limite_ativas < 1)) return erro(f, 'Capacidade e limite, quando preenchidos, começam em 1.');
    erro(f);
    await ocupado($('[type=submit]', f), async () => {
      const r = e ? await sb.from('espacos').update(reg).eq('id', e.id) : await sb.from('espacos').insert(reg);
      if (r.error) return erro(f, 'Não foi possível salvar. Confira os campos.');
      listaEspacos();
    });
  });
}

// ---------------------------------------------------------------- comunicados
const fCom = $('[data-form="comunicado"]');
fCom.addEventListener('submit', async (e) => {
  e.preventDefault();
  const titulo = fCom.titulo.value.trim();
  const corpo = fCom.corpo.value.trim();
  if (!titulo || !corpo) return erro(fCom, 'Preencha o título e o texto.');
  erro(fCom);
  await ocupado($('[type=submit]', fCom), async () => {
    const pub = fCom.publicado.checked;
    const { error } = await sb.from('comunicados').insert({
      titulo, corpo, resumo: fCom.resumo.value.trim() || null, tipo: fCom.tipo.value,
      fixado: fCom.fixado.checked, publicado: pub, publicado_em: pub ? new Date().toISOString() : null, autor: eu.user_id,
    });
    if (error) return erro(fCom, 'Não foi possível salvar.');
    fCom.reset();
    fCom.publicado.checked = true;
    carregaComunicados();
  });
});

async function carregaComunicados() {
  const { data = [] } = await sb.from('comunicados').select('*').order('criado_em', { ascending: false }).limit(50);
  const alvo = $('[data-comunicados]');
  if (!data?.length) { alvo.innerHTML = '<p class="pt-vazio">Nenhum comunicado ainda.</p>'; return; }
  alvo.innerHTML = `<ul class="pt-com pt-com--eq">${data.map((c) => `
    <li>
      <div>
        <span class="pt-com__m">${c.publicado ? `Publicado em ${fmtData(c.publicado_em)}` : 'Rascunho'}${c.fixado ? ' · Fixado' : ''} · ${esc(c.tipo)}</span>
        <strong>${esc(c.titulo)}</strong>
        ${c.resumo ? `<span class="pt-com__r">${esc(c.resumo)}</span>` : ''}
      </div>
      <div class="pt-acoes-l">
        <button class="pt-link pt-link--botao" data-pub="${c.id}" data-v="${c.publicado ? 0 : 1}">${c.publicado ? 'Despublicar' : 'Publicar'}</button>
        <button class="pt-link pt-link--botao pt-perigo" data-del="${c.id}">Excluir</button>
      </div>
    </li>`).join('')}</ul>`;
}
$('[data-comunicados]').addEventListener('click', async (e) => {
  const p = e.target.closest('[data-pub]');
  const d = e.target.closest('[data-del]');
  if (p) {
    const pub = p.dataset.v === '1';
    await sb.from('comunicados').update({ publicado: pub, ...(pub ? { publicado_em: new Date().toISOString() } : {}) }).eq('id', p.dataset.pub);
    carregaComunicados();
  }
  if (d && confirm('Excluir este comunicado?')) {
    await sb.from('comunicados').delete().eq('id', d.dataset.del);
    carregaComunicados();
  }
});

// ---------------------------------------------------------------- equipe (admin)
const fConv = $('[data-form="convite"]');
fConv.addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = fConv.email.value.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return erro(fConv, 'E-mail inválido.');
  erro(fConv);
  await ocupado($('[type=submit]', fConv), async () => {
    const { error } = await sb.from('equipe_convites').insert({ email, papel: fConv.papel.value });
    if (error && !/duplicate|unique/i.test(error.message)) return erro(fConv, 'Não foi possível convidar.');
    await codigoEquipe(email);
    fConv.reset();
    carregaEquipe();
  });
});

async function codigoEquipe(email) {
  try {
    const r = await acesso('gerar-codigo', { email }, await token());
    abrir(`
      <h2 class="pt-h2">Código da equipe</h2>
      <p class="pt-nota">${esc(email)}</p>
      <p class="pt-codigo">${esc(r.codigo)}</p>
      <p class="pt-nota">Vale até ${fmtDataHora(r.expira_em)}, uma vez só. A pessoa abre ${esc(location.origin)}/secretaria/, toca em “Primeiro acesso” e cria a senha.</p>
      <div class="pt-acoes"><button class="btn btn--linha" type="button" data-fechar>Fechar</button></div>`);
  } catch (x) { alert(x.message); }
}

async function carregaEquipe() {
  if (eu.papel !== 'admin') return;
  const [{ data: conv = [] }, { data: perf = [] }] = await Promise.all([
    sb.from('equipe_convites').select('*').order('email'),
    sb.from('perfis').select('user_id, nome, email, papel, ativo').neq('papel', 'socio').order('nome'),
  ]);
  const porEmail = Object.fromEntries((perf || []).map((p) => [p.email, p]));
  $('[data-equipe]').innerHTML = `<div class="pt-tabela"><table>
    <thead><tr><th>E-mail</th><th>Nome</th><th>Papel</th><th>Situação</th><th><span class="sr">Ações</span></th></tr></thead>
    <tbody>${(conv || []).map((c) => {
      const p = porEmail[c.email];
      return `<tr>
        <td>${esc(c.email)}</td><td>${esc(p?.nome || '')}</td><td>${c.papel === 'admin' ? 'Administrador' : 'Secretaria'}</td>
        <td>${p ? (p.ativo ? 'Ativo' : '<span class="pt-mudo">Bloqueado</span>') : '<span class="pt-mudo">Aguardando ativação</span>'}</td>
        <td class="pt-acoes-l">
          <button class="pt-link pt-link--botao" data-cod-eq="${esc(c.email)}">Novo código</button>
          ${p && p.user_id !== eu.user_id ? `<button class="pt-link pt-link--botao ${p.ativo ? 'pt-perigo' : ''}" data-ativo="${p.user_id}" data-v="${p.ativo ? 0 : 1}">${p.ativo ? 'Bloquear' : 'Desbloquear'}</button>` : ''}
        </td></tr>`;
    }).join('')}</tbody></table></div>`;
}
$('[data-equipe]').addEventListener('click', async (e) => {
  const c = e.target.closest('[data-cod-eq]');
  const a = e.target.closest('[data-ativo]');
  if (c) codigoEquipe(c.dataset.codEq);
  if (a) {
    await sb.from('perfis').update({ ativo: a.dataset.v === '1' }).eq('user_id', a.dataset.ativo);
    await sb.rpc('registrar', { p_acao: a.dataset.v === '1' ? 'equipe_desbloqueada' : 'equipe_bloqueada', p_detalhe: { user_id: a.dataset.ativo } });
    carregaEquipe();
  }
});

// ---------------------------------------------------------------- registro
const ACOES = {
  login: 'Entrou no portal', primeiro_acesso: 'Primeiro acesso', senha_redefinida: 'Trocou a senha',
  codigo_gerado: 'Código de acesso gerado', codigo_equipe_gerado: 'Código da equipe gerado',
  equipe_ativada: 'Equipe ativou acesso', equipe_senha_redefinida: 'Equipe trocou a senha',
  equipe_bloqueada: 'Equipe bloqueada', equipe_desbloqueada: 'Equipe desbloqueada',
  socios_insert: 'Sócio incluído', socios_update: 'Cadastro alterado', socios_delete: 'Sócio excluído',
  dependentes_insert: 'Dependente incluído', dependentes_update: 'Dependente alterado', dependentes_delete: 'Dependente excluído',
  comunicados_insert: 'Comunicado criado', comunicados_update: 'Comunicado alterado', comunicados_delete: 'Comunicado excluído',
  importacao_socios: 'Planilha de sócios importada',
};
async function carregaRegistro() {
  const { data: logs = [] } = await sb.from('logs').select('*').order('criado_em', { ascending: false }).limit(100);
  const ids = [...new Set((logs || []).map((l) => l.user_id).filter(Boolean))];
  const { data: perf = [] } = ids.length ? await sb.from('perfis').select('user_id, nome').in('user_id', ids) : { data: [] };
  const nome = Object.fromEntries((perf || []).map((p) => [p.user_id, p.nome]));
  const socio = Object.fromEntries(socios.map((s) => [s.id, s.nome]));
  const campos = (d) => {
    const c = d?.campos ? Object.keys(d.campos).filter((k) => !['id', 'user_id'].includes(k)) : [];
    return c.length && c.length < 8 ? ` <span class="pt-mudo">(${c.join(', ')})</span>` : '';
  };
  $('[data-registro]').innerHTML = (logs || []).map((l) => `
    <tr>
      <td class="pt-num">${fmtDataHora(l.criado_em)}</td>
      <td>${esc(ACOES[l.acao] || l.acao)}${l.acao.endsWith('_update') ? campos(l.detalhe) : ''}${l.detalhe?.titulo ? ` · ${esc(l.detalhe.titulo)}` : ''}</td>
      <td>${esc(nome[l.user_id] || (l.user_id ? 'Sócio' : 'Sistema'))}</td>
      <td>${esc(socio[l.socio_id] || l.detalhe?.nome || '')}</td>
    </tr>`).join('') || '<tr><td colspan="4" class="pt-mudo">Nada registrado ainda.</td></tr>';
}

// ---------------------------------------------------------------- início
sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT') tela('entrar'); });
iniciar().catch(() => tela('entrar'));

