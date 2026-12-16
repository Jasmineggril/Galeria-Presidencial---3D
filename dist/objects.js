/** Objetos históricos interativos das salas.
 *
 * Módulo puro (sem DOM nem Three.js), testado em Node.
 *
 * Regras de conteúdo:
 * - Cada objeto é uma RECRIAÇÃO ILUSTRATIVA feita pelo museu, desenhada por
 *   código. Nenhum é apresentado como peça, documento ou fotografia original.
 * - Os trechos marcados como fato repetem fatos que o museu já apoia em uma
 *   ficha do acervo ({panel, evidence}: trecho literal da narração, conferido
 *   pelos testes) ou em um documento oficial lido ({source}: chave de
 *   GUIDE_SOURCES em guides.js).
 * - "Simplificação" explica um fato com palavras mais simples; "museu" descreve
 *   a própria recriação (o que é e o que não é).
 */
import {GUIDE_SOURCES} from './sources.js';

export const OBJECT_NOTICE = 'Recriação ilustrativa feita pelo museu. Não é o documento, a peça ou a fotografia original.';

/** Tipos de objeto: rótulo para a interface e forma usada pelo modelo 3D (object-model.js). */
export const OBJECT_KINDS = Object.freeze({
  documento: {label: 'Documento', shape: 'sheet'},
  livro: {label: 'Livro', shape: 'book'},
  mapa: {label: 'Mapa', shape: 'map'},
  cedula: {label: 'Cédula eleitoral', shape: 'ballot'},
  maquina: {label: 'Máquina de escrever', shape: 'typewriter'},
  dinheiro: {label: 'Cédula de dinheiro', shape: 'banknote'},
  planta: {label: 'Planta de arquitetura', shape: 'blueprint'},
  carta: {label: 'Carta', shape: 'letter'}
});

/** Onde ficam as vitrines: junto às paredes, entre a primeira e a segunda fileira de bustos. */
export const OBJECT_SPOTS = Object.freeze([
  // `facing` em graus, na convenção dos modelos (frente em -z): -90 volta a vitrine para +x.
  {slot: 0, x: -7.2, z: -2.7, radius: 0.45, facing: -90},
  {slot: 1, x: 7.2, z: -2.7, radius: 0.45, facing: 90},
  // v0.18: terceira vitrine (só nas salas que têm um terceiro objeto), na parede esquerda, depois da 1ª fileira.
  {slot: 2, x: -7.2, z: 1.0, radius: 0.45, facing: -90}
]);
/** Distância (da borda da vitrine) para examinar o objeto. */
export const OBJECT_REACH = 1.4;

const F = (text, ...basis) => ({kind: 'fato', text, basis});
const S = (text, ...basis) => ({kind: 'simplificacao', text, basis});
const M = text => ({kind: 'museu', text, basis: []});
const P = (panel, evidence) => ({panel, evidence});
const L = source => ({source});

