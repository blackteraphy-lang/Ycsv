// Leitura da planilha de sócios e normalização de um cadastro.
// Aceita a exportação "Cadastro de Unidades" do Condomob salva em CSV (cabeçalho na 4ª linha)
// ou uma planilha simples com as colunas de COLUNAS.
import { digitos, cpfValido } from './sb.js';

export const CATEGORIAS = ['Proprietário', 'Proprietário (casa)', 'Contribuinte', 'Família', 'Remido', 'Temporário', 'Proponente'];
export const COLUNAS = ['matricula', 'nome', 'cpf', 'categoria', 'situacao', 'email', 'celular', 'whatsapp', 'telefone', 'nascimento', 'estado_civil', 'endereco', 'numero', 'complemento', 'bairro', 'cidade', 'uf', 'cep'];
const OBRIGATORIAS = ['matricula', 'nome', 'cpf'];

const chave = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
// Nomes de coluna aceitos (os do Condomob incluídos). Vale a primeira coluna que bater.
const SINONIMOS = {
  matricula: ['matricula', 'mat', 'n_matricula', 'numero_matricula', 'titulo', 'unidade'],
  nome: ['nome', 'nome_completo', 'socio', 'associado', 'titular', 'proprietario'],
  cpf: ['cpf', 'cpf_titular', 'cpf_cnpj', 'documento'],
  categoria: ['categoria', 'tipo', 'tipo_socio', 'grupo'],
  situacao: ['situacao', 'status'],
  bloqueado: ['bloqueado'],
  email: ['email', 'e_mail', 'email_s'],
  celular: ['celular', 'cel', 'telefone_celular', 'fone_1'],
  whatsapp: ['whatsapp', 'whats', 'zap'],
  telefone: ['telefone', 'fone', 'tel', 'telefone_fixo', 'fone_2'],
  nascimento: ['nascimento', 'data_nascimento', 'data_de_nascimento', 'dt_nascimento'],
  estado_civil: ['estado_civil'],
  endereco: ['endereco', 'logradouro', 'endereco_residencial'],
  numero: ['numero', 'n'],
  complemento: ['complemento'],
  bairro: ['bairro'],
  cidade: ['cidade', 'municipio'],
  uf: ['uf', 'estado'],
  cep: ['cep'],
};
const colunaDe = (titulo) => Object.keys(SINONIMOS).find((col) => SINONIMOS[col].includes(chave(titulo))) || null;

function separaLinhas(txt, sep) {
  const linhas = [];
  let campo = '', linha = [], aspas = false;
  for (let i = 0; i < txt.length; i++) {
    const ch = txt[i];
    if (aspas) {
      if (ch === '"' && txt[i + 1] === '"') { campo += '"'; i++; }
      else if (ch === '"') aspas = false;
      else campo += ch;
    } else if (ch === '"') aspas = true;
    else if (ch === sep) { linha.push(campo); campo = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && txt[i + 1] === '\n') i++;
      linha.push(campo); campo = '';
      if (linha.some((c) => c.trim())) linhas.push(linha);
      linha = [];
    } else campo += ch;
  }
  linha.push(campo);
  if (linha.some((c) => c.trim())) linhas.push(linha);
  return linhas;
}

export function lerCsv(txt) {
  txt = txt.replace(/^﻿/, '').replace(/ /g, ' ');
  const amostra = txt.split(/\r?\n/).slice(0, 10).join('\n');
  const sep = (amostra.match(/;/g) || []).length >= (amostra.match(/,/g) || []).length ? ';' : ',';
  const todas = separaLinhas(txt, sep);
  // O cabeçalho é a primeira linha (entre as 10 primeiras) que tem matrícula/unidade, nome e CPF.
  let ci = todas.slice(0, 10).findIndex((l) => {
    const cols = l.map(colunaDe);
    return OBRIGATORIAS.every((c) => cols.includes(c));
  });
  if (ci < 0) ci = 0;
  const cab = todas[ci] || [];
  const mapa = cab.map(colunaDe);
  const faltam = OBRIGATORIAS.filter((c) => !mapa.includes(c));
  const linhas = todas.slice(ci + 1).map((l) => {
    const o = {};
    mapa.forEach((col, i) => { if (col && o[col] == null) o[col] = (l[i] ?? '').trim(); });
    return o;
  });
  return { linhas, faltam, linhaCabecalho: ci + 1 };
}

// Grupo do Condomob (ou categoria digitada) → categoria e situação do portal.
const GRUPOS = {
  socio_proprietario: ['Proprietário'], proprietario: ['Proprietário'],
  socios_proprietarios_casas: ['Proprietário (casa)'], proprietario_casa: ['Proprietário (casa)'],
  socio_contribuinte: ['Contribuinte'], contribuinte: ['Contribuinte'],
  socio_familia: ['Família'], familia: ['Família'],
  socio_remido: ['Remido'], remido: ['Remido'],
  temporario: ['Temporário'], socio_temporario: ['Temporário'],
  proponente: ['Proponente', 'pendente'],
  socios_desligados: [null, 'desligado'], desligado: [null, 'desligado'],
};
const SIT = { regular: 'regular', ativo: 'regular', adimplente: 'regular', pendente: 'pendente', inadimplente: 'pendente', suspenso: 'suspenso', desligado: 'desligado', inativo: 'desligado', cancelado: 'desligado' };

