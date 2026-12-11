/** Personagens narradores do museu: uma "memória" por sala.
 *
 * Módulo puro (sem DOM nem Three.js), testado em Node.
 *
 * Regras de conteúdo:
 * - Todos os personagens são FICTÍCIOS, criados pelo museu para representar
 *   pontos de vista de cada época (trabalhadores, mulheres, migrantes, imprensa,
 *   cidadania). Nenhum deles é uma pessoa real.
 * - Eles não citam falas de presidentes nem de outras figuras históricas: os
 *   fatos aparecem como narração, e cada fato tem fonte em `sources`.
 * - `checked` segue a convenção de history-data.js: 'lida' quando a fonte foi
 *   lida durante a pesquisa; 'busca' quando ainda falta conferir o texto;
 *   'acervo' para a biografia do presidente já usada nas fichas do museu.
 */

export const NPC_NOTICE = 'Personagem fictício criado pelo museu. Não é uma pessoa real e não reproduz falas de figuras históricas.';

/** Ponto de cada sala onde a memória aparece: encostada na parede esquerda, entre as fileiras de bustos, longe de portas, escada e elevador. */
// `facing` em graus, na convenção do modelo (frente em -z): -90 deixa o personagem voltado para +x, o corredor.
export const NPC_SPOT = Object.freeze({ x: -6.5, z: -2.7, radius: 0.42, facing: -90 });

/** Distância (em metros, da borda do personagem) para conversar. */
export const NPC_REACH = 1.5;

export const NPC_TOPICS = Object.freeze([
  { id: 'who', label: 'Quem é você?' },
  { id: 'era', label: 'O que aconteceu nesta época?' },
  { id: 'room', label: 'O que posso conhecer nesta sala?' }
]);

const PLANALTO = 'https://www.planalto.gov.br/ccivil_03/';
export const NPC_SOURCES = {
  leiAurea: { name: 'Lei nº 3.353, de 13 de maio de 1888 (Lei Áurea) · Planalto', url: PLANALTO + 'leis/lim/lim3353.htm', checked: 'lida', read: '2026-12-11' },
  const1891: { name: 'Constituição da República dos Estados Unidos do Brasil, de 24 de fevereiro de 1891 · Planalto', url: PLANALTO + 'constituicao/constituicao91.htm', checked: 'lida', read: '2026-12-11' },
  codigo1932: { name: 'Decreto nº 21.076, de 24 de fevereiro de 1932 (Código Eleitoral) · Planalto', url: PLANALTO + 'decreto/1930-1949/d21076.htm', checked: 'lida', read: '2026-12-11' },
  clt: { name: 'Decreto-Lei nº 5.452, de 1º de maio de 1943 (Consolidação das Leis do Trabalho) · Planalto', url: PLANALTO + 'decreto-lei/del5452.htm', checked: 'lida', read: '2026-12-11' },
  const1946: { name: 'Constituição dos Estados Unidos do Brasil, de 18 de setembro de 1946 · Planalto', url: PLANALTO + 'constituicao/constituicao46.htm', checked: 'lida', read: '2026-12-11' },
  ai5: { name: 'Ato Institucional nº 5, de 13 de dezembro de 1968 · Planalto', url: PLANALTO + 'ait/ait-05-68.htm', checked: 'lida', read: '2026-12-11' },
  anistia: { name: 'Lei nº 6.683, de 28 de agosto de 1979 (Lei da Anistia) · Planalto', url: PLANALTO + 'leis/l6683.htm', checked: 'lida', read: '2026-12-11' },
  const1988: { name: 'Constituição da República Federativa do Brasil de 1988 · Planalto', url: PLANALTO + 'constituicao/constituicao.htm', checked: 'lida', read: '2026-12-11' }
};

/**
 * Aparência: peças simples e roupas da época, sem marcas nem pessoas reais.
 * top: 'vest' | 'blouse' | 'dress' | 'shirt' | 'jacket'; bottom: 'trousers' | 'skirt-long' | 'skirt-mid';
 * hat: null | 'flatcap' | 'cloche' | 'helmet'; prop: 'paper' | 'spool' | 'ballot' | 'blueprint' | 'notebook' | 'book'.
 */