export const OBJECTS = [
  {
    id: 'decreto-1-1889', room: 1, slot: 0, kind: 'documento',
    title: 'Decreto nº 1, de 15 de novembro de 1889',
    date: '15 de novembro de 1889',
    look: 'Folha impressa com o título do decreto. O texto miúdo é apenas desenho, não reproduz o original.',
    text: [
      F('Em 15 de novembro de 1889, um movimento liderado por Deodoro da Fonseca encerrou a Monarquia. No mesmo dia, o Decreto nº 1 proclamou provisoriamente a República Federativa.', P('deodoro', 'liderei o movimento que encerrou a Monarquia'), L('decreto1')),
      F('A República adotou o federalismo: as antigas províncias passaram a formar os Estados Unidos do Brasil.', L('decreto1')),
      M('Esta folha é uma recriação: o museu desenhou o título e manteve o texto ilegível para não inventar palavras do documento. O texto completo está no link oficial.')
    ],
    question: 'O decreto diz que a República foi proclamada "provisoriamente". O que ainda faltava para organizar o novo regime?',
    sources: ['decreto1'], panels: ['deodoro']
  },
  {
    id: 'constituicao-1891', room: 1, slot: 1, kind: 'livro',
    title: 'Constituição de 1891: quem podia votar',
    date: '24 de fevereiro de 1891',
    look: 'Livro encadernado aberto, com marcador na página das regras eleitorais.',
    text: [
      F('Em 24 de fevereiro de 1891 foi promulgada a primeira Constituição republicana, e Deodoro foi eleito pelo Congresso.', L('c1891'), P('deodoro', 'fui eleito pelo Congresso')),
      F('A Constituição de 1891 proibia o alistamento eleitoral de analfabetos, mendigos, praças de pré e religiosos de ordens monásticas.', L('c1891')),
      S('Por isso, apesar do voto direto, só uma pequena parte da população escolhia seus governantes.', P('deodoro', 'Essa transformação não garantiu participação política para toda a população'))
    ],
    question: 'Compare esta regra com a de 1988, na Sala 06: quem passou a poder votar?',
    sources: ['c1891'], panels: ['deodoro']
  },
  {
    id: 'mapa-cafe-ferrovias', room: 2, slot: 0, kind: 'mapa',
    title: 'Mapa ilustrativo do café, das ferrovias e dos portos',
    date: '1894–1930',
    look: 'Mapa desenhado pelo museu, sem escala, com linhas de trem ligando o interior a um porto.',
    text: [
      F('A economia dependia das exportações agrícolas, sobretudo do café, e o governo investiu em ferrovias e portos.', P('afonso', 'especialmente do café'), P('afonso', 'a expansão das ferrovias, o reaparelhamento dos portos')),
      F('A crise econômica mundial de 1929 atingiu as exportações de café.', P('washington', 'crise econômica mundial iniciada em 1929, que atingiu as exportações de café')),
      M('O mapa é um esquema didático, sem escala e sem traçado real de nenhuma ferrovia.')
    ],
    question: 'Por que uma economia apoiada em um só produto de exportação fica frágil em uma crise mundial?',
    sources: [], panels: ['afonso', 'washington']
  },
  {
    id: 'cartilha-aprendizes', room: 2, slot: 1, kind: 'livro',
    title: 'Caderno de oficina das Escolas de Aprendizes Artífices',
    date: 'Primeira República',
    look: 'Caderno escolar com desenhos de ferramentas, criado pelo museu.',
    text: [
      F('Neste período também foram criadas as Escolas de Aprendizes Artífices, um marco da educação profissional federal.', P('nilo', 'criação das Escolas de Aprendizes Artífices')),
      F('A Constituição de 1891 excluía os analfabetos do alistamento eleitoral.', L('c1891')),
      S('Aprender a ler e a escrever, portanto, também abria a porta do voto.', L('c1891')),
      M('O caderno é uma recriação: nenhum desenho reproduz material de uma escola real.')
    ],
    question: 'Que relação havia entre a escola e a participação política na Primeira República?',
    sources: ['c1891'], panels: ['nilo']
  },
  {
    id: 'cartas-falsas-1922', room: 2, slot: 2, kind: 'carta',
    title: 'Cartas falsas na campanha de Artur Bernardes',
    date: 'Campanha que levou ao governo de 1922–1926',
    look: 'Envelope lacrado, sem nome nem texto: o museu não reproduz o conteúdo das cartas.',
    text: [
      F('A eleição de Artur Bernardes ocorreu em meio a conflitos com setores militares e a uma campanha marcada por acusações e cartas falsas.', P('bernardes', 'Minha eleição ocorreu em meio a conflitos com setores militares e a uma campanha marcada por acusações e cartas falsas')),
      F('Durante o mandato houve levantes tenentistas, como a revolta de 1924, e grande parte do governo transcorreu sob estado de sítio, com restrições a direitos.', P('bernardes', 'enfrentei levantes tenentistas, incluindo a revolta de 1924'), P('bernardes', 'Grande parte do governo transcorreu sob estado de sítio, com restrições a direitos')),
      S('Um documento falso atribuído a alguém pode mudar o rumo de uma disputa. Por isso, conferir quem escreveu, quando e onde um documento apareceu é parte do trabalho de quem estuda história.', P('bernardes', 'cartas falsas')),
      M('O envelope é uma recriação vazia: o museu não copia as cartas para não repetir um texto falso nem inventar palavras.')
    ],
    question: 'Se uma carta atribuída a um candidato aparecesse hoje, que pistas você procuraria para saber se ela é verdadeira?',
    sources: [], panels: ['bernardes']
  },
  {
    id: 'cedula-1932', room: 3, slot: 0, kind: 'cedula',
    title: 'Cédula e envelope do voto secreto',
    date: 'Código Eleitoral de 1932',
    look: 'Envelope fechado e cédula dobrada, sem nomes de candidatos.',
    text: [
      F('O Código Eleitoral de 1932 criou a Justiça Eleitoral e estabeleceu o voto secreto. Ele também reconheceu como eleitor o cidadão maior de 21 anos sem distinção de sexo, permitindo o voto das mulheres.', L('codigo1932')),
      S('Com o voto secreto, ficou mais difícil saber em quem cada eleitor votava e pressioná-lo por isso.', L('codigo1932')),
      M('A cédula e o envelope são recriados sem nomes de candidatos, para não sugerir uma eleição específica.')
    ],
    question: 'Por que o voto secreto e o voto das mulheres foram mudanças importantes nas regras do jogo político?',
    sources: ['codigo1932'], panels: []
  },
  {
    id: 'clt-1943', room: 3, slot: 1, kind: 'livro',
    title: 'Consolidação das Leis do Trabalho (CLT)',
    date: '1º de maio de 1943',
    look: 'Volume encadernado com o título da CLT na capa.',
    text: [
      F('A legislação trabalhista e a industrialização marcaram o governo Vargas. A CLT foi aprovada em 1º de maio de 1943.', P('vargas', 'A industrialização e a legislação trabalhista também marcaram esse período, incluindo a CLT'), L('clt')),
      F('Em 10 de novembro de 1937, Vargas instaurou a ditadura do Estado Novo, com censura e repressão, e impôs uma nova Constituição.', L('c1937'), P('vargas', 'em 1937 estabeleci a ditadura do Estado Novo, com censura e repressão')),
      S('Direitos trabalhistas e ditadura conviveram no mesmo período: as duas coisas precisam ser lembradas juntas.', P('vargas', 'em 1937 estabeleci a ditadura do Estado Novo'))
    ],
    question: 'Como explicar que leis trabalhistas tenham sido reunidas durante uma ditadura?',
    sources: ['clt', 'c1937'], panels: ['vargas']
  },
  {
    id: 'planta-brasilia', room: 4, slot: 0, kind: 'planta',
    title: 'Planta ilustrativa da nova capital',
    date: '1956–1960',
    look: 'Folha azul de arquitetura com traços simples, desenhada pelo museu.',
    text: [
      F('A construção de Brasília envolveu arquitetos, engenheiros e milhares de trabalhadores, os candangos. A nova capital foi inaugurada em 21 de abril de 1960.', P('jk', 'milhares de trabalhadores, os candangos'), P('jk', 'a nova capital foi inaugurada em 21 de abril de 1960')),
      F('Juscelino governou de 1956 a 1961 com o Plano de Metas, que investiu em energia, transportes e indústria.', P('jk', 'Meu governo promoveu o Plano de Metas, com investimentos em energia, transportes e indústria')),
      F('O crescimento econômico do Plano de Metas veio acompanhado de inflação e dificuldades de financiamento.', P('jk', 'O crescimento econômico veio acompanhado de inflação e dificuldades de financiamento')),
      M('A planta é um desenho genérico: não reproduz o projeto urbanístico original de Brasília.')
    ],
    question: 'Quem construiu Brasília? Pense além dos nomes famosos.',
    sources: [], panels: ['jk']
  },
  {
    id: 'lei-petrobras', room: 4, slot: 1, kind: 'documento',
    title: 'Lei nº 2.004, de 1953',
    date: '3 de outubro de 1953',
    look: 'Folha impressa com o número da lei no topo.',
    text: [
      F('Getúlio Vargas voltou à Presidência pelo voto direto em 1951. Em seu governo foi criada a Petrobras, pela Lei nº 2.004, de 3 de outubro de 1953.', P('vargas', 'voltei à Presidência pelo voto direto em 1951'), L('petrobras')),
      F('A Constituição de 18 de setembro de 1946 restabeleceu instituições democráticas após o Estado Novo.', L('c1946'), P('dutra', 'restabeleceu instituições democráticas após o Estado Novo')),
      M('A folha mostra apenas o título; o texto da lei está no link oficial.')
    ],
    question: 'Vargas governou duas vezes: em que essas duas chegadas ao poder foram diferentes?',
    sources: ['petrobras', 'c1946'], panels: ['vargas', 'dutra']
  },
  {
    id: 'maquina-redacao', room: 5, slot: 0, kind: 'maquina',
    title: 'Máquina de escrever de uma redação',
    date: '1968',
    look: 'Máquina de escrever com uma folha em branco, modelo genérico recriado pelo museu.',
    text: [
      F('O AI-5, de 13 de dezembro de 1968, permitiu fechar o Congresso, cassar mandatos e suspender garantias fundamentais.', L('ai5'), P('costa', 'Em dezembro de 1968, meu governo editou o AI-5')),
      F('Depois do AI-5, em dezembro de 1968, a repressão foi intensificada e a censura se ampliou.', P('costa', 'A repressão foi intensificada e a censura se ampliou'), L('ai5')),
      S('Para quem trabalhava na imprensa, isso significava que nem tudo o que era escrito podia ser publicado.', P('costa', 'a censura se ampliou')),
      M('A folha está em branco de propósito: o museu não inventa textos censurados.')
    ],
    question: 'O que a sociedade perde quando a imprensa não pode publicar livremente?',
    sources: ['ai5'], panels: ['costa']
  },
  {
    id: 'lei-anistia', room: 5, slot: 1, kind: 'documento',
    title: 'Lei da Anistia, de 1979',
    date: '28 de agosto de 1979',
    look: 'Folha impressa com o título da lei.',
    text: [
      F('A Lei da Anistia foi aprovada em 28 de agosto de 1979.', L('anistia')),
      F('As Diretas Já defenderam a eleição pelo voto popular, mas a transição de 1985 ainda ocorreu por eleição indireta.', P('figueiredo', 'As mobilizações das Diretas Já defenderam a eleição presidencial pelo voto popular'), P('figueiredo', 'A transição de 1985 ainda ocorreu por eleição indireta')),
      F('A Comissão Nacional da Verdade investigou as graves violações de direitos humanos do período e publicou seu relatório final.', L('cnv')),
      M('A folha mostra apenas o título; o texto da lei está no link oficial.')
    ],
    question: 'Por que a transição para a democracia foi lenta? Que pistas as fichas de Geisel e Figueiredo dão?',
    sources: ['anistia', 'cnv'], panels: ['figueiredo']
  },
  {
    id: 'constituicao-1988', room: 6, slot: 0, kind: 'livro',
    title: 'Constituição de 1988',
    date: '5 de outubro de 1988',
    look: 'Livro aberto com a capa verde e o título da Constituição.',
    text: [
      F('A Emenda Constitucional nº 26, de 1985, convocou a Assembleia Nacional Constituinte. A Constituição foi promulgada em 5 de outubro de 1988.', L('ec26'), L('c1988'), P('sarney', 'Em 1988 foi promulgada a Constituição Cidadã')),
      F('A Constituição de 1988 tornou o voto facultativo para analfabetos, para maiores de 70 anos e para jovens de 16 e 17 anos.', L('c1988')),
      F('A Constituição define o racismo como crime inafiançável e imprescritível. A Lei nº 7.716, de 1989, tipificou os crimes de preconceito de raça ou de cor.', L('c1988'), L('racismo'))
    ],
    question: 'Volte à Sala 01: quem não podia votar em 1891 e passou a poder votar em 1988?',
    sources: ['ec26', 'c1988', 'racismo'], panels: ['sarney']
  },
  {
    id: 'cedula-real', room: 6, slot: 1, kind: 'dinheiro',
    title: 'Cédula ilustrativa do real',
    date: '1994',
    look: 'Cédula desenhada pelo museu, sem valores, marcas ou imagens do dinheiro verdadeiro.',
    text: [
      F('Em 1994 foi implantado o Plano Real, e a nova moeda ajudou a estabilizar os preços.', P('itamar', 'Em 1994, foi implantado o Plano Real'), L('real'), L('bcbReformas')),
      F('A estabilidade da moeda e a possibilidade de reeleição para cargos executivos mudaram a economia e a política.', P('fhc', 'procurei consolidar a estabilidade monetária'), P('fhc', 'mudança constitucional que permitiu a reeleição')),
      M('A cédula não imita o dinheiro verdadeiro: não tem valor, assinaturas nem elementos de segurança.')
    ],
    question: 'Na cantina de cada sala os preços mudam de moeda. Por que trocar de moeda tantas vezes foi um problema?',
    sources: ['real', 'bcbReformas'], panels: ['itamar', 'fhc']
  }
];

