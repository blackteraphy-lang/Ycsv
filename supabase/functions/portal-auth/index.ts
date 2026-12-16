// Portal do Associado: acesso por CPF e senha, códigos de primeiro acesso e acesso da equipe.
// Roda como Edge Function do Supabase (verify_jwt desligado: esta função faz a própria checagem).
//
// Ações (POST JSON { acao, ... }):
//   entrar         { cpf, senha }                      → sessão do sócio
//   definir-senha  { cpf, codigo, senha }              → primeiro acesso ou nova senha do sócio
//   ativar-equipe  { email, codigo, senha, nome? }     → primeiro acesso ou nova senha da equipe
//   gerar-codigo   { socio_id } | { email }            → só equipe (Authorization: Bearer)
//
// Os códigos ficam só como hash. Vale 48 h, 5 tentativas, um uso.
import { createClient } from 'npm:@supabase/supabase-js@2.120.1';

const URL_SB = Deno.env.get('SUPABASE_URL')!;
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const ANON = Deno.env.get('SUPABASE_ANON_KEY')!;
const DOMINIO = 'portal.ycsv.local';
const VALIDADE_H = 48;
const MAX_FALHAS = 5; // por CPF/e-mail em 15 min
const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const admin = createClient(URL_SB, SERVICE, { auth: { persistSession: false, autoRefreshToken: false } });
const publico = () => createClient(URL_SB, ANON, { auth: { persistSession: false, autoRefreshToken: false } });

const ORIGENS = [/^https:\/\/ycsv[a-z0-9-]*\.vercel\.app$/, /^https:\/\/(www\.)?ycsv\.com\.br$/, /^http:\/\/localhost:\d+$/];

