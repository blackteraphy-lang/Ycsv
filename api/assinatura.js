// POST /api/assinatura  (função da Vercel)
// Recebe o formulário (campo "dados" em JSON + anexos "arq:<chave>"), valida, gera o PDF
// e cria o documento no Autentique. Com ?previa=1 devolve só o PDF, sem enviar nada.
//
// Variáveis de ambiente (Vercel → Settings → Environment Variables):
//   AUTENTIQUE_TOKEN   token da API do Autentique (obrigatório para enviar)
//   SECRETARIA_EMAIL   e-mail(s) da secretaria que dá o visto, separados por vírgula
//   SECRETARIA_ACAO    APPROVE (padrão, "visto") ou SIGN
//   AUTENTIQUE_PASTA   id de uma pasta do Autentique para guardar os documentos (opcional)
//   ORIGENS            domínios aceitos, separados por vírgula (opcional; ex.: https://ycsv.com.br)
import { FORMS, validar, anexosEsperados } from '../src/forms/schemas.js';
import { gerarPdf } from './_lib/pdf.js';
import { enviarParaAssinatura, montarSignatarios } from './_lib/autentique.js';

const MAX_ARQ = 6 * 1024 * 1024;
const TIPOS = new Set(['image/jpeg', 'image/png', 'application/pdf']);

const json = (status, obj) =>
  new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

const protocoloNovo = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
};

// Confere a assinatura do arquivo (não só o tipo que o navegador declarou).
function tipoReal(b) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
  if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) return 'application/pdf';
  return null;
}

export function POST(request) {
  return tratar(request, process.env);
}

export async function tratar(request, env) {
  try {
    const origem = request.headers.get('origin');
    const aceitas = String(env.ORIGENS || '').split(',').map((s) => s.trim()).filter(Boolean);
    if (origem && aceitas.length && !aceitas.includes(origem)) return json(403, { erro: 'Origem não autorizada.' });

    let fd;
    try {
      fd = await request.formData();
    } catch {
      return json(400, { erro: 'Envio incompleto. Confira a conexão e tente de novo.' });
    }
    const form = FORMS[fd.get('formulario')];
    if (!form) return json(400, { erro: 'Formulário desconhecido.' });
    if (fd.get('site')) return json(200, { ok: true }); // campo-isca para robôs

    let dados;
    try {
      dados = JSON.parse(fd.get('dados') || '{}');
    } catch {
      return json(400, { erro: 'Dados inválidos.' });
    }
    if (!dados || typeof dados !== 'object' || Array.isArray(dados)) return json(400, { erro: 'Dados inválidos.' });

    // Só os anexos esperados para estes dados entram; o resto é ignorado.
    const arquivos = {};
    for (const a of anexosEsperados(form, dados)) {
      const lista = fd.getAll(`arq:${a.key}`).filter((f) => f && typeof f === 'object' && f.size > 0);
      if (!lista.length) continue;
      arquivos[a.key] = [];
      for (const f of lista.slice(0, 4)) {
        if (f.size > MAX_ARQ) return json(413, { erro: `“${f.name}” passou de 6 MB.` });
        const bytes = new Uint8Array(await f.arrayBuffer());
        const type = tipoReal(bytes);
        if (!type || !TIPOS.has(type)) return json(415, { erro: `“${f.name}” não é JPG, PNG ou PDF.` });
        arquivos[a.key].push({ name: f.name, type, bytes });
      }
    }

    const erros = validar(form, dados, arquivos);
    if (erros.length) return json(422, { erro: erros[0].msg, erros });

    const protocolo = protocoloNovo();
    const pdfBytes = await gerarPdf(form, dados, arquivos, { protocolo });

    if (new URL(request.url).searchParams.get('previa') === '1') {
      return new Response(pdfBytes, {
        headers: { 'content-type': 'application/pdf', 'content-disposition': `inline; filename="previa-${form.id}.pdf"`, 'cache-control': 'no-store' },
      });
    }

    const signatarios = montarSignatarios(form.signatarios(dados), env);
    const doc = await enviarParaAssinatura({
      nome: form.nomeDoc(dados),
      mensagem: `${form.titulo} enviada pelo site (protocolo ${protocolo}). Confira os dados e os anexos antes de assinar.`,
      pdfBytes,
      signatarios,
      env,
    });

    const socio = (doc.signatures || []).find((s) => s.email && s.email === String(dados.email).trim().toLowerCase());
    return json(200, { ok: true, protocolo, documento: doc.id, link: socio?.link?.short_link || null });
  } catch (e) {
    console.error('[assinatura]', e);
    return json(e.status || 500, { erro: e.status ? e.message : 'Algo deu errado do nosso lado. Tente de novo ou fale com a secretaria.' });
  }
}