export const objectById = id => OBJECTS.find(o => o.id === id) || null;
export const objectsByRoom = room => OBJECTS.filter(o => o.room === Number(room));

/** Posição de cada objeto na sala (vitrine junto à parede). */
export function objectSpots(room) {
  return objectsByRoom(room).map(o => {
    const s = OBJECT_SPOTS[o.slot];
    return {id: o.id, x: s.x, z: s.z, radius: s.radius, facing: s.facing};
  });
}

/** Fontes oficiais de um objeto, na forma {key, name, url}. */
export function objectSources(obj) {
  const keys = new Set(obj.sources);
  for (const seg of obj.text) for (const b of seg.basis) if (b.source) keys.add(b.source);
  return [...keys].filter(k => GUIDE_SOURCES[k]).map(k => ({key: k, ...GUIDE_SOURCES[k]}));
}

/** Fichas do acervo citadas por um objeto (para "Abrir ficha"). */
export function objectPanels(obj) {
  const ids = new Set(obj.panels);
  for (const seg of obj.text) for (const b of seg.basis) if (b.panel) ids.add(b.panel);
  return [...ids];
}

/**
 * "Por que importa": leitura didática do museu para cada objeto. Não traz fatos
 * novos: apenas relaciona os fatos já citados na ficha (e nas fontes dela) com
 * a história da Presidência. É interpretação/simplificação, e a ficha a rotula assim.
 */
