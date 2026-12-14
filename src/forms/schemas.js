// Os dois formulários do clube, descritos uma vez só.
// A página monta os campos a partir daqui (src/forms/render.js) e a função de assinatura
// (api/assinatura.js) usa o mesmo desenho para validar e gerar o PDF.
//
// Campo:  { name, label, type, required, w (1–12 colunas), options, when(dados), hint }
// Tipos:  text, email, tel, cpf, cep, uf, date, number, select, radio, textarea
// Anexo:  { name, label, required, hint, when(dados) }  → arquivo de imagem ou PDF

export const CLUBE = {
  nome: 'Yacht Club São Vicente',
  endereco: 'Av. Tupiniquins, 1200 · Japuí · São Vicente/SP · CEP 11325-000',
  contato: 'secretaria@ycsv.com.br · (13) 3567-1200',
};

const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');
const SIM_NAO = [{ v: 'sim', t: 'Sim' }, { v: 'nao', t: 'Não' }];
const ESTADO_CIVIL = ['Solteiro(a)', 'Casado(a)', 'União estável', 'Divorciado(a)', 'Separado(a)', 'Viúvo(a)'].map((t) => ({ v: t, t }));
const CATEGORIAS = ['Proprietário', 'Contribuinte', 'Família', 'Temporário'].map((t) => ({ v: t, t }));
const PARENTESCO = ['Cônjuge', 'Companheiro(a)', 'Filho(a)', 'Enteado(a)', 'Outro'].map((t) => ({ v: t, t }));
const TIPOS_BARCO = ['Lancha', 'Veleiro', 'Jet ski', 'Bote', 'Caiaque', 'Outro'].map((t) => ({ v: t, t }));

const endereco = (p = '', req = true) => [
  { name: `${p}endereco`, label: 'Endereço (rua, número, complemento)', type: 'text', required: req, w: 12 },
  { name: `${p}bairro`, label: 'Bairro', type: 'text', required: req, w: 4 },
  { name: `${p}cidade`, label: 'Cidade', type: 'text', required: req, w: 4 },
  { name: `${p}uf`, label: 'UF', type: 'uf', options: UFS.map((u) => ({ v: u, t: u })), required: req, w: 1 },
  { name: `${p}cep`, label: 'CEP', type: 'cep', required: req, w: 3 },
];