export const NPCS = [
  {
    id: 'benedito', room: 1, name: 'Benedito', role: 'tipógrafo de jornal', place: 'Rio de Janeiro', year: 1891,
    perspective: 'trabalhadores da imprensa e população negra livre depois da Abolição',
    look: { skin: '#6b4429', hair: '#1b1410', hairStyle: 'short', top: 'vest', topColor: '#3d3a36', shirt: '#eee6d2', apron: '#cdbf9f', bottom: 'trousers', bottomColor: '#2f2c2a', hat: 'flatcap', hatColor: '#4a4036', prop: 'paper', tint: '#9fc0ff' },
    who: 'Sou Benedito, tipógrafo de uma oficina de jornal no Rio de Janeiro, a capital da República. Sou um personagem fictício: o museu me criou para lembrar os trabalhadores da imprensa e a população negra livre dos primeiros anos republicanos. Meu ofício era montar, letra por letra, as notícias que circulavam pela cidade.',
    era: 'A escravidão foi abolida em 13 de maio de 1888, pela Lei Áurea, sem medidas que garantissem terra, trabalho ou escola às pessoas libertas. Em 15 de novembro de 1889, um movimento liderado por militares, com o marechal Deodoro da Fonseca à frente, derrubou a Monarquia. A Constituição de 1891 adotou a federação e o presidencialismo. Ela definiu como eleitores os cidadãos maiores de 21 anos alistados, mas proibiu o alistamento de mendigos, analfabetos, praças de pré e religiosos sujeitos a voto de obediência. Na prática, as mulheres também não votavam. Os primeiros governos enfrentaram a Revolta da Armada e a Revolução Federalista.',
    pointsTo: 'deodoro', pointLabel: 'busto de Deodoro da Fonseca',
    quiz: { question: 'Pela Constituição de 1891, quem estava proibido de se alistar como eleitor?', options: ['Os analfabetos', 'Os comerciantes', 'Os professores'], answer: 0, explanation: 'A Constituição de 1891 proibiu o alistamento de analfabetos, mendigos e praças de pré. Como a maior parte da população não sabia ler, muita gente ficou fora das eleições.' },
    sources: ['leiAurea', 'const1891']
  },
  {
    id: 'rosa', room: 2, name: 'Rosa', role: 'operária de fábrica de tecidos', place: 'São Paulo', year: 1917,
    perspective: 'operárias, operários e famílias imigrantes nas cidades que se industrializavam',
    look: { skin: '#e0b99a', hair: '#3a2418', hairStyle: 'bun', top: 'blouse', topColor: '#d9d2c2', bottom: 'skirt-long', bottomColor: '#5b4a3a', apron: '#a89a84', hat: null, prop: 'spool', tint: '#a9c4ff' },
    who: 'Sou Rosa, operária de uma fábrica de tecidos em São Paulo, filha de imigrantes. Sou uma personagem fictícia: represento as mulheres e os homens que trabalhavam longas jornadas nas fábricas que cresciam nas cidades. Conheci de perto o trabalho de crianças, o calor das máquinas e os salários baixos.',
    era: 'De 1894 a 1930, presidentes civis se revezaram com apoio das oligarquias estaduais, sobretudo de São Paulo e de Minas Gerais. A política dos governadores, articulada por Campos Sales, trocava apoio entre o governo federal e os grupos que dominavam os estados. O voto não era secreto, o que facilitava pressões sobre os eleitores. A economia dependia da exportação de café. Nas cidades cresciam as fábricas, e em 1917 uma greve geral parou São Paulo: trabalhadores pediam melhores salários e condições de trabalho. O período também teve a Guerra de Canudos, a Revolta da Vacina e a Revolta da Chibata.',
    pointsTo: 'venceslau', pointLabel: 'busto de Venceslau Brás, que governava durante as greves de 1917',
    quiz: { question: 'O que foi a greve geral de 1917, em São Paulo?', options: ['Uma paralisação de trabalhadores por salários e condições de trabalho', 'Uma revolta de marinheiros contra castigos físicos', 'A primeira eleição com voto secreto'], answer: 0, explanation: 'Em 1917, trabalhadores de fábricas e oficinas pararam São Paulo. A revolta de marinheiros contra os castigos físicos foi outra, a Revolta da Chibata, de 1910. O voto secreto só veio com o Código Eleitoral de 1932.' },
    sources: [], alsoSee: ['campos']
  },
  {
    id: 'celina', room: 3, name: 'Celina', role: 'professora e eleitora', place: 'Rio de Janeiro', year: 1933,
    perspective: 'mulheres que conquistaram o direito de votar e de ser eleitas',
    look: { skin: '#c48a64', hair: '#24170f', hairStyle: 'bob', top: 'dress', topColor: '#4e6a78', bottom: 'skirt-mid', bottomColor: '#4e6a78', hat: 'cloche', hatColor: '#2d3d45', prop: 'ballot', tint: '#9cc0ff' },
    who: 'Sou Celina, professora no Rio de Janeiro. Sou uma personagem fictícia: represento as mulheres que votaram pela primeira vez numa eleição nacional, em 1933. Guardei o meu título de eleitora como quem guarda uma conquista.',
    era: 'Em 1930, um movimento armado levou Getúlio Vargas ao poder e encerrou a Primeira República. O Código Eleitoral de 1932 criou a Justiça Eleitoral, adotou o voto secreto e reconheceu o voto das mulheres. Em 1933, mulheres votaram e foram eleitas para a Assembleia Nacional Constituinte; Carlota Pereira de Queirós foi a primeira deputada federal do país. Em 1937, Vargas instaurou a ditadura do Estado Novo, que fechou o Congresso e censurou a imprensa. Em 1943, a Consolidação das Leis do Trabalho reuniu as leis trabalhistas. Vargas foi deposto em 1945.',
    pointsTo: 'vargas', pointLabel: 'busto de Getúlio Vargas',
    quiz: { question: 'Que lei garantiu o voto das mulheres em todo o Brasil?', options: ['A Constituição de 1891', 'O Código Eleitoral de 1932', 'A Constituição de 1988'], answer: 1, explanation: 'O Código Eleitoral de 1932 reconheceu o voto feminino e adotou o voto secreto. As mulheres votaram nacionalmente pela primeira vez em 1933.' },
    sources: ['codigo1932', 'clt']
  },
  {
    id: 'raimundo', room: 4, name: 'Raimundo', role: 'candango, operário da construção de Brasília', place: 'Brasília', year: 1960,
    perspective: 'migrantes que deixaram o Nordeste e outras regiões para trabalhar nas grandes obras',
    look: { skin: '#8d5a3b', hair: '#1d1712', hairStyle: 'short', top: 'shirt', topColor: '#7d8f6a', bottom: 'trousers', bottomColor: '#3f4a5a', hat: 'helmet', hatColor: '#e1c35a', prop: 'blueprint', tint: '#a2c6ff' },
    who: 'Sou Raimundo, candango. Saí do Nordeste para trabalhar nas obras de Brasília. Sou um personagem fictício: represento os milhares de migrantes que ergueram a nova capital e depois continuaram vivendo em volta dela.',
    era: 'A Constituição de 1946 restabeleceu as eleições diretas e as liberdades políticas depois do Estado Novo. Vargas voltou à Presidência eleito em 1951, e em 1953 foi criada a Petrobras. Juscelino Kubitschek governou com um plano de metas de desenvolvimento e inaugurou Brasília em 21 de abril de 1960. O período teve crises políticas, como a de 1954 e a renúncia de Jânio Quadros em 1961. Em 1964, um golpe civil-militar depôs o presidente João Goulart.',
    pointsTo: 'jk', pointLabel: 'busto de Juscelino Kubitschek',
    quiz: { question: 'Quando Brasília foi inaugurada como capital do país?', options: ['15 de novembro de 1889', '21 de abril de 1960', '5 de outubro de 1988'], answer: 1, explanation: 'Brasília foi inaugurada em 21 de abril de 1960, no governo de Juscelino Kubitschek. A capital saiu do Rio de Janeiro.' },
    sources: ['const1946']
  },
  {
    id: 'lucia', room: 5, name: 'Lúcia', role: 'revisora de jornal', place: 'Rio de Janeiro', year: 1968,
    perspective: 'a imprensa, os estudantes e a sociedade civil durante a ditadura',
    look: { skin: '#d8a982', hair: '#4a2c1a', hairStyle: 'long', top: 'jacket', topColor: '#6e5a48', shirt: '#e8e2d4', bottom: 'skirt-mid', bottomColor: '#38404a', hat: null, prop: 'notebook', tint: '#a6c2ff' },
    who: 'Sou Lúcia, revisora de um jornal no Rio de Janeiro. Sou uma personagem fictícia: represento quem trabalhou na imprensa num tempo em que reportagens eram cortadas pela censura antes de chegar às bancas.',
    era: 'Em 1964, um golpe civil-militar depôs o presidente João Goulart. Os presidentes passaram a ser escolhidos de forma indireta, e atos institucionais ampliaram o poder do governo. O Ato Institucional número 5, de dezembro de 1968, permitiu fechar o Congresso, cassar mandatos e suspendeu o habeas corpus nos crimes políticos. Houve censura, prisões, tortura e mortes, investigadas depois pela Comissão Nacional da Verdade. A Lei da Anistia foi aprovada em 1979. Em 1984, a campanha Diretas Já reuniu multidões, mas a emenda das eleições diretas foi rejeitada, e em 1985 um presidente civil foi escolhido pelo Colégio Eleitoral.',
    pointsTo: 'costa', pointLabel: 'busto de Artur da Costa e Silva, que governava quando o AI-5 foi editado',
    quiz: { question: 'O que o Ato Institucional nº 5 (AI-5), de 1968, permitiu?', options: ['Fechar o Congresso e suspender o habeas corpus nos crimes políticos', 'Eleger o presidente pelo voto direto', 'Garantir o voto das mulheres'], answer: 0, explanation: 'O AI-5 deu ao governo o poder de fechar o Congresso, cassar mandatos e suspender o habeas corpus nos crimes políticos. Os atos institucionais foram revogados por uma emenda constitucional de 1978, com efeito a partir de 1979.' },
    sources: ['ai5', 'anistia']
  },
  {
    id: 'iara', room: 6, name: 'Iara', role: 'professora e mesária', place: 'Brasil', year: 1989,
    perspective: 'a cidadania ampliada pela Constituição de 1988',
    look: { skin: '#a4704c', hair: '#0f0b08', hairStyle: 'long', top: 'shirt', topColor: '#2f7a6a', bottom: 'trousers', bottomColor: '#2c3e50', hat: null, prop: 'book', tint: '#a4c8ff' },
    who: 'Sou Iara, professora e mesária nas eleições. Sou uma personagem fictícia: represento quem ajuda a fazer a democracia funcionar no dia a dia, da sala de aula à seção eleitoral.',
    era: 'Em 1985 terminou o ciclo de presidentes militares, e José Sarney assumiu depois da doença de Tancredo Neves. A Assembleia Nacional Constituinte promulgou a nova Constituição em 5 de outubro de 1988. Ela ampliou direitos sociais, tornou o voto facultativo para jovens de 16 e 17 anos, para pessoas com mais de 70 anos e para analfabetos, e reconheceu os direitos dos povos indígenas às terras que tradicionalmente ocupam. Em 1989 aconteceu a primeira eleição direta para presidente desde 1960. Depois vieram o Plano Real, em 1994, a urna eletrônica, usada pela primeira vez em 1996, e dois processos de impeachment, em 1992 e em 2016.',
    pointsTo: 'sarney', pointLabel: 'busto de José Sarney, primeiro presidente civil depois da ditadura',
    quiz: { question: 'Pela Constituição de 1988, a partir de que idade uma pessoa pode votar?', options: ['16 anos', '18 anos', '21 anos'], answer: 0, explanation: 'O voto é obrigatório dos 18 aos 70 anos e facultativo aos 16 e 17 anos, depois dos 70 e para analfabetos.' },
    sources: ['const1988']
  }
];