export const OBJECT_IMPORTANCE = Object.freeze({
  'decreto-1-1889': 'É o ponto de partida do museu: o primeiro ato do novo regime marca a passagem da Monarquia para a República e a criação de um país federativo, organizado em Estados. Todas as salas seguintes partem desta mudança.',
  'constituicao-1891': 'Mostra que ter eleições não bastava para haver participação ampla: as regras de alistamento definiam quem podia escolher os governantes. Comparar estas regras com as de 1932 e de 1988 ajuda a ver como o eleitorado se ampliou.',
  'mapa-cafe-ferrovias': 'Ajuda a entender por que a economia exportadora, apoiada no café, pesava tanto na política do período, e por que a crise de 1929 teve efeitos que chegaram à Presidência.',
  'cartilha-aprendizes': 'Liga educação e cidadania: com a exclusão dos analfabetos do alistamento, aprender a ler também era um caminho para participar das eleições.',
  'cedula-1932': 'Marca uma mudança nas regras do voto: Justiça Eleitoral, voto secreto e o voto das mulheres reconhecido em lei. São temas que reaparecem em todas as salas seguintes.',
  'clt-1943': 'Lembra que um mesmo governo pode deixar marcas diferentes e contraditórias: direitos trabalhistas que ainda são referência e, ao mesmo tempo, um período de ditadura, censura e repressão.',
  'planta-brasilia': 'Representa um projeto de desenvolvimento associado à Presidência, com conquistas e custos: a nova capital e o crescimento econômico vieram junto com inflação e dificuldades de financiamento.',
  'lei-petrobras': 'Situa a criação da Petrobras num governo eleito pelo voto direto, depois do Estado Novo e sob a Constituição de 1946, ajudando a comparar as duas passagens de Vargas pela Presidência.',
  'maquina-redacao': 'Mostra o efeito concreto do AI-5 no cotidiano: com mais censura, a informação que chegava ao público passava a ser controlada. A folha em branco convida a pensar no que deixou de ser publicado.',
  'lei-anistia': 'Reúne três momentos da transição democrática: a anistia, a campanha pelas eleições diretas e, anos depois, a investigação das violações de direitos humanos pela Comissão Nacional da Verdade.',
  'constituicao-1988': 'É a Constituição em vigor: ampliou quem pode votar, tratou o racismo como crime e organiza as regras da Presidência até hoje. Comparar com 1891 mostra o caminho percorrido.',
  'cartas-falsas-1922': 'Mostra que as disputas pela Presidência também se travavam com documentos e acusações, e que a autenticidade de uma fonte precisa ser conferida. É uma habilidade central para estudar história e para ler notícias hoje.',
  'cedula-real': 'Mostra como a economia e a política se cruzam: a estabilidade da moeda mudou o cotidiano e influenciou o cenário político, junto com a possibilidade de reeleição.'
});