// ---------------------------------------------------------------- sócio e dependentes
const socio = {
  id: 'socio',
  titulo: 'Atualização cadastral do sócio e dependentes',
  curto: 'Atualização cadastral',
  intro:
    'Confira e atualize os seus dados, os dos seus dependentes e envie os documentos. No fim, você recebe o formulário por e-mail para assinar pelo Autentique, e a secretaria dá o visto.',
  nomeDoc: (d) => `Atualização cadastral · ${d.nome || 'sócio'}${d.titulo ? ` · título ${d.titulo}` : ''}`,
  secoes: [
    {
      id: 'titulo',
      titulo: 'Título',
      campos: [
        { name: 'titulo', label: 'Nº do título', type: 'text', required: true, w: 4, inputmode: 'numeric' },
        { name: 'categoria', label: 'Categoria', type: 'radio', options: CATEGORIAS, required: true, w: 8 },
      ],
    },
    {
      id: 'pessoal',
      titulo: 'Dados pessoais',
      campos: [
        { name: 'nome', label: 'Nome completo', type: 'text', required: true, w: 8, autocomplete: 'name' },
        { name: 'nacionalidade', label: 'Nacionalidade', type: 'text', required: true, w: 4, value: 'Brasileira' },
        { name: 'rg', label: 'RG', type: 'text', required: true, w: 4 },
        { name: 'cpf', label: 'CPF', type: 'cpf', required: true, w: 4 },
        { name: 'estado_civil', label: 'Estado civil', type: 'select', options: ESTADO_CIVIL, required: true, w: 4 },
        { name: 'nascimento', label: 'Nascimento', type: 'date', required: true, w: 4 },
        { name: 'naturalidade', label: 'Local de nascimento / UF', type: 'text', required: true, w: 8 },
        { name: 'pai', label: 'Nome do pai', type: 'text', w: 6 },
        { name: 'mae', label: 'Nome da mãe', type: 'text', required: true, w: 6 },
      ],
    },
    {
      id: 'contato',
      titulo: 'Contato e endereços',
      campos: [
        { name: 'email', label: 'E-mail (é para ele que vai o pedido de assinatura)', type: 'email', required: true, w: 7, autocomplete: 'email' },
        { name: 'celular', label: 'Celular / WhatsApp', type: 'tel', required: true, w: 5, autocomplete: 'tel' },
        ...endereco('res_'),
        { name: 'res_telefone', label: 'Telefone residencial', type: 'tel', w: 4 },
        { name: 'tem_end2', label: 'Tem um segundo endereço (comercial ou outro)?', type: 'radio', options: SIM_NAO, w: 8, value: 'nao' },
        ...endereco('end2_').map((f) => ({ ...f, when: (d) => d.tem_end2 === 'sim' })),
        { name: 'end2_telefone', label: 'Telefone do segundo endereço', type: 'tel', w: 4, when: (d) => d.tem_end2 === 'sim' },
        {
          name: 'correspondencia',
          label: 'Endereço para correspondência',
          type: 'radio',
          options: [{ v: 'residencial', t: 'Residencial' }, { v: 'segundo', t: 'Segundo endereço' }],
          required: true,
          w: 12,
          value: 'residencial',
          when: (d) => d.tem_end2 === 'sim',
        },
      ],
    },
    {
      id: 'dependentes',
      titulo: 'Dependentes',
      nota:
        'São dependentes as esposas, filhos solteiros até 18 anos e filhas enquanto solteiras. Não relacione pessoas que não se enquadram nessa regra.',
      repetir: {
        nome: 'dependentes',
        item: 'Dependente',
        max: 10,
        campos: [
          { name: 'nome', label: 'Nome completo', type: 'text', required: true, w: 8 },
          { name: 'parentesco', label: 'Grau de parentesco', type: 'select', options: PARENTESCO, required: true, w: 4 },
          { name: 'documento', label: 'Documento de identidade (RG ou certidão)', type: 'text', required: true, w: 4 },
          { name: 'cpf', label: 'CPF', type: 'cpf', w: 4 },
          { name: 'nascimento', label: 'Nascimento', type: 'date', required: true, w: 4 },
          { name: 'estado_civil', label: 'Estado civil', type: 'select', options: ESTADO_CIVIL, required: true, w: 4 },
        ],
        anexos: [
          { name: 'foto', label: 'Foto 3×4', required: true, hint: 'Foto de rosto, fundo claro.' },
          { name: 'documento', label: 'RG / CPF ou certidão de nascimento', required: true },
          { name: 'vinculo', label: 'Comprovante de parentesco', required: true, hint: 'Certidão de nascimento, casamento ou declaração de união estável.' },
        ],
      },
    },
    {
      id: 'outros',
      titulo: 'Outros clubes e embarcação',
      campos: [
        { name: 'outro_clube', label: 'Frequenta outro clube?', type: 'radio', options: SIM_NAO, required: true, w: 4 },
        { name: 'outro_clube_nome', label: 'Nome da instituição', type: 'text', w: 5, when: (d) => d.outro_clube === 'sim' },
        { name: 'outro_clube_tempo', label: 'Há quanto tempo?', type: 'text', w: 3, when: (d) => d.outro_clube === 'sim' },
        { name: 'outro_clube_tel', label: 'Telefone da instituição', type: 'tel', w: 4, when: (d) => d.outro_clube === 'sim' },
        { name: 'outro_clube_cargo', label: 'Ocupa cargo? Qual?', type: 'text', w: 5, when: (d) => d.outro_clube === 'sim' },
        { name: 'outro_clube_eletivo', label: 'Cargo eletivo?', type: 'radio', options: SIM_NAO, w: 3, when: (d) => d.outro_clube === 'sim' },
        { name: 'possui_barco', label: 'Possui embarcação?', type: 'radio', options: SIM_NAO, required: true, w: 4 },
        { name: 'pretende_barco', label: 'Pretende adquirir?', type: 'radio', options: SIM_NAO, w: 4, when: (d) => d.possui_barco === 'nao' },
      ],
    },
    {
      id: 'profissional',
      titulo: 'Profissional',
      campos: [
        { name: 'profissao', label: 'Atividade principal', type: 'text', required: true, w: 6 },
        { name: 'outras_atividades', label: 'Outras atividades', type: 'text', w: 6 },
        { name: 'formacao', label: 'Formação profissional', type: 'text', w: 12 },
      ],
    },
    {
      id: 'documentos',
      titulo: 'Documentos do titular',
      nota: 'Fotos do celular servem: tire de cima, com boa luz e o documento inteiro na imagem. Aceitamos JPG, PNG ou PDF.',
      anexos: [
        { name: 'foto', label: 'Foto 3×4', required: true, hint: 'Foto de rosto, fundo claro.' },
        { name: 'documento', label: 'RG e CPF (ou CNH)', required: true, hint: 'Frente e verso, se for o caso.' },
        { name: 'comprovante', label: 'Comprovante de endereço', required: true, hint: 'Conta recente de água, luz, telefone ou internet.' },
        { name: 'certidoes', label: 'Certidões negativas (se a secretaria pediu)', hint: 'Cíveis e criminais: Justiça Estadual, Federal e do Trabalho.' },
      ],
    },
    {
      id: 'observacoes',
      titulo: 'Observações',
      campos: [{ name: 'observacoes', label: 'Algo que a secretaria precisa saber?', type: 'textarea', w: 12 }],
    },
  ],
  declaracoes: [
    {
      name: 'ciencia',
      required: true,
      texto:
        'Declaro, pessoalmente e por meus dependentes, que tenho plena ciência do Estatuto Social e do Regulamento Interno e que os cumprirei, assim como as circulares e os comunicados da Comodoria do Yacht Club São Vicente.',
    },
    {
      name: 'veracidade',
      required: true,
      texto: 'Declaro que as informações e os documentos enviados são verdadeiros e autorizo o clube a usá-los para manter o meu cadastro e o dos meus dependentes.',
    },
  ],
  assinaturas: [
    { papel: 'Assinatura do sócio', nome: (d) => d.nome },
    { papel: 'Visto da secretaria', nome: () => 'Secretaria · Yacht Club São Vicente' },
  ],
  signatarios: (d) => [{ papel: 'socio', name: d.nome, email: d.email, action: 'SIGN' }],
};

