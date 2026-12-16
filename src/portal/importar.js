// Leitura da planilha de sócios (CSV do Excel) e normalização de um cadastro.
import { digitos, cpfValido } from './sb.js';

export const CATEGORIAS = ['Proprietário', 'Contribuinte', 'Família', 'Temporário'];
export const COLUNAS = ['matricula', 'nome', 'cpf', 'categoria', 'situacao', 'email', 'celular', 'whatsapp', 'telefone', 'nascimento', 'estado_civil', 'endereco', 'bairro', 'cidade', 'uf', 'cep'];
const OBRIGATORIAS = ['matricula', 'nome', 'cpf', 'categoria'];

const chave = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
// Nomes de coluna aceitos além dos oficiais.
const SINONIMOS = {
  matricula: ['matricula', 'mat', 'n_matricula', 'numero_matricula', 'titulo', 'unidade'],
  nome: ['nome', 'nome_completo', 'socio', 'associado', 'titular'],
  cpf: ['cpf', 'cpf_titular', 'documento'],
  categoria: ['categoria', 'tipo', 'tipo_socio'],
  situacao: ['situacao', 'status'],
  email: ['email', 'e_mail'],
  celular: ['celular', 'cel', 'telefone_celular'],
  whatsapp: ['whatsapp', 'whats', 'zap'],
  telefone: ['telefone', 'fone', 'tel', 'telefone_fixo'],
  nascimento: ['nascimento', 'data_nascimento', 'data_de_nascimento', 'dt_nascimento'],
  estado_civil: ['estado_civil'],
  endereco: ['endereco', 'logradouro', 'endereco_residencial'],
  bairro: ['bairro'],
  cidade: ['cidade', 'municipio'],
  uf: ['uf', 'estado'],
  cep: ['cep'],
};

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
  txt = txt.replace(/^﻿/, '');
  const primeira = txt.split(/\r?\n/, 1)[0];
  const sep = (primeira.match(/;/g) || []).length >= (primeira.match(/,/g) || []).length ? ';' : ',';
  const [cab = [], ...resto] = separaLinhas(txt, sep);
  const mapa = cab.map((c) => {
    const k = chave(c);
    return Object.keys(SINONIMOS).find((col) => SINONIMOS[col].includes(k)) || null;
  });
  const faltam = OBRIGATORIAS.filter((c) => !mapa.includes(c));
  const linhas = resto.map((l) => {
    const o = {};
    mapa.forEach((col, i) => { if (col && o[col] == null) o[col] = (l[i] ?? '').trim(); });
    return o;
  });
  return { linhas, faltam };
}

const categoria = (v) => CATEGORIAS.find((c) => chave(c) === chave(v)) || null;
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

// Devolve { linha, erros } pronto para gravar em socios.
export function normalizaSocio(o) {
  const erros = [];
  const t = (k) => (String(o[k] ?? '').trim() || null);
  const linha = {
    matricula: t('matricula'),
    nome: t('nome')?.replace(/\s+/g, ' '),
    cpf: digitos(o.cpf).padStart(11, '0'),
    categoria: categoria(o.categoria),
    situacao: SIT[chave(o.situacao)] || (o.situacao ? null : 'regular'),
    email: t('email')?.toLowerCase() ?? null,
    celular: digitos(o.celular) || null,
    whatsapp: digitos(o.whatsapp) || null,
    telefone: digitos(o.telefone) || null,
    nascimento: data(o.nascimento),
    estado_civil: t('estado_civil'),
    endereco: t('endereco'),
    bairro: t('bairro'),
    cidade: t('cidade'),
    uf: t('uf')?.toUpperCase() ?? null,
    cep: digitos(o.cep) || null,
  };
  if (!linha.matricula) erros.push('Falta a matrícula.');
  if (!linha.nome) erros.push('Falta o nome.');
  if (!digitos(o.cpf)) erros.push('Falta o CPF.');
  else if (!cpfValido(linha.cpf)) erros.push(`CPF inválido (${o.cpf}).`);
  if (!linha.categoria) erros.push(`Categoria “${o.categoria || ''}” não reconhecida (use ${CATEGORIAS.join(', ')}).`);
  if (!linha.situacao) erros.push(`Situação “${o.situacao}” não reconhecida.`);
  if (linha.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(linha.email)) erros.push('E-mail inválido.');
  if (linha.nascimento === undefined) { erros.push('Data de nascimento inválida (use dd/mm/aaaa).'); linha.nascimento = null; }
  if (linha.uf && !/^[A-Z]{2}$/.test(linha.uf)) erros.push('UF inválida.');
  if (linha.cep && linha.cep.length !== 8) erros.push('CEP deve ter 8 números.');
  if (linha.celular && linha.celular.length < 10) erros.push('Celular incompleto (com DDD).');
  return { linha, erros };
}
