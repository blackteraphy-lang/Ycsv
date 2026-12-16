// Leitor mínimo de .xlsx no navegador, sem dependência: abre o zip, descompacta a
// primeira planilha (DecompressionStream) e devolve as linhas como listas de valores.
// Serve para os relatórios do Condomob, que saem como .xls mas são .xlsx por dentro.

const u16 = (b, i) => b[i] | (b[i + 1] << 8);
const u32 = (b, i) => (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0;

export const ehXlsx = (buf) => {
  const b = new Uint8Array(buf, 0, Math.min(4, buf.byteLength));
  return b[0] === 0x50 && b[1] === 0x4b && b[2] === 3 && b[3] === 4; // "PK"
};

async function arquivosZip(buf) {
  const b = new Uint8Array(buf);
  let fim = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) {
    if (u32(b, i) === 0x06054b50) { fim = i; break; }
  }
  if (fim < 0) throw new Error('Arquivo compactado inválido.');
  const total = u16(b, fim + 10);
  let p = u32(b, fim + 16);
  const lista = {};
  for (let k = 0; k < total; k++) {
    if (u32(b, p) !== 0x02014b50) throw new Error('Arquivo compactado inválido.');
    const metodo = u16(b, p + 10);
    const tam = u32(b, p + 20);
    const nl = u16(b, p + 28), el = u16(b, p + 30), cl = u16(b, p + 32);
    const local = u32(b, p + 42);
    const nome = new TextDecoder().decode(b.subarray(p + 46, p + 46 + nl));
    lista[nome] = { metodo, tam, local };
    p += 46 + nl + el + cl;
  }
  return {
    nomes: Object.keys(lista),
    async ler(nome) {
      const e = lista[nome];
      if (!e) return null;
      const ini = e.local + 30 + u16(b, e.local + 26) + u16(b, e.local + 28);
      const dados = b.subarray(ini, ini + e.tam);
      if (e.metodo === 0) return new TextDecoder().decode(dados);
      if (e.metodo !== 8) throw new Error('Compactação não suportada.');
      const fluxo = new Blob([dados]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      return new Response(fluxo).text();
    },
  };
}

const coluna = (ref) => {
  let n = 0;
  for (const ch of ref.replace(/\d+/g, '')) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
};

// Devolve as linhas da primeira planilha: [[valor, valor, ...], ...]; texto como string, número como number.
export async function lerXlsx(buf) {
  const zip = await arquivosZip(buf);
  const folha = zip.nomes.filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort()[0];
  if (!folha) throw new Error('A planilha não tem abas.');
  const xml = new DOMParser();
  const compart = [];
  const ss = await zip.ler('xl/sharedStrings.xml');
  if (ss) {
    for (const si of xml.parseFromString(ss, 'application/xml').getElementsByTagName('si')) {
      compart.push([...si.getElementsByTagName('t')].map((t) => t.textContent).join(''));
    }
  }
  const doc = xml.parseFromString(await zip.ler(folha), 'application/xml');
  const linhas = [];
  for (const row of doc.getElementsByTagName('row')) {
    const linha = [];
    for (const c of row.getElementsByTagName('c')) {
      const t = c.getAttribute('t');
      const v = c.getElementsByTagName('v')[0]?.textContent;
      let val = null;
      if (t === 'inlineStr') val = [...c.getElementsByTagName('t')].map((x) => x.textContent).join('') || null;
      else if (t === 's') val = v != null ? compart[Number(v)] ?? null : null;
      else if (t === 'str' || t === 'b' || t === 'e') val = v ?? null;
      else if (v != null && v !== '') val = Number(v);
      const ref = c.getAttribute('r');
      linha[ref ? coluna(ref) : linha.length] = val;
    }
    linhas[Number(row.getAttribute('r') || linhas.length + 1) - 1] = Array.from(linha, (x) => x ?? null);
  }
  return Array.from(linhas, (l) => l || []);
}