// ---------------------------------------------------------------- embarcação e marinheiro
const temMarinheiro = (d) => d.marinheiro === 'sim';
const embarcacao = {
  id: 'embarcacao',
  titulo: 'Ficha de embarcação e marinheiro',
  curto: 'Embarcação e marinheiro',
  intro:
    'Cadastre ou atualize a sua embarcação e, se tiver, o marinheiro ou encarregado. O formulário vai por e-mail para você assinar pelo Autentique; o marinheiro assina também, e a secretaria dá o visto.',
  nomeDoc: (d) => `Ficha de embarcação · ${d.barco_nome || d.barco_tipo || 'embarcação'} · ${d.nome || 'sócio'}`,
  secoes: [
    {
      id: 'barco',
      titulo: 'Dados da embarcação',
      campos: [
        { name: 'barco_tipo', label: 'Tipo', type: 'select', options: TIPOS_BARCO, required: true, w: 3 },
        { name: 'barco_nome', label: 'Nome da embarcação', type: 'text', required: true, w: 5 },
        { name: 'barco_registro', label: 'Registro nº (Capitania)', type: 'text', required: true, w: 3 },
        { name: 'barco_pes', label: 'Pés', type: 'number', required: true, w: 1, inputmode: 'decimal' },
      ],
    },
    {
      id: 'proprietario',
      titulo: 'Proprietário / responsável (sócio)',
      campos: [
        { name: 'nome', label: 'Nome completo', type: 'text', required: true, w: 9, autocomplete: 'name' },
        { name: 'titulo', label: 'Nº do título', type: 'text', required: true, w: 3, inputmode: 'numeric' },
        { name: 'rg', label: 'RG', type: 'text', required: true, w: 4 },
        { name: 'cpf', label: 'CPF', type: 'cpf', required: true, w: 4 },
        { name: 'celular', label: 'Celular / WhatsApp', type: 'tel', required: true, w: 4, autocomplete: 'tel' },
        { name: 'email', label: 'E-mail (é para ele que vai o pedido de assinatura)', type: 'email', required: true, w: 8, autocomplete: 'email' },
        { name: 'telefone2', label: 'Outro telefone', type: 'tel', w: 4 },
        ...endereco('res_'),
      ],
    },
    {
      id: 'barco_docs',
      titulo: 'Documento da embarcação',
      anexos: [{ name: 'barco_doc', label: 'Título de inscrição (TIE / TIEM)', required: true, hint: 'Documento da Capitania dos Portos, em dia.' }],
      aviso: {
        titulo: 'Cabe ao proprietário / responsável pela embarcação',
        itens: [
          'manter atualizada a documentação da embarcação junto à Secretaria;',
          'arcar com as taxas de garageamento vigentes;',
          'a manutenção e o cuidado exclusivo com a embarcação, cabendo ao YCSV apenas o fornecimento de uma vaga indeterminada e dos equipamentos necessários para as operações de descida e subida.',
        ],
        fim: 'A não observância das regras impede a descida e a subida da embarcação.',
      },
    },
    {
      id: 'marinheiro_q',
      titulo: 'Marinheiro / encarregado',
      campos: [{ name: 'marinheiro', label: 'Possui marinheiro ou encarregado?', type: 'radio', options: SIM_NAO, required: true, w: 12 }],
    },
    {
      id: 'marinheiro',
      titulo: 'Dados do marinheiro / encarregado',
      when: temMarinheiro,
      campos: [
        { name: 'm_nome', label: 'Nome completo', type: 'text', required: true, w: 8 },
        { name: 'm_rg', label: 'RG', type: 'text', required: true, w: 4 },
        { name: 'm_cpf', label: 'CPF', type: 'cpf', required: true, w: 4 },
        { name: 'm_nascimento', label: 'Nascimento', type: 'date', required: true, w: 4 },
        { name: 'm_estado_civil', label: 'Estado civil', type: 'select', options: ESTADO_CIVIL, required: true, w: 4 },
        { name: 'm_mae', label: 'Nome da mãe', type: 'text', required: true, w: 6 },
        { name: 'm_pai', label: 'Nome do pai', type: 'text', w: 6 },
        { name: 'm_telefone', label: 'Celular / WhatsApp', type: 'tel', required: true, w: 4 },
        { name: 'm_email', label: 'E-mail (se não tiver, a assinatura vai pelo WhatsApp)', type: 'email', w: 8 },
        ...endereco('m_'),
        {
          name: 'm_autorizacoes',
          label: 'Autorizações',
          type: 'checks',
          options: [
            { v: 'descidas', t: 'Descidas e subidas' },
            { v: 'refeicoes', t: 'Realizar refeições' },
            { v: 'material', t: 'Retirar material' },
          ],
          w: 12,
        },
      ],
      anexos: [
        { name: 'm_foto', label: 'Foto 3×4 do marinheiro', required: true, hint: 'Foto de rosto, fundo claro.' },
        { name: 'm_documento', label: 'Identidade do marinheiro', required: true, hint: 'RG ou CNH, frente e verso.' },
      ],
    },
  ],
  declaracoes: [
    {
      name: 'regras_barco',
      required: true,
      texto: 'Li e aceito as obrigações do proprietário / responsável pela embarcação descritas acima.',
    },
    {
      name: 'resp_marinheiro',
      required: true,
      when: temMarinheiro,
      texto:
        'O marinheiro / encarregado se responsabiliza a cumprir o Estatuto e o Regulamento Interno e, por segurança, a manter seus dados atualizados e fornecer cópia da identidade. O sócio se responsabiliza pelos atos do seu marinheiro / encarregado e pelos encargos e recolhimentos decorrentes da prestação de serviço ou relação de emprego, sem vínculo com o YCSV.',
    },
    {
      name: 'veracidade',
      required: true,
      texto: 'Declaro que as informações e os documentos enviados são verdadeiros e autorizo o clube a usá-los no cadastro da embarcação.',
    },
  ],
  assinaturas: [
    { papel: 'Assinatura do sócio', nome: (d) => d.nome },
    { papel: 'Assinatura do marinheiro', nome: (d) => d.m_nome, when: temMarinheiro },
    { papel: 'Visto da secretaria', nome: () => 'Secretaria · Yacht Club São Vicente' },
  ],
  signatarios: (d) => {
    const s = [{ papel: 'socio', name: d.nome, email: d.email, action: 'SIGN' }];
    if (temMarinheiro(d)) s.push({ papel: 'marinheiro', name: d.m_nome, email: d.m_email, phone: d.m_telefone, action: 'SIGN' });
    return s;
  },
};

