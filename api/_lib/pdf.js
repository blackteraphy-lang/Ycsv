// Monta o PDF do formulário (dados + declarações + linhas de assinatura) e junta os anexos
// no fim, cada um com a sua legenda. É esse arquivo único que vai para o Autentique.
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { CLUBE, visivel, valorTexto, anexosEsperados } from '../../src/forms/schemas.js';

const A4 = [595.28, 841.89];
const M = 40; // margem
const COR = {
  tinta: rgb(0.043, 0.129, 0.161),
  cinza: rgb(0.30, 0.37, 0.39),
  linha: rgb(0.78, 0.82, 0.83),
  faixa: rgb(0.93, 0.96, 0.96),
  agua: rgb(0.12, 0.56, 0.58),
};

// Helvetica do PDF só tem o alfabeto WinAnsi (acentos do português incluídos).
const EXTRA = new Set([0x2013, 0x2014, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2026, 0x20ac]);
const cabe = (ch) => {
  const c = ch.codePointAt(0);
  return c === 10 || (c >= 0x20 && c <= 0x7e) || (c >= 0xa0 && c <= 0xff) || EXTRA.has(c);
};
const limpa = (s) =>
  String(s ?? '')
    .normalize('NFC')
    .replace(/[\r\t]/g, ' ')
    .split('')
    .map((ch) => (ch === '′' || ch === '´' ? "'" : cabe(ch) ? ch : ''))
    .join('');

function quebra(texto, font, size, largura) {
  const linhas = [];
  for (const par of limpa(texto).split('\n')) {
    let atual = '';
    for (const palavra of par.split(/ +/)) {
      const tenta = atual ? `${atual} ${palavra}` : palavra;
      if (font.widthOfTextAtSize(tenta, size) <= largura) atual = tenta;
      else {
        if (atual) linhas.push(atual);
        // palavra maior que a linha: corta
        let p = palavra;
        while (font.widthOfTextAtSize(p, size) > largura && p.length > 1) {
          let n = p.length;
          while (n > 1 && font.widthOfTextAtSize(p.slice(0, n), size) > largura) n--;
          linhas.push(p.slice(0, n));
          p = p.slice(n);
        }
        atual = p;
      }
    }
    linhas.push(atual);
  }
  return linhas;
}

const dataHora = (d) =>
  new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }).format(d);