export const npcForRoom = room => NPCS.find(n => n.room === room) || null;
export const npcById = id => NPCS.find(n => n.id === id) || null;

const list = names => names.length <= 1 ? (names[0] || '') : names.slice(0, -1).join(', ') + ' e ' + names[names.length - 1];

/**
 * Resposta para "O que posso conhecer nesta sala?", montada a partir do acervo
 * real da sala (presidentes, cantina e passagens), sem texto inventado.
 * `members`: [{id, name}] da sala; `period`: {refLabel}; `currency`: {name};
 * `last`: true na última sala.
 */
export function roomGuide(npc, { members = [], period = null, currency = null, last = false } = {}) {
  const names = members.map(m => m.name);
  const parts = [];
  if (names.length) parts.push(`Nesta sala estão ${names.length === 1 ? 'o busto' : 'os bustos'} de ${list(names)}. Aproxime-se de cada busto para ler a ficha e ouvir a narração.`);
  const target = members.find(m => m.id === npc.pointsTo);
  if (target) parts.push(`Comece pelo ${npc.pointLabel}: posso mostrar o caminho.`);
  parts.push('Perto da entrada, à direita, o totem do quiz testa o que você aprendeu.');
  if (period) parts.push(`À esquerda da entrada fica a cantina da época, com o cardápio de ${period.refLabel}${currency ? ', em ' + currency.name : ''}.`);
  parts.push(last ? 'No fundo da sala está a saída que conclui a visita.' : 'No fundo da sala, a escada e o elevador levam à próxima época.');
  return parts.join(' ');
}

/** Texto de cada tópico do diálogo. */
export function npcAnswer(npc, topic, context = {}) {
  if (topic === 'who') return npc.who;
  if (topic === 'era') return npc.era;
  if (topic === 'room') return roomGuide(npc, context);
  return '';
}

/** Confere a resposta do quiz do personagem; não mexe em pontos nem em carteira. */
export function checkNpcQuiz(npc, choice) {
  const correct = Number(choice) === npc.quiz.answer;
  return { correct, answer: npc.quiz.options[npc.quiz.answer], explanation: npc.quiz.explanation };
}

/** Fontes do personagem: documentos citados mais a ficha do presidente indicado. */
export function npcSources(npc, catalog = []) {
  const out = npc.sources.map(k => NPC_SOURCES[k]).filter(Boolean);
  // Biografias do acervo: o presidente indicado e outros citados na conversa (`alsoSee`).
  for (const id of [npc.pointsTo, ...(npc.alsoSee || [])]) {
    const p = catalog.find(c => c.id === id);
    if (p?.source) out.push({ name: (p.sourceName || 'Biografia') + ' · ' + p.name, url: p.source, checked: 'acervo' });
  }
  return out;
}