export const FORMS = { socio, embarcacao };

// ---------------------------------------------------------------- utilidades comuns

export const soDigitos = (s = '') => String(s).replace(/\D+/g, '');

export function cpfValido(v) {
  const c = soDigitos(v);
  if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false;
  const dv = (n) => {
    let s = 0;
    for (let i = 0; i < n; i++) s += Number(c[i]) * (n + 1 - i);
    const r = (s * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dv(9) === Number(c[9]) && dv(10) === Number(c[10]);
}

export const emailValido = (v = '') => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v).trim());

// Seções e campos visíveis para os dados atuais (respeita os `when`).
export const visivel = (item, d) => !item.when || item.when(d);

// Lista os anexos esperados, com a chave de arquivo usada no envio.
export function anexosEsperados(form, d) {
  const out = [];
  for (const sec of form.secoes) {
    if (!visivel(sec, d)) continue;
    for (const a of sec.anexos || []) if (visivel(a, d)) out.push({ ...a, key: a.name, dono: 'Titular' });
    if (sec.repetir) {
      (d[sec.repetir.nome] || []).forEach((item, i) => {
        for (const a of sec.repetir.anexos || [])
          out.push({ ...a, key: `${sec.repetir.nome}.${i}.${a.name}`, dono: item.nome || `${sec.repetir.item} ${i + 1}` });
      });
    }
  }
  return out;
}