function cors(req: Request) {
  const o = req.headers.get('origin') ?? '';
  return {
    'Access-Control-Allow-Origin': ORIGENS.some((r) => r.test(o)) ? o : 'https://ycsv.vercel.app',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}

class Falha extends Error {
  constructor(public status: number, msg: string) { super(msg); }
}

const digitos = (s: unknown) => String(s ?? '').replace(/\D/g, '');
const emailSocio = (id: string) => `${id}@${DOMINIO}`;

function cpfValido(c: string) {
  if (!/^\d{11}$/.test(c) || /^(\d)\1+$/.test(c)) return false;
  const dv = (n: number) => {
    let s = 0;
    for (let i = 0; i < n; i++) s += Number(c[i]) * (n + 1 - i);
    const r = (s * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dv(9) === Number(c[9]) && dv(10) === Number(c[10]);
}

async function hash(alvo: string, codigo: string) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${alvo}:${codigo.toUpperCase()}`));
  return Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('');
}

function novoCodigo() {
  const r = crypto.getRandomValues(new Uint8Array(8));
  const c = Array.from(r, (x) => ALFABETO[x % ALFABETO.length]).join('');
  return `${c.slice(0, 4)}-${c.slice(4)}`;
}

const limpaCodigo = (s: unknown) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

function senhaOk(s: unknown): string {
  const v = String(s ?? '');
  if (v.length < 8) throw new Falha(422, 'A senha precisa ter pelo menos 8 caracteres.');
  if (v.length > 72) throw new Falha(422, 'A senha pode ter no máximo 72 caracteres.');
  if (!/[A-Za-z]/.test(v) || !/\d/.test(v)) throw new Falha(422, 'Use letras e números na senha.');
  return v;
}

async function limite(chave: string) {
  const desde = new Date(Date.now() - 15 * 60e3).toISOString();
  const { count } = await admin.from('tentativas_login').select('id', { count: 'exact', head: true })
    .eq('chave', chave).eq('ok', false).gte('criado_em', desde);
  if ((count ?? 0) >= MAX_FALHAS) throw new Falha(429, 'Muitas tentativas. Aguarde 15 minutos e tente de novo.');
}
const tentativa = (chave: string, ok: boolean) => admin.from('tentativas_login').insert({ chave, ok });
const log = (acao: string, d: { user_id?: string | null; socio_id?: string | null; detalhe?: unknown }) =>
  admin.from('logs').insert({ acao, user_id: d.user_id ?? null, socio_id: d.socio_id ?? null, detalhe: d.detalhe ?? {} });

async function sessao(email: string, senha: string) {
  const { data, error } = await publico().auth.signInWithPassword({ email, password: senha });
  if (error || !data.session) return null;
  const s = data.session;
  return { access_token: s.access_token, refresh_token: s.refresh_token, user_id: s.user.id };
}

// Confere o código (e conta a tentativa errada). O sócio pode ter várias unidades: vale o código mais recente de qualquer uma delas.
async function confereCodigo(filtro: { socio_ids?: string[]; email_equipe?: string }, codigo: string) {
  let q = admin.from('codigos_acesso').select('id, hash, tentativas, socio_id, email_equipe')
    .is('usado_em', null).gt('expira_em', new Date().toISOString()).lt('tentativas', 5)
    .order('criado_em', { ascending: false }).limit(1);
  q = filtro.socio_ids ? q.in('socio_id', filtro.socio_ids) : q.eq('email_equipe', filtro.email_equipe!);
  const { data } = await q;
  const atual = data?.[0];
  if (!atual) return null;
  if (atual.hash !== (await hash(atual.socio_id ?? atual.email_equipe, codigo))) {
    await admin.from('codigos_acesso').update({ tentativas: atual.tentativas + 1 }).eq('id', atual.id);
    return null;
  }
  return { id: atual.id as string, socio_id: atual.socio_id as string | null };
}

const emailDoUsuario = async (uid: string) => (await admin.auth.admin.getUserById(uid)).data.user?.email ?? null;

// Troca a senha do usuário existente (o e-mail dele não muda) ou cria um novo. Devolve { uid, email }.
async function gravaUsuario(userId: string | null, emailNovo: string, senha: string, meta: Record<string, string>) {
  if (userId) {
    const email = await emailDoUsuario(userId);
    if (email) {
      const { error } = await admin.auth.admin.updateUserById(userId, { password: senha, email_confirm: true });
      if (error) throw new Falha(500, 'Não foi possível salvar a senha.');
      return { uid: userId, email };
    }
  }
  const { data, error } = await admin.auth.admin.createUser({ email: emailNovo, password: senha, email_confirm: true, app_metadata: meta });
  if (error || !data.user) throw new Falha(500, 'Não foi possível criar o acesso.');
  return { uid: data.user.id, email: emailNovo };
}

async function equipeDoPedido(req: Request) {
  const jwt = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!jwt) throw new Falha(401, 'Entre como equipe para continuar.');
  const { data } = await admin.auth.getUser(jwt);
  const uid = data.user?.id;
  if (!uid) throw new Falha(401, 'Sessão expirada. Entre de novo.');
  const { data: p } = await admin.from('perfis').select('papel, ativo').eq('user_id', uid).maybeSingle();
  if (!p?.ativo || (p.papel !== 'secretaria' && p.papel !== 'admin')) throw new Falha(403, 'Acesso só para a equipe do clube.');
  return { uid, papel: p.papel as string };
}

// ---------------------------------------------------------------- ações

async function entrar(b: Record<string, unknown>) {
  const cpf = digitos(b.cpf);
  const senha = String(b.senha ?? '');
  if (!cpfValido(cpf) || !senha) throw new Falha(422, 'Informe o CPF e a senha.');
  const chave = `cpf:${cpf}`;
  await limite(chave);
  // Todas as unidades do CPF; o acesso é um só para a pessoa.
  const { data: linhas = [] } = await admin.from('socios').select('id, user_id, situacao').eq('cpf', cpf);
  const uid = linhas?.find((l) => l.user_id)?.user_id ?? null;
  const email = uid ? await emailDoUsuario(uid) : null;
  const ses = email ? await sessao(email, senha) : null;
  if (!ses) {
    await tentativa(chave, false);
    // Mesma resposta para CPF inexistente, sem senha ou senha errada (não revela quem é sócio).
    throw new Falha(401, 'CPF ou senha incorretos. Se é o seu primeiro acesso, use “Primeiro acesso” com o código da secretaria.');
  }
  const ativas = linhas!.filter((l) => l.situacao !== 'desligado');
  if (!ativas.length) throw new Falha(403, 'Este cadastro está desligado. Fale com a secretaria.');
  // Unidade nova importada com o mesmo CPF passa a fazer parte do acesso.
  await admin.from('socios').update({ user_id: uid }).eq('cpf', cpf).is('user_id', null);
  await tentativa(chave, true);
  await log('login', { user_id: ses.user_id, socio_id: ativas[0].id });
  return ses;
}

async function definirSenha(b: Record<string, unknown>) {
  const cpf = digitos(b.cpf);
  const codigo = limpaCodigo(b.codigo);
  if (!cpfValido(cpf)) throw new Falha(422, 'CPF inválido.');
  if (codigo.length !== 8) throw new Falha(422, 'O código tem 8 letras e números (ex.: ABCD-2345).');
  const senha = senhaOk(b.senha);
  const chave = `cod:${cpf}`;
  await limite(chave);
  const { data: linhas = [] } = await admin.from('socios').select('id, nome, user_id, situacao').eq('cpf', cpf);
  const cod = linhas?.length ? await confereCodigo({ socio_ids: linhas.map((l) => l.id) }, codigo) : null;
  if (!cod) {
    await tentativa(chave, false);
    throw new Falha(401, 'Código inválido ou vencido. Peça um novo à secretaria.');
  }
  const ativas = linhas!.filter((l) => l.situacao !== 'desligado');
  if (!ativas.length) throw new Falha(403, 'Este cadastro está desligado. Fale com a secretaria.');
  const antigo = linhas!.find((l) => l.user_id)?.user_id ?? null;
  const { uid, email } = await gravaUsuario(antigo, emailSocio(cod.socio_id!), senha, { socio_id: cod.socio_id! });
  await admin.from('socios').update({ user_id: uid }).eq('cpf', cpf);
  await admin.from('perfis').upsert({ user_id: uid, papel: 'socio', nome: ativas[0].nome }, { onConflict: 'user_id', ignoreDuplicates: true });
  await admin.from('codigos_acesso').update({ usado_em: new Date().toISOString() }).eq('id', cod.id);
  await tentativa(chave, true);
  await log(antigo ? 'senha_redefinida' : 'primeiro_acesso', { user_id: uid, socio_id: cod.socio_id });
  const ses = await sessao(email, senha);
  if (!ses) throw new Falha(500, 'Senha salva. Entre com o CPF e a nova senha.');
  return ses;
}

async function ativarEquipe(b: Record<string, unknown>) {
  const email = String(b.email ?? '').trim().toLowerCase();
  const codigo = limpaCodigo(b.codigo);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Falha(422, 'E-mail inválido.');
  if (codigo.length !== 8) throw new Falha(422, 'O código tem 8 letras e números (ex.: ABCD-2345).');
  const senha = senhaOk(b.senha);
  const chave = `eq:${email}`;
  await limite(chave);
  const { data: conv } = await admin.from('equipe_convites').select('papel').eq('email', email).maybeSingle();
  const cod = conv ? await confereCodigo({ email_equipe: email }, codigo) : null;
  if (!conv || !cod) {
    await tentativa(chave, false);
    throw new Falha(401, 'Código inválido ou vencido.');
  }
  const { data: p } = await admin.from('perfis').select('user_id, nome').eq('email', email).maybeSingle();
  const nome = String(b.nome ?? '').trim() || p?.nome || email;
  const { uid } = await gravaUsuario(p?.user_id ?? null, email, senha, {});
  await admin.from('perfis').upsert({ user_id: uid, papel: conv.papel, nome, email, ativo: true }, { onConflict: 'user_id' });
  await admin.from('codigos_acesso').update({ usado_em: new Date().toISOString() }).eq('id', cod.id);
  await tentativa(chave, true);
  await log(p ? 'equipe_senha_redefinida' : 'equipe_ativada', { user_id: uid, detalhe: { email, papel: conv.papel } });
  const ses = await sessao(email, senha);
  if (!ses) throw new Falha(500, 'Senha salva. Entre com o e-mail e a nova senha.');
  return ses;
}

async function gerarCodigo(req: Request, b: Record<string, unknown>) {
  const eq = await equipeDoPedido(req);
  const codigo = novoCodigo();
  const expira = new Date(Date.now() + VALIDADE_H * 3600e3).toISOString();
  if (b.socio_id) {
    const { data: s } = await admin.from('socios').select('id, nome, celular, whatsapp, email').eq('id', String(b.socio_id)).maybeSingle();
    if (!s) throw new Falha(404, 'Sócio não encontrado.');
    await admin.from('codigos_acesso').update({ usado_em: new Date().toISOString() }).eq('socio_id', s.id).is('usado_em', null);
    await admin.from('codigos_acesso').insert({ socio_id: s.id, hash: await hash(s.id, codigo.replace('-', '')), expira_em: expira, criado_por: eq.uid });
    await log('codigo_gerado', { user_id: eq.uid, socio_id: s.id });
    return { codigo, expira_em: expira, socio: s };
  }
  const email = String(b.email ?? '').trim().toLowerCase();
  if (eq.papel !== 'admin') throw new Falha(403, 'Só o administrador gera códigos da equipe.');
  const { data: conv } = await admin.from('equipe_convites').select('email').eq('email', email).maybeSingle();
  if (!conv) throw new Falha(404, 'Convide o e-mail antes de gerar o código.');
  await admin.from('codigos_acesso').update({ usado_em: new Date().toISOString() }).eq('email_equipe', email).is('usado_em', null);
  await admin.from('codigos_acesso').insert({ email_equipe: email, hash: await hash(email, codigo.replace('-', '')), expira_em: expira, criado_por: eq.uid });
  await log('codigo_equipe_gerado', { user_id: eq.uid, detalhe: { email } });
  return { codigo, expira_em: expira };
}

Deno.serve(async (req) => {
  const h = { ...cors(req), 'Content-Type': 'application/json; charset=utf-8' };
  if (req.method === 'OPTIONS') return new Response('ok', { headers: h });
  if (req.method !== 'POST') return new Response(JSON.stringify({ erro: 'Método não permitido.' }), { status: 405, headers: h });
  try {
    const b = await req.json().catch(() => ({})) as Record<string, unknown>;
    let r: unknown;
    switch (b.acao) {
      case 'entrar': r = await entrar(b); break;
      case 'definir-senha': r = await definirSenha(b); break;
      case 'ativar-equipe': r = await ativarEquipe(b); break;
      case 'gerar-codigo': r = await gerarCodigo(req, b); break;
      default: throw new Falha(400, 'Ação desconhecida.');
    }
    return new Response(JSON.stringify({ ok: true, ...(r as object) }), { headers: h });
  } catch (e) {
    const st = e instanceof Falha ? e.status : 500;
    if (!(e instanceof Falha)) console.error(e);
    const msg = e instanceof Falha ? e.message : 'Erro no servidor. Tente de novo em instantes.';
    return new Response(JSON.stringify({ ok: false, erro: msg }), { status: st, headers: h });
  }
});
