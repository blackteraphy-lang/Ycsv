// Leitura dos arquivos do financeiro. Nada aqui grava: só interpreta.
// 1) "Cobranças Geradas por Período" do Condomob (planilha);
// 2) arquivo de retorno do banco (CNAB 400 do Itaú). O retorno é só leitura: confirma pagamentos, não emite nada.

const semAcento = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const txt = (v) => (v == null ? '' : String(v).replace(/\s+/g, ' ').trim());
const inteiro = (v) => {
  const s = txt(v).replace(/\.0+$/, '');
  return /^\d+$/.test(s) ? String(Number(s)) : s || null;
};

// "10/12/2026" → "2026-12-10"
export function dataBr(v) {
  const m = txt(v).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  const [, d, mes, a] = m.map(Number);
  const dt = new Date(Date.UTC(a, mes - 1, d));
  if (dt.getUTCMonth() !== mes - 1 || dt.getUTCDate() !== d) return null;
  return `${a}-${String(mes).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

// 1.234,56 · 1234.56 · número → 1234.56
export function valorBr(v) {
  if (typeof v === 'number') return Math.round(v * 100) / 100;
  let s = txt(v).replace(/[R$\s]/g, '');
  if (!s) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}

// Status do Condomob → situação no portal.
const STATUS = {
  liquidada: 'pago', paga: 'pago', pago: 'pago', recebida: 'pago',
  vencida: 'aberto', 'a vencer': 'aberto', aberta: 'aberto', 'em aberto': 'aberto', pendente: 'aberto', emitida: 'aberto', gerada: 'aberto',
  cancelada: 'cancelado', cancelado: 'cancelado', estornada: 'cancelado',
};

const CABEC = {
  unidade: 'unidade', pagador: 'pagador', tipo: 'tipo', doc: 'doc', 'n numero': 'nosso_numero', 'nosso numero': 'nosso_numero',
  periodo: 'periodo', vencimento: 'vencimento', status: 'status', valor: 'valor',
};

// linhas: lista de listas (do xlsx ou do CSV). Devolve { itens, erros, periodo, total }.
export function lerCobrancas(linhas) {
  let h = -1;
  let mapa = {};
  for (let i = 0; i < Math.min(linhas.length, 15); i++) {
    const m = {};
    (linhas[i] || []).forEach((c, j) => { const k = CABEC[semAcento(c)]; if (k && !(k in m)) m[k] = j; });
    if ('unidade' in m && 'vencimento' in m && 'valor' in m && 'status' in m) { h = i; mapa = m; break; }
  }
  if (h < 0) return { erro: 'Não achei o cabeçalho (Unidade, Vencimento, Status, Valor). Use o relatório “Cobranças Geradas por Período” do Condomob.' };
  const titulo = linhas.slice(0, h).flat().map(txt).find((s) => /^per[ií]odo:/i.test(s)) || '';
  const itens = [];
  const erros = [];
  let total = null;
  const vistos = new Set();
  for (let i = h + 1; i < linhas.length; i++) {
    const l = linhas[i] || [];
    const g = (k) => (k in mapa ? l[mapa[k]] : null);
    const unidade = inteiro(g('unidade'));
    if (!unidade) continue;
    if (/cobran/i.test(unidade)) { total = valorBr(l.filter((x) => typeof x === 'number').pop()); continue; } // "242 cobrança(s)"
    const n = i + 1;
    const doc = inteiro(g('doc'));
    const status = txt(g('status'));
    const it = {
      unidade, pagador: txt(g('pagador')), tipo: txt(g('tipo')) || null, doc, nosso_numero: inteiro(g('nosso_numero')),
      periodo: txt(g('periodo')) || null, vencimento: dataBr(g('vencimento')), valor: valorBr(g('valor')),
      status, situacao: STATUS[semAcento(status)] || null,
    };
    const e = [];
    if (!doc) e.push('sem número Doc.');
    else if (vistos.has(doc)) e.push(`Doc ${doc} repetido.`);
    if (!it.vencimento) e.push('vencimento inválido.');
    if (it.valor == null || it.valor < 0) e.push('valor inválido.');
    if (!it.situacao) e.push(`status desconhecido (“${status}”).`);
    if (e.length) { erros.push(`Linha ${n} (unidade ${unidade}): ${e.join(' ')}`); continue; }
    vistos.add(doc);
    const pm = it.periodo?.match(/^(\d{1,2})\/(\d{4})$/);
    it.competencia = pm ? `${pm[2]}-${pm[1].padStart(2, '0')}-01` : null;
    it.descricao = [it.tipo ? `Cobrança ${it.tipo.toLowerCase()}` : 'Cobrança', it.periodo].filter(Boolean).join(' ');
    itens.push(it);
  }
  return { itens, erros, periodo: titulo.replace(/^per[ií]odo:\s*/i, ''), total };
}

// ---------------------------------------------------------------- retorno CNAB 400 do Itaú
export const OCORRENCIA_ITAU = {
  '02': 'Entrada confirmada', '03': 'Entrada rejeitada', '04': 'Alteração de dados', '05': 'Alteração de dados (baixa)',
  '06': 'Liquidação', '07': 'Liquidação parcial', '08': 'Liquidação em cartório', '09': 'Baixa simples',
  '10': 'Baixa por ter sido liquidado', '11': 'Em ser', '12': 'Abatimento concedido', '13': 'Abatimento cancelado',
  '14': 'Vencimento alterado', '15': 'Baixa rejeitada', '16': 'Instrução rejeitada', '17': 'Alteração rejeitada',
  '19': 'Protesto confirmado', '20': 'Sustação de protesto', '23': 'Enviado a cartório', '32': 'Baixa por protesto',
};
export const PAGOU = new Set(['06', '08', '10']);

const ddmmaa = (s) => {
  if (!/^\d{6}$/.test(s) || s === '000000') return null;
  const d = s.slice(0, 2), m = s.slice(2, 4), a = s.slice(4, 6);
  return dataBr(`${d}/${m}/20${a}`);
};
const cent = (s) => (/^\d+$/.test(s) ? Number(s) / 100 : 0);

// Devolve { banco, data, registros:[{nosso_numero, doc, ocorrencia, nome_ocorrencia, data, vencimento, valor, pago, credito, nome}] } ou { erro }.
export function lerRetorno(texto) {
  const linhas = texto.split(/\r?\n/).filter((l) => l.trim());
  const h = linhas[0] || '';
  const f = (l, a, b) => l.slice(a - 1, b);
  if (!h.startsWith('02RETORNO') || h.length < 400) return { erro: 'Não parece um arquivo de retorno CNAB 400 (a primeira linha deve começar com “02RETORNO”).' };
  const banco = f(h, 77, 79);
  if (banco !== '341') return { erro: `Este retorno é do banco ${banco}. Por enquanto o portal lê o retorno do Itaú (341).` };
  const registros = [];
  const erros = [];
  linhas.slice(1).forEach((l, i) => {
    if (l[0] !== '1') return;
    if (l.length < 400) return erros.push(`Linha ${i + 2}: tamanho ${l.length}, esperado 400.`);
    const oc = f(l, 109, 110);
    const valor = cent(f(l, 153, 165));
    const juros = cent(f(l, 267, 279));
    const outros = cent(f(l, 280, 292));
    const desc = cent(f(l, 241, 253));
    const abat = cent(f(l, 228, 240));
    registros.push({
      nosso_numero: String(Number(f(l, 63, 70))),
      doc: f(l, 117, 126).trim() || null,
      ocorrencia: oc,
      nome_ocorrencia: OCORRENCIA_ITAU[oc] || `Ocorrência ${oc}`,
      data: ddmmaa(f(l, 111, 116)),
      vencimento: ddmmaa(f(l, 147, 152)),
      valor,
      pago: PAGOU.has(oc) ? Math.round((valor + juros + outros - desc - abat) * 100) / 100 : null,
      credito: ddmmaa(f(l, 296, 301)),
      nome: f(l, 325, 354).trim(),
    });
  });
  return { banco: 'Itaú', data: ddmmaa(f(h, 95, 100)), registros, erros };
}
