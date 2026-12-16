// Ligação com o Supabase do portal (projeto ycsv-portal, São Paulo).
// A chave publicável pode ficar no navegador: quem protege os dados são as regras (RLS) do banco.
import { createClient } from '@supabase/supabase-js';

export const SB_URL = 'https://ngdxzfllumowjcdgykiw.supabase.co';
export const SB_KEY = 'sb_publishable_W0mGDNJI6HtzBhDC1HXoFg_OZYukgE9';

// Sócio e equipe guardam a sessão em chaves diferentes.
export const cliente = (chave) =>
  createClient(SB_URL, SB_KEY, { auth: { persistSession: true, autoRefreshToken: true, storageKey: chave } });

// Chama a função portal-auth. Devolve o JSON ou lança Error com a mensagem para a pessoa.
export async function acesso(acao, dados = {}, token) {
  let r;
  try {
    r = await fetch(`${SB_URL}/functions/v1/portal-auth`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SB_KEY, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ acao, ...dados }),
    });
  } catch {
    throw new Error('Sem conexão. Confira a internet e tente de novo.');
  }
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.ok) throw new Error(j.erro || 'Não foi possível concluir. Tente de novo.');
  return j;
}

// ---- utilidades de tela
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const digitos = (s) => String(s ?? '').replace(/\D/g, '');
export const fmtCpf = (s) => digitos(s).slice(0, 11).replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2');
export const fmtTel = (s) => {
  const d = digitos(s);
  if (d.length === 11) return d.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3');
  if (d.length === 10) return d.replace(/(\d{2})(\d{4})(\d{4})/, '($1) $2-$3');
  return s || '';
};
export const fmtData = (s) => (s ? new Date(String(s).length === 10 ? `${s}T12:00:00` : s).toLocaleDateString('pt-BR') : '');
export const fmtDataHora = (s) => (s ? new Date(s).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '');
export const fmtReal = (n) => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const SITUACAO = { regular: 'Regular', pendente: 'Pendente', suspenso: 'Suspenso', desligado: 'Desligado' };

export function cpfValido(c) {
  c = digitos(c);
  if (!/^\d{11}$/.test(c) || /^(\d)\1+$/.test(c)) return false;
  const dv = (n) => {
    let s = 0;
    for (let i = 0; i < n; i++) s += Number(c[i]) * (n + 1 - i);
    const r = (s * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dv(9) === Number(c[9]) && dv(10) === Number(c[10]);
}

export function mascaraCpf(input) {
  input.addEventListener('input', () => (input.value = fmtCpf(input.value)));
}

// Mostra/oculta senha nos campos com [data-olho].
export function olhos(raiz = document) {
  raiz.querySelectorAll('[data-olho]').forEach((b) => {
    const i = document.getElementById(b.dataset.olho);
    b.addEventListener('click', () => {
      const ver = i.type === 'password';
      i.type = ver ? 'text' : 'password';
      b.textContent = ver ? 'Ocultar' : 'Mostrar';
      b.setAttribute('aria-pressed', String(ver));
    });
  });
}

// Botão ocupado durante a chamada.
export async function ocupado(btn, fn) {
  const t = btn.textContent;
  btn.disabled = true;
  btn.textContent = 'Aguarde…';
  try { return await fn(); } finally { btn.disabled = false; btn.textContent = t; }
}