function data(v) {
  v = String(v ?? '').trim();
  if (!v) return null;
  let m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (m) {
    const ano = m[3].length === 2 ? (Number(m[3]) > 30 ? `19${m[3]}` : `20${m[3]}`) : m[3];
    v = `${ano}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  }
  m = v.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return undefined;
  const d = new Date(`${m[1]}-${m[2]}-${m[3]}T12:00:00`);
  return Number.isNaN(d.getTime()) || d.getFullYear() < 1900 || d > new Date() ? undefined : `${m[1]}-${m[2]}-${m[3]}`;
}

const ehCelular = (d) => d.length === 11 && d[2] === '9';
// Matrícula vinda do Excel como número ("12.0") fica "12".
const matricula = (v) => String(v ?? '').trim().replace(/^(\d+)\.0+$/, '$1') || null;

// Devolve { linha, erros, ignorar } pronto para gravar em socios.
export function normalizaSocio(o) {
  const erros = [];
  const t = (k) => (String(o[k] ?? '').replace(/\s+/g, ' ').trim() || null);
  const doc = digitos(o.cpf);
  // CNPJ (ex.: unidade do próprio clube) não é sócio pessoa física.
  if (doc.length === 14) return { linha: null, erros: ['CNPJ: não é sócio pessoa física.'], ignorar: true };

  const g = GRUPOS[chave(o.categoria)];
  const categoriaDigitada = CATEGORIAS.find((c) => chave(c) === chave(o.categoria));
  let categoria = g ? g[0] : categoriaDigitada ?? null;
  let situacao = SIT[chave(o.situacao)] || (g && g[1]) || 'regular';
  if (/^sim$/i.test(String(o.bloqueado ?? '').trim())) situacao = 'desligado';

  // Telefones: celular primeiro; fixo vai para "telefone".
  const fones = [digitos(o.celular), digitos(o.telefone)].filter((f) => f.length >= 10);
  let celular = fones.find(ehCelular) || null;
  let telefone = fones.find((f) => f !== celular) || null;

  // Cidade do Condomob vem como "São Vicente - SP".
  let cidade = t('cidade');
  let uf = t('uf')?.toUpperCase() ?? null;
  const cu = cidade?.match(/^(.*?)\s*[-/]\s*([A-Za-z]{2})$/);
  if (cu) { cidade = cu[1]; uf = uf || cu[2].toUpperCase(); }

  const endereco = [[t('endereco'), t('numero')].filter(Boolean).join(', '), t('complemento')].filter(Boolean).join(' - ') || null;
  const email = (t('email') || '').split(/[;,\s]+/).find(Boolean)?.toLowerCase() || null;

  const linha = {
    matricula: matricula(o.matricula),
    nome: t('nome')?.replace(/\s+/g, ' '),
    cpf: doc.padStart(11, '0'),
    categoria,
    situacao,
    email,
    celular,
    whatsapp: digitos(o.whatsapp) || null,
    telefone,
    nascimento: data(o.nascimento),
    estado_civil: t('estado_civil'),
    endereco,
    bairro: t('bairro'),
    cidade,
    uf,
    cep: digitos(o.cep) || null,
  };
  if ('categoria' in o && chave(o.categoria) && !g && !categoriaDigitada) erros.push(`Categoria/grupo “${o.categoria}” não reconhecido (use ${CATEGORIAS.join(', ')}).`);
  if (!linha.categoria && situacao !== 'desligado' && !erros.length) erros.push('Falta a categoria.');
  if (!linha.matricula) erros.push('Falta a matrícula.');
  if (!linha.nome) erros.push('Falta o nome.');
  if (!doc) erros.push('Falta o CPF.');
  else if (!cpfValido(linha.cpf)) erros.push(`CPF inválido (${o.cpf}).`);
  if (!SIT[chave(o.situacao)] && t('situacao') && !g) erros.push(`Situação “${o.situacao}” não reconhecida.`);
  if (linha.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(linha.email)) erros.push('E-mail inválido.');
  if (linha.nascimento === undefined) { erros.push('Data de nascimento inválida (use dd/mm/aaaa).'); linha.nascimento = null; }
  if (linha.uf && !/^[A-Z]{2}$/.test(linha.uf)) erros.push('UF inválida.');
  if (linha.cep && linha.cep.length !== 8) linha.cep = null; // CEP incompleto não impede o cadastro
  return { linha, erros, ignorar: false };
}