export async function gerarPdf(form, dados, arquivos, { protocolo, agora = new Date() }) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(limpa(form.nomeDoc(dados)));
  pdf.setAuthor(CLUBE.nome);
  pdf.setCreator('Formulários online · ycsv.com.br');
  pdf.setLanguage('pt-BR');
  const F = await pdf.embedFont(StandardFonts.Helvetica);
  const B = await pdf.embedFont(StandardFonts.HelveticaBold);
  const W = A4[0] - 2 * M;

  let page, y;
  const rodape = () => {
    page.drawText(limpa(`${CLUBE.nome} · ${form.curto} · protocolo ${protocolo}`), { x: M, y: 22, size: 7, font: F, color: COR.cinza });
  };
  const novaPagina = () => {
    page = pdf.addPage(A4);
    y = A4[1] - M;
    rodape();
  };
  const garante = (h) => {
    if (y - h < M) novaPagina();
  };

  // ---- cabeçalho
  novaPagina();
  page.drawText(limpa(CLUBE.nome.toUpperCase()), { x: M, y: y - 10, size: 10, font: B, color: COR.agua });
  page.drawText(limpa(CLUBE.endereco), { x: M, y: y - 23, size: 7.5, font: F, color: COR.cinza });
  page.drawText(limpa(CLUBE.contato), { x: M, y: y - 33, size: 7.5, font: F, color: COR.cinza });
  y -= 62;
  for (const l of quebra(form.titulo.toUpperCase(), B, 15, W)) {
    page.drawText(l, { x: M, y, size: 15, font: B, color: COR.tinta });
    y -= 19;
  }
  page.drawText(limpa(`Enviado pelo site em ${dataHora(agora)} · protocolo ${protocolo}`), { x: M, y, size: 8, font: F, color: COR.cinza });
  y -= 18;

  // ---- blocos
  const faixa = (titulo) => {
    garante(60);
    page.drawRectangle({ x: M, y: y - 16, width: W, height: 16, color: COR.faixa });
    page.drawText(limpa(titulo.toUpperCase()), { x: M + 6, y: y - 11.5, size: 8.5, font: B, color: COR.tinta });
    y -= 16;
  };
  const sub = (titulo) => {
    garante(40);
    y -= 6;
    page.drawText(limpa(titulo), { x: M, y: y - 9, size: 9, font: B, color: COR.agua });
    y -= 14;
  };

  // Linha de células no grid de 12 colunas: [{ rotulo, valor, w }]
  const LBL = 6.5, VAL = 9.5, PAD = 4;
  const linha = (cells) => {
    const col = W / 12;
    const prep = cells.map((c) => {
      const largura = col * c.w - 2 * PAD;
      const ls = quebra(c.valor || '—', F, VAL, largura);
      return { ...c, ls, largura };
    });
    const h = Math.max(...prep.map((c) => PAD + LBL + 4 + c.ls.length * (VAL + 2.5) + PAD));
    garante(h);
    let x = M;
    for (const c of prep) {
      const wc = col * c.w;
      page.drawRectangle({ x, y: y - h, width: wc, height: h, borderColor: COR.linha, borderWidth: 0.6 });
      const rot = quebra(c.rotulo.toUpperCase(), F, LBL, c.largura)[0];
      page.drawText(rot, { x: x + PAD, y: y - PAD - LBL, size: LBL, font: F, color: COR.cinza });
      c.ls.forEach((l, i) => {
        page.drawText(l, { x: x + PAD, y: y - PAD - LBL - 4 - VAL - i * (VAL + 2.5) + 2, size: VAL, color: c.valor ? COR.tinta : COR.linha });
      });
      x += wc;
    }
    y -= h;
  };
  // Distribui os campos em linhas de 12 colunas.
  const grade = (campos, d) => {
    let fila = [], soma = 0;
    const flush = () => {
      if (!fila.length) return;
      const falta = 12 - soma;
      if (falta > 0) fila[fila.length - 1].w += falta; // completa a linha
      linha(fila);
      fila = [];
      soma = 0;
    };
    for (const f of campos) {
      if (!visivel(f, d)) continue;
      const w = Math.min(12, f.w || 12);
      if (soma + w > 12) flush();
      fila.push({ rotulo: f.label.replace(/\s*\(.*\)$/, ''), valor: limpa(valorTexto(f, d[f.name])), w });
      soma += w;
    }
    flush();
  };
  const paragrafo = (texto, { size = 8.5, font = F, cor = COR.tinta, recuo = 0 } = {}) => {
    for (const l of quebra(texto, font, size, W - recuo)) {
      garante(size + 4);
      page.drawText(l, { x: M + recuo, y: y - size, size, font, color: cor });
      y -= size + 3.5;
    }
  };

  const lista = anexosEsperados(form, dados);
  const nomesAnexos = (filtro) =>
    lista.filter(filtro).map((a) => `${a.label}: ${(arquivos[a.key] || []).length ? `${arquivos[a.key].length} arquivo(s)` : 'não enviado'}`).join(' · ');

  for (const sec of form.secoes) {
    if (!visivel(sec, dados)) continue;
    faixa(sec.titulo);
    if (sec.campos) grade(sec.campos, dados);
    if (sec.repetir) {
      const itens = dados[sec.repetir.nome] || [];
      if (!itens.length) {
        y -= 4;
        paragrafo(`Nenhum ${sec.repetir.item.toLowerCase()} informado.`, { cor: COR.cinza });
      }
      itens.forEach((item, i) => {
        sub(`${sec.repetir.item} ${i + 1}`);
        grade(sec.repetir.campos, item);
        if (sec.repetir.anexos) {
          y -= 3;
          paragrafo(`Anexos: ${nomesAnexos((a) => a.key.startsWith(`${sec.repetir.nome}.${i}.`))}`, { size: 7.5, cor: COR.cinza });
        }
      });
    }
    if (sec.anexos) {
      y -= 4;
      paragrafo(`Anexos: ${nomesAnexos((a) => sec.anexos.some((x) => x.name === a.key))}`, { size: 7.5, cor: COR.cinza });
    }
    if (sec.aviso) {
      y -= 6;
      paragrafo(sec.aviso.titulo + ':', { font: B });
      for (const it of sec.aviso.itens) paragrafo(`•  ${it}`, { recuo: 8 });
      paragrafo(sec.aviso.fim, { font: B });
    }
    y -= 10;
  }

  // ---- declarações
  faixa('Declarações');
  y -= 4;
  for (const dec of form.declaracoes) {
    if (!visivel(dec, dados)) continue;
    const marcado = dados[`dec_${dec.name}`] ? '[X]' : '[  ]';
    garante(30);
    page.drawText(marcado, { x: M, y: y - 8.5, size: 8.5, font: B, color: COR.tinta });
    for (const l of quebra(dec.texto, F, 8.5, W - 22)) {
      garante(12);
      page.drawText(l, { x: M + 22, y: y - 8.5, size: 8.5, font: F, color: COR.tinta });
      y -= 12;
    }
    y -= 5;
  }

  // ---- assinaturas
  const ass = form.assinaturas.filter((a) => visivel(a, dados));
  garante(110);
  y -= 22;
  page.drawText(limpa(`São Vicente, ${new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'long' }).format(agora)}.`), { x: M, y, size: 9, font: F, color: COR.tinta });
  y -= 52;
  const larg = (W - (ass.length - 1) * 16) / ass.length;
  ass.forEach((a, i) => {
    const x = M + i * (larg + 16);
    page.drawLine({ start: { x, y }, end: { x: x + larg, y }, thickness: 0.7, color: COR.tinta });
    page.drawText(limpa(a.papel.toUpperCase()), { x, y: y - 11, size: 7, font: B, color: COR.tinta });
    quebra(a.nome(dados) || '', F, 8, larg).slice(0, 2).forEach((l, k) => page.drawText(l, { x, y: y - 22 - k * 10, size: 8, font: F, color: COR.cinza }));
  });
  y -= 50;
  paragrafo('Documento assinado eletronicamente pelo Autentique, com validade jurídica (MP 2.200-2/2001 e Lei 14.063/2020). O relatório de assinaturas fica no fim deste arquivo.', { size: 7, cor: COR.cinza });

  // ---- anexos
  let n = 0;
  for (const a of lista) {
    for (const arq of arquivos[a.key] || []) {
      n++;
      const legenda = limpa(`Anexo ${n} · ${a.label} · ${a.dono}`);
      if (arq.type === 'application/pdf') {
        let origem;
        try {
          origem = await PDFDocument.load(arq.bytes, { ignoreEncryption: true });
        } catch {
          throw Object.assign(new Error(`Não foi possível ler o PDF “${arq.name}”. Envie outra cópia ou uma foto.`), { status: 422 });
        }
        const paginas = await pdf.copyPages(origem, origem.getPageIndices());
        paginas.forEach((p, k) => {
          pdf.addPage(p);
          const { height } = p.getSize();
          const txt = paginas.length > 1 ? `${legenda} · pág. ${k + 1}/${paginas.length}` : legenda;
          const wt = B.widthOfTextAtSize(txt, 7.5);
          p.drawRectangle({ x: 8, y: height - 20, width: wt + 12, height: 14, color: rgb(1, 1, 1), opacity: 0.9 });
          p.drawText(txt, { x: 14, y: height - 16, size: 7.5, font: B, color: COR.tinta });
        });
      } else {
        const img = arq.type === 'image/png' ? await pdf.embedPng(arq.bytes) : await pdf.embedJpg(arq.bytes);
        const p = pdf.addPage(A4);
        p.drawText(legenda, { x: M, y: A4[1] - M, size: 9, font: B, color: COR.tinta });
        const maxW = W, maxH = A4[1] - 2 * M - 30;
        const s = Math.min(maxW / img.width, maxH / img.height, 1.2);
        const w = img.width * s, h = img.height * s;
        p.drawImage(img, { x: M + (maxW - w) / 2, y: A4[1] - M - 20 - h, width: w, height: h });
        page = p;
        rodape();
      }
    }
  }

  return pdf.save();
}
