// Envio do PDF ao Autentique (API v2, GraphQL com upload multipart).
// Token em AUTENTIQUE_TOKEN (painel do Autentique → Configurações → API). Nunca no navegador.
const ENDPOINT = 'https://api.autentique.com.br/v2/graphql';

const MUTATION = `mutation CreateDocumentMutation($document: DocumentInput!, $signers: [SignerInput!]!, $file: Upload!) {
  createDocument(document: $document, signers: $signers, file: $file) {
    id
    name
    created_at
    signatures { public_id name email action { name } link { short_link } }
  }
}`;

const telefone = (s = '') => {
  const d = String(s).replace(/\D+/g, '');
  if (d.length < 10) return null;
  return d.startsWith('55') && d.length >= 12 ? `+${d}` : `+55${d}`;
};

// Converte os signatários do formulário no formato do Autentique.
export function montarSignatarios(lista, env = process.env) {
  const out = [];
  for (const s of lista) {
    const base = { action: s.action || 'SIGN' };
    if (s.email && /@/.test(s.email)) out.push({ ...base, email: String(s.email).trim().toLowerCase() });
    else if (telefone(s.phone)) out.push({ ...base, name: s.name, phone: telefone(s.phone), delivery_method: 'DELIVERY_METHOD_WHATSAPP' });
  }
  // A secretaria entra por último: visto (APPROVE) ou assinatura (SIGN).
  for (const email of String(env.SECRETARIA_EMAIL || '').split(',').map((e) => e.trim()).filter(Boolean))
    out.push({ email, action: env.SECRETARIA_ACAO === 'SIGN' ? 'SIGN' : 'APPROVE' });
  return out;
}

export async function enviarParaAssinatura({ nome, mensagem, pdfBytes, signatarios, env = process.env, fetchImpl = fetch }) {
  const token = env.AUTENTIQUE_TOKEN;
  if (!token) throw Object.assign(new Error('Assinatura ainda não configurada no servidor (falta o AUTENTIQUE_TOKEN).'), { status: 503 });

  const document = { name: nome.slice(0, 180), message: mensagem, refusable: true, reminder: 'WEEKLY' };
  // Pasta opcional no Autentique: vai como argumento à parte da mutation.
  let query = MUTATION;
  const variables = { document, signers: signatarios, file: null };
  if (env.AUTENTIQUE_PASTA) {
    query = query
      .replace('$file: Upload!)', '$file: Upload!, $folder_id: UUID)')
      .replace('file: $file)', 'file: $file, folder_id: $folder_id)');
    variables.folder_id = env.AUTENTIQUE_PASTA;
  }

  const body = new FormData();
  body.append('operations', JSON.stringify({ query, variables }));
  body.append('map', JSON.stringify({ 0: ['variables.file'] }));
  body.append('0', new Blob([pdfBytes], { type: 'application/pdf' }), 'formulario.pdf');

  const res = await fetchImpl(ENDPOINT, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body });
  const txt = await res.text();
  let json;
  try {
    json = JSON.parse(txt);
  } catch {
    json = null;
  }
  if (!res.ok || !json || json.errors?.length || !json.data?.createDocument) {
    const det = json?.errors?.map((e) => e.message).join('; ') || txt.slice(0, 300);
    console.error('[autentique]', res.status, det);
    throw Object.assign(new Error('O Autentique não aceitou o documento. Tente de novo em alguns minutos ou fale com a secretaria.'), { status: 502, detalhe: det });
  }
  return json.data.createDocument;
}