// Validação usada nos dois lados. Devolve uma lista de { campo, msg }.
export function validar(form, d, arquivos = {}) {
  const erros = [];
  const checa = (f, v, key, rotulo) => {
    const vazio = v == null || (Array.isArray(v) ? v.length === 0 : String(v).trim() === '');
    if (f.required && vazio) return erros.push({ campo: key, msg: `Preencha “${rotulo}”.` });
    if (vazio) return;
    if (f.type === 'cpf' && !cpfValido(v)) erros.push({ campo: key, msg: `CPF inválido em “${rotulo}”.` });
    if (f.type === 'email' && !emailValido(v)) erros.push({ campo: key, msg: `E-mail inválido em “${rotulo}”.` });
    if (f.type === 'cep' && soDigitos(v).length !== 8) erros.push({ campo: key, msg: `CEP inválido em “${rotulo}”.` });
    if (f.options && f.type !== 'checks' && !f.options.some((o) => o.v === v)) erros.push({ campo: key, msg: `Escolha uma opção em “${rotulo}”.` });
    if (String(v).length > 2000) erros.push({ campo: key, msg: `Texto longo demais em “${rotulo}”.` });
  };
  for (const sec of form.secoes) {
    if (!visivel(sec, d)) continue;
    for (const f of sec.campos || []) if (visivel(f, d)) checa(f, d[f.name], f.name, f.label);
    if (sec.repetir) {
      const lista = d[sec.repetir.nome] || [];
      if (lista.length > sec.repetir.max) erros.push({ campo: sec.repetir.nome, msg: `No máximo ${sec.repetir.max} itens.` });
      lista.forEach((item, i) => {
        for (const f of sec.repetir.campos) checa(f, item[f.name], `${sec.repetir.nome}.${i}.${f.name}`, `${f.label} (${sec.repetir.item.toLowerCase()} ${i + 1})`);
      });
    }
  }
  for (const a of anexosEsperados(form, d))
    if (a.required && !(arquivos[a.key] && arquivos[a.key].length)) erros.push({ campo: `arq:${a.key}`, msg: `Envie “${a.label}” (${a.dono.toLowerCase()}).` });
  for (const dec of form.declaracoes) if (visivel(dec, d) && dec.required && !d[`dec_${dec.name}`]) erros.push({ campo: `dec_${dec.name}`, msg: 'Marque as declarações para continuar.' });
  for (const s of form.signatarios(d))
    if (s.papel === 'marinheiro' && !emailValido(s.email) && soDigitos(s.phone).length < 10)
      erros.push({ campo: 'm_email', msg: 'Informe o e-mail ou o celular do marinheiro para ele assinar.' });
  return erros;
}

// Texto do valor como aparece no PDF.
export function valorTexto(f, v) {
  if (v == null || v === '') return '';
  if (f.type === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(v)) return v.split('-').reverse().join('/');
  if (f.type === 'checks') return (Array.isArray(v) ? v : [v]).map((x) => f.options.find((o) => o.v === x)?.t || x).join(', ');
  if (f.options) return f.options.find((o) => o.v === v)?.t || String(v);
  return String(v);
}
