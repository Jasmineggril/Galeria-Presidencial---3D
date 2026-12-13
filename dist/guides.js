/** Guias históricos das seis salas: personagens educativos translúcidos.
 *
 * Módulo puro (sem DOM), testado em Node. Cada guia representa um PERFIL SOCIAL
 * da época (tipógrafo, professora, operária, candango, jornalista, mesária),
 * não uma pessoa histórica identificada. Nenhuma fala é citação real.
 *
 * Cada trecho de resposta tem um tipo (`kind`):
 *   'fato'          → fato documentado; `basis` aponta a ficha do acervo
 *                     ({panel, evidence}: trecho literal da narração em catalog.js)
 *                     ou um documento oficial ({source}: chave de GUIDE_SOURCES);
 *   'simplificacao' → síntese pedagógica de fatos documentados (também com `basis`);
 *   'dramatizacao'  → fala do personagem, criada para a visita (sem valor de fonte);
 *   'museu'         → elemento de ambientação da sala, inspirado na época (não é peça original).
 * Os testes conferem que todo trecho de 'fato' ou 'simplificacao' tem base, que os
 * trechos do acervo existem literalmente e que as fontes oficiais estão cadastradas.
 */
import {CATALOG, SPECIALS, ROOMS} from './catalog.js';
import {periodByRoom, currencyById, SOURCES as HISTORY_SOURCES} from './history-data.js';
import {MISSIONS} from './ranking.js';

export const GUIDE_NOTICE = 'Personagem educativa historicamente contextualizada. Representa um perfil social da época, não uma pessoa histórica real. As falas são dramatização; os fatos citados indicam a ficha do acervo ou o documento oficial em que se apoiam.';

/** Documentos oficiais citados pelos guias. `checked`: 'lida' = página aberta e
 * conferida durante a pesquisa (título, data e assunto); 'portal' = página
 * institucional de referência, aberta, sem conferência trecho a trecho. */
export const GUIDE_SOURCES = {
  decreto1: {name: 'Decreto nº 1, de 15 de novembro de 1889 (proclama provisoriamente a República Federativa)', url: 'https://www.planalto.gov.br/ccivil_03/decreto/1851-1899/d0001.htm', checked: 'lida', read: '2026-12-12'},
  decreto119a: {name: 'Decreto nº 119-A, de 7 de janeiro de 1890 (separação entre Estado e Igreja; liberdade de culto)', url: 'https://www.planalto.gov.br/ccivil_03/decreto/1851-1899/d119-a.htm', checked: 'lida', read: '2026-12-12'},
  leiAurea: {name: 'Lei nº 3.353, de 13 de maio de 1888 (Lei Áurea)', url: 'https://www.planalto.gov.br/ccivil_03/leis/lim/lim3353.htm', checked: 'lida', read: '2026-12-12'},
  c1891: {name: 'Constituição de 24 de fevereiro de 1891', url: 'https://www.planalto.gov.br/ccivil_03/constituicao/constituicao91.htm', checked: 'lida', read: '2026-12-12'},
  codigo1932: {name: 'Decreto nº 21.076, de 24 de fevereiro de 1932 (Código Eleitoral; cria a Justiça Eleitoral)', url: 'https://www.planalto.gov.br/ccivil_03/decreto/1930-1949/d21076.htm', checked: 'lida', read: '2026-12-12'},
  c1934: {name: 'Constituição de 16 de julho de 1934', url: 'https://www.planalto.gov.br/ccivil_03/constituicao/constituicao34.htm', checked: 'lida', read: '2026-12-12'},
  c1937: {name: 'Constituição de 10 de novembro de 1937 (Estado Novo)', url: 'https://www.planalto.gov.br/ccivil_03/constituicao/constituicao37.htm', checked: 'lida', read: '2026-12-12'},
  clt: {name: 'Decreto-Lei nº 5.452, de 1º de maio de 1943 (Consolidação das Leis do Trabalho)', url: 'https://www.planalto.gov.br/ccivil_03/decreto-lei/del5452.htm', checked: 'lida', read: '2026-12-12'},
  c1946: {name: 'Constituição de 18 de setembro de 1946', url: 'https://www.planalto.gov.br/ccivil_03/constituicao/constituicao46.htm', checked: 'lida', read: '2026-12-12'},
  petrobras: {name: 'Lei nº 2.004, de 3 de outubro de 1953 (política do petróleo; cria a Petrobras)', url: 'https://www.planalto.gov.br/ccivil_03/leis/l2004.htm', checked: 'lida', read: '2026-12-12'},
  ai1: {name: 'Ato Institucional nº 1, de 9 de abril de 1964', url: 'https://www.planalto.gov.br/ccivil_03/ait/ait-01-64.htm', checked: 'lida', read: '2026-12-12'},
  ai2: {name: 'Ato Institucional nº 2, de 27 de outubro de 1965', url: 'https://www.planalto.gov.br/ccivil_03/ait/ait-02-65.htm', checked: 'lida', read: '2026-12-12'},
  ai5: {name: 'Ato Institucional nº 5, de 13 de dezembro de 1968', url: 'https://www.planalto.gov.br/ccivil_03/ait/ait-05-68.htm', checked: 'lida', read: '2026-12-12'},
  anistia: {name: 'Lei nº 6.683, de 28 de agosto de 1979 (Lei da Anistia)', url: 'https://www.planalto.gov.br/ccivil_03/leis/l6683.htm', checked: 'lida', read: '2026-12-12'},
  cnv: {name: 'Comissão Nacional da Verdade · portal do relatório final (Memórias Reveladas)', url: 'http://cnv.memoriasreveladas.gov.br/', checked: 'portal', read: '2026-12-12'},
  ec26: {name: 'Emenda Constitucional nº 26, de 27 de novembro de 1985 (convoca a Assembleia Nacional Constituinte)', url: 'https://www.planalto.gov.br/ccivil_03/constituicao/emendas/emc_anterior1988/emc26-85.htm', checked: 'lida', read: '2026-12-12'},
  c1988: {name: 'Constituição da República Federativa do Brasil de 1988', url: 'https://www.planalto.gov.br/ccivil_03/constituicao/constituicao.htm', checked: 'lida', read: '2026-12-12'},
  racismo: {name: 'Lei nº 7.716, de 5 de janeiro de 1989 (crimes de preconceito de raça ou de cor)', url: 'https://www.planalto.gov.br/ccivil_03/leis/l7716.htm', checked: 'lida', read: '2026-12-12'},
  eca: {name: 'Lei nº 8.069, de 13 de julho de 1990 (Estatuto da Criança e do Adolescente)', url: 'https://www.planalto.gov.br/ccivil_03/leis/l8069.htm', checked: 'lida', read: '2026-12-12'},
  sus: {name: 'Lei nº 8.080, de 19 de setembro de 1990 (Sistema Único de Saúde)', url: 'https://www.planalto.gov.br/ccivil_03/leis/l8080.htm', checked: 'lida', read: '2026-12-12'},
  real: {name: 'Lei nº 9.069, de 29 de junho de 1995 (Plano Real)', url: 'https://www.planalto.gov.br/ccivil_03/leis/l9069.htm', checked: 'lida', read: '2026-12-12'},
  bcbReformas: {name: HISTORY_SOURCES.bcbReformas.name, url: HISTORY_SOURCES.bcbReformas.url, checked: 'lida', read: HISTORY_SOURCES.bcbReformas.read}
};

export const KIND_LABELS = {
  fato: 'Fato documentado',
  simplificacao: 'Simplificação pedagógica',
  dramatizacao: 'Dramatização educativa',
  museu: 'Ambientação do museu'
};

/** Opções de diálogo, na ordem em que aparecem no painel. */
export const TOPICS = [
  {id: 'quem', label: 'Quem representa esta época?'},
  {id: 'aconteceu', label: 'O que aconteceu neste período?'},
  {id: 'transformacoes', label: 'Quais transformações marcaram esse momento histórico?'},
  {id: 'presidentes', label: 'Quais presidentes posso conhecer aqui?'},
  {id: 'observar', label: 'O que devo observar nesta sala?'},
  {id: 'contexto', label: 'Você pode me explicar melhor este contexto?'}
];

// Atalhos de escrita.
const D = text => ({kind: 'dramatizacao', text});
const F = (text, ...basis) => ({kind: 'fato', text, basis});
const S = (text, ...basis) => ({kind: 'simplificacao', text, basis});
const P = (panel, evidence) => ({panel, evidence});
const L = source => ({source});

/* Aparência: cada peça descrita aqui é desenhada por guide-model.js. As cores
 * seguem tecidos comuns da época; o efeito translúcido é aplicado por cima. */
export const GUIDES = [
  {
    id: 'tipografo', room: 1,
    role: 'Tipógrafo da imprensa carioca',
    short: 'O tipógrafo',
    profile: 'Trabalhador das oficinas que compunham, letra por letra, as páginas dos jornais do Rio de Janeiro, capital do país, quando a República foi proclamada.',
    look: {
      description: 'Homem adulto de bigode, camisa clara de mangas arregaçadas, colete escuro, avental de oficina e componedor (régua de compor tipos) na mão.',
      skin: '#a87652', hair: '#1f1a17', hairStyle: 'short', facialHair: 'mustache',
      garments: ['shirt-rolled', 'vest', 'apron', 'trousers', 'boots'], prop: 'composing-stick',
      colors: {shirt: '#e9e2cf', vest: '#2f2a26', apron: '#cfc3a6', trousers: '#3a3530', shoes: '#2a1f17'}
    },
    greeting: [
      D('Bem-vindo à Sala 01. Eu represento os tipógrafos, que montavam letra por letra os jornais do Rio de Janeiro. As notícias sobre a queda da Monarquia passaram pelas nossas mãos antes de chegar às ruas.'),
      D('Sou uma personagem educativa, não uma pessoa histórica real. Pergunte o que quiser: os fatos que conto estão nas fichas do acervo e em documentos oficiais.')
    ],
    answers: {
      quem: [
        D('Eu represento um trabalhador da imprensa. Escolhemos esse perfil porque os jornais da capital acompanharam e debateram cada passo do novo regime.'),
        S('A imprensa ajuda a imaginar a época, mas não resume a sociedade: a participação política era limitada, e quem não sabia ler ficava fora do voto.', P('floriano', 'A República ainda tinha participação eleitoral limitada'), L('c1891')),
        F('Os governantes desta sala foram dois militares: Deodoro da Fonseca, que chefiou o governo provisório a partir de novembro de 1889, e Floriano Peixoto, que assumiu em 1891.', P('deodoro', 'passei a chefiar o governo provisório'), P('floriano', 'Assumi a Presidência em 1891'))
      ],
      aconteceu: [
        F('Em 15 de novembro de 1889, um movimento liderado por Deodoro da Fonseca encerrou a Monarquia. No mesmo dia, o Decreto nº 1 proclamou provisoriamente a República Federativa.', P('deodoro', 'liderei o movimento que encerrou a Monarquia'), L('decreto1')),
        F('Em 7 de janeiro de 1890, o Decreto nº 119-A separou o Estado da Igreja e garantiu a liberdade de culto.', L('decreto119a')),
        F('Em 24 de fevereiro de 1891 foi promulgada a primeira Constituição republicana, e Deodoro foi eleito pelo Congresso.', L('c1891'), P('deodoro', 'fui eleito pelo Congresso')),
        F('Depois de dissolver o Congresso e perder apoio, Deodoro renunciou em novembro de 1891. Floriano Peixoto assumiu e enfrentou a Revolta da Armada e a Revolução Federalista.', P('deodoro', 'Depois de dissolver o Congresso e perder apoio, renunciei em novembro de 1891'), P('floriano', 'Enfrentei a Revolta da Armada e a Revolução Federalista')),
        F('Em 1894, Floriano transmitiu o cargo a Prudente de Morais, o primeiro civil na Presidência da República.', P('floriano', 'Em 1894, transmiti o cargo a Prudente de Morais'))
      ],
      transformacoes: [
        F('A República adotou o federalismo: as antigas províncias passaram a formar os Estados Unidos do Brasil. A Constituição de 1891 também instituiu o presidencialismo.', L('decreto1'), L('c1891'), P('deodoro', 'estabeleceu o federalismo e o presidencialismo')),
        F('A Constituição de 1891 proibia o alistamento eleitoral de analfabetos, mendigos, praças de pré e religiosos de ordens monásticas.', L('c1891')),
        S('Por isso, apesar do voto direto, só uma pequena parte da população escolhia seus governantes.', P('deodoro', 'Essa transformação não garantiu participação política para toda a população')),
        F('A escravidão tinha sido abolida pouco antes, em 13 de maio de 1888. A Lei Áurea tem apenas dois artigos e não previa terra, educação ou qualquer apoio às pessoas libertadas.', L('leiAurea')),
        F('Os primeiros anos do regime também tiveram forte especulação financeira.', P('deodoro', 'Meu governo enfrentou especulação financeira'))
      ],
      contexto: [
        S('Pense na República nascente como uma casa em construção: as regras novas estavam no papel, mas as decisões continuavam nas mãos de poucos.', P('floriano', 'A República ainda tinha participação eleitoral limitada')),
        S('Militares e grupos políticos dos estados disputavam o rumo do regime. Os conflitos armados de 1893 a 1895 mostram que a ordem republicana ainda não estava consolidada.', P('floriano', 'conflitos que revelaram fortes disputas sobre o rumo do novo regime')),
        S('A repressão e a concentração de poder também fazem parte desta história, e não apenas os decretos e a Constituição.', P('floriano', 'A repressão e a concentração de poder também marcaram esses anos'))
      ]
    },
    reflect: [
      'Quem podia votar pela Constituição de 1891, e quem ficava de fora?',
      'Por que a separação entre Estado e Igreja foi uma mudança importante?',
      'A troca de regime em 1889 contou com ampla participação popular? Que pistas as fichas dão?'
    ],
    route: 'Comece pelo busto de Deodoro e procure na ficha o motivo da renúncia de 1891. Depois conheça Floriano e compare os dois governos.'
  },
  {
    id: 'professora', room: 2,
    role: 'Professora primária normalista',
    short: 'A professora',
    profile: 'Professora formada em escola normal, que ensinava a ler e escrever nas cidades da Primeira República, quando quem não sabia ler não podia votar.',
    look: {
      description: 'Mulher adulta de cabelo preso em coque, blusa clara de gola alta e mangas longas, saia longa escura, broche e um livro de leitura nas mãos.',
      skin: '#8a5a3b', hair: '#1f1a17', hairStyle: 'bun',
      garments: ['blouse-high', 'skirt-long', 'shoes'], prop: 'book',
      colors: {shirt: '#efe8d6', skirt: '#2b2f3a', shoes: '#2a1f17', brooch: '#b08d57'}
    },
    greeting: [
      D('Bem-vindo à Sala 02. Eu represento as professoras primárias formadas nas escolas normais. Ensinar a ler, nesta época, também tinha a ver com política: quem não sabia ler não podia votar.'),
      D('Sou uma personagem educativa, não uma pessoa histórica real. Minhas falas são dramatização; os fatos estão nas fichas do acervo e na Constituição de 1891.')
    ],
    answers: {
      quem: [
        D('Eu represento quem trabalhava com educação nas cidades que cresciam. Escolhemos esse perfil porque a escola e o voto estavam ligados.'),
        F('A Constituição de 1891 excluía os analfabetos do alistamento eleitoral.', L('c1891')),
        F('Neste período também foram criadas as Escolas de Aprendizes Artífices, um marco da educação profissional federal.', P('nilo', 'criação das Escolas de Aprendizes Artífices')),
        F('A sala reúne onze presidentes civis e militares, de Prudente de Morais, o primeiro presidente civil, a Washington Luís, deposto em 1930.', P('prudente', 'primeiro presidente civil da República'), P('washington', 'Fui deposto em outubro daquele ano'))
      ],
      aconteceu: [
        F('Expedições militares destruíram a comunidade de Canudos, no sertão baiano, com grande violência.', P('prudente', 'Expedições militares destruíram a comunidade de Canudos')),
        F('Campos Sales articulou a política dos governadores, apoiada em acordos com dirigentes estaduais.', P('campos', 'articulei a política dos governadores')),
        F('No Rio de Janeiro, reformas urbanas e sanitárias transformaram a cidade, mas remoções atingiram a população pobre. A Revolta da Vacina, em 1904, aconteceu nesse contexto.', P('rodrigues', 'remoções e imposições atingiram especialmente a população pobre'), P('rodrigues', 'A Revolta da Vacina, em 1904')),
        F('Marinheiros se rebelaram contra os castigos físicos na Marinha, na Revolta da Chibata.', P('hermes', 'Revolta da Chibata, contra os castigos físicos na Marinha')),
        F('Em 1917, o Brasil entrou na Primeira Guerra Mundial, e greves de trabalhadores marcaram o ano. Em 1918, a epidemia de gripe agravou as condições de vida.', P('venceslau', 'Em 1917, o Brasil entrou no conflito contra a Alemanha'), P('venceslau', 'como as greves de 1917'), P('venceslau', 'Em 1918, a epidemia de gripe')),
        F('Levantes tenentistas, como o dos Dezoito do Forte em 1922 e a revolta de 1924, e a Coluna Prestes desafiaram o governo.', P('epitacio', 'A revolta dos Dezoito do Forte, em 1922'), P('bernardes', 'incluindo a revolta de 1924 e o avanço da Coluna Prestes')),
        F('Em outubro de 1930, Washington Luís foi deposto, encerrando a Primeira República.', P('washington', 'Fui deposto em outubro daquele ano'))
      ],
      transformacoes: [
        F('A economia dependia das exportações agrícolas, sobretudo do café, e o governo investiu em ferrovias e portos.', P('afonso', 'especialmente do café'), P('afonso', 'a expansão das ferrovias, o reaparelhamento dos portos')),
        F('As atividades industriais se expandiram nos anos da Primeira Guerra, junto com inflação e dificuldades de abastecimento.', P('venceslau', 'O período teve expansão de atividades industriais')),
        F('A crise econômica mundial de 1929 atingiu as exportações de café.', P('washington', 'crise econômica mundial iniciada em 1929, que atingiu as exportações de café')),
        S('As cidades mudaram rápido, mas o voto continuou restrito: muitos brasileiros seguiam excluídos das decisões públicas.', P('campos', 'muitos brasileiros continuavam excluídos do voto e das decisões públicas'))
      ],
      contexto: [
        S('Os grandes proprietários e as elites de cada estado controlavam a política local e negociavam apoio com o governo federal. É isso que chamamos de poder das oligarquias.', P('campos', 'Essa organização fortaleceu as oligarquias e restringiu a competição política')),
        S('Costuma-se falar em “café com leite” para os acordos entre São Paulo e Minas Gerais. Os acordos entre as elites estaduais, porém, eram instáveis, e a sucessão de 1930 dividiu essas alianças.', P('washington', 'A sucessão presidencial dividiu alianças entre as elites estaduais')),
        S('Revoltas populares e militares mostram que muitos grupos contestavam essa ordem. Ela não era aceita por todos.', P('hermes', 'O período também reuniu conflitos sociais e resistência ao poder das elites'))
      ]
    },
    reflect: [
      'Por que saber ler fazia diferença para participar da política nesta época?',
      'O que as revoltas de Canudos, da Vacina e da Chibata têm em comum?',
      'Como a dependência do café influenciou a crise de 1929 e 1930?'
    ],
    route: 'Percorra os bustos em ordem e anote, em cada ficha, um conflito social. No fim, compare as anotações com a crise de 1930.'
  },
  {
    id: 'operaria', room: 3,
    role: 'Operária da indústria têxtil',
    short: 'A operária',
    profile: 'Trabalhadora das fábricas que cresciam nas cidades, no período da industrialização, das novas leis trabalhistas e do Estado Novo.',
    look: {
      description: 'Mulher adulta com lenço amarrado no cabelo, vestido simples de algodão abaixo do joelho, avental de fábrica, sapatos baixos e um carretel de linha na mão.',
      skin: '#5a3a2b', hair: '#1f1a17', hairStyle: 'scarf',
      garments: ['dress-work', 'apron', 'shoes'], prop: 'spool',
      colors: {shirt: '#6f7f86', apron: '#e4dccb', shoes: '#2a1f17', scarf: '#9a4a3a'}
    },
    greeting: [
      D('Bem-vindo à Sala 03. Eu represento as operárias das fábricas de tecido. Neste período, as leis trabalhistas mudaram a vida de quem trabalhava nas cidades, mas também houve anos de ditadura.'),
      D('Sou uma personagem educativa, não uma pessoa histórica real. O que conto sobre leis e governos está nas fichas do acervo e nos textos oficiais.')
    ],
    answers: {
      quem: [
        D('Eu represento as trabalhadoras da indústria. Escolhemos esse perfil porque a industrialização e as leis do trabalho estão no centro deste período.'),
        F('A legislação trabalhista e a industrialização marcaram o governo Vargas. A CLT foi aprovada em 1º de maio de 1943.', P('vargas', 'A industrialização e a legislação trabalhista também marcaram esse período, incluindo a CLT'), L('clt')),
        F('A sala tem dois presidentes: Getúlio Vargas, que governou de 1930 a 1945, e José Linhares, presidente do Supremo Tribunal Federal, que conduziu a transição de 1945 e 1946.', P('vargas', 'Cheguei ao poder em 1930'), P('linhares', 'Como presidente do Supremo Tribunal Federal'))
      ],
      aconteceu: [
        F('Depois da deposição de Washington Luís, uma junta governativa transferiu o poder a Getúlio Vargas em 3 de novembro de 1930. Ele chefiou um governo provisório.', P('junta1930', 'O poder foi transferido a Getúlio Vargas em 3 de novembro'), P('vargas', 'chefiei um governo provisório')),
        F('O Código Eleitoral de 1932 criou a Justiça Eleitoral e estabeleceu o voto secreto. Ele também reconheceu como eleitor o cidadão maior de 21 anos sem distinção de sexo, permitindo o voto das mulheres.', L('codigo1932')),
        F('Em 16 de julho de 1934 foi promulgada uma nova Constituição, e Vargas foi eleito indiretamente.', L('c1934'), P('vargas', 'Fui eleito indiretamente em 1934')),
        F('Em 10 de novembro de 1937, Vargas instaurou a ditadura do Estado Novo, com censura e repressão, e impôs uma nova Constituição.', L('c1937'), P('vargas', 'em 1937 estabeleci a ditadura do Estado Novo, com censura e repressão')),
        F('Vargas foi deposto em outubro de 1945. José Linhares conduziu as eleições de dezembro, que escolheram presidente e representantes para a Assembleia Constituinte.', P('linhares', 'após a deposição de Getúlio Vargas, em outubro de 1945'), P('linhares', 'conduziu a transição e as eleições de dezembro daquele ano'))
      ],
      transformacoes: [
        F('Leis trabalhistas foram reunidas na Consolidação das Leis do Trabalho, a CLT.', L('clt'), P('vargas', 'incluindo a CLT')),
        F('A criação da Justiça Eleitoral e o voto secreto mudaram as regras das eleições, e as mulheres passaram a poder votar.', L('codigo1932')),
        F('A moeda mudou: em 1º de novembro de 1942, o cruzeiro substituiu o mil-réis.', L('bcbReformas')),
        S('O governo concentrou poder no Executivo federal e passou a intervir mais na economia e nas relações entre patrões e empregados.', P('vargas', 'A industrialização e a legislação trabalhista também marcaram esse período'), L('c1937'))
      ],
      contexto: [
        S('Este período mistura coisas que parecem contraditórias: direitos trabalhistas avançaram, mas a partir de 1937 não havia eleições livres, e a imprensa era censurada.', P('vargas', 'em 1937 estabeleci a ditadura do Estado Novo, com censura e repressão')),
        S('Por isso, é importante distinguir as fases: governo provisório, governo constitucional e ditadura.', P('vargas', 'É essencial distinguir meus diferentes períodos e suas formas de exercício do poder')),
        S('A transição de 1945 e 1946 abriu caminho para uma nova Constituição.', P('linhares', 'Esse período breve ajuda a compreender a passagem do Estado Novo para uma nova ordem constitucional'))
      ]
    },
    reflect: [
      'Como os direitos trabalhistas e a censura do Estado Novo podem ter existido ao mesmo tempo?',
      'O que mudou nas eleições com o Código Eleitoral de 1932?',
      'Por que é importante separar as diferentes fases do governo Vargas?'
    ],
    route: 'Leia a ficha de Vargas e anote as três fases do governo. Depois veja como a ficha de Linhares explica a transição de 1945.'
  },
  {
    id: 'candango', room: 4,
    role: 'Candango, trabalhador da construção de Brasília',
    short: 'O candango',
    profile: 'Um dos milhares de trabalhadores, chamados candangos, que ergueram Brasília no governo de Juscelino Kubitschek.',
    look: {
      description: 'Homem adulto com chapéu de abas, camisa de trabalho de mangas curtas, calça de brim, botinas e uma planta da obra enrolada na mão.',
      skin: '#8a5a3b', hair: '#1f1a17', hairStyle: 'short',
      garments: ['shirt-short', 'trousers', 'boots', 'hat'], prop: 'blueprint',
      colors: {shirt: '#b7a27a', trousers: '#3d4a5a', shoes: '#3a2a1a', hat: '#c9b48a'}
    },
    greeting: [
      D('Bem-vindo à Sala 04. Eu represento os candangos, os trabalhadores que construíram Brasília. Mas este período não foi só a nova capital: o país voltou a ter eleições, e também viveu crises políticas.'),
      D('Sou uma personagem educativa, não uma pessoa histórica real. Os fatos que conto estão nas fichas do acervo e nos textos oficiais.')
    ],
    answers: {
      quem: [
        D('Eu represento quem trabalhou nas obras. Escolhemos esse perfil porque a construção de Brasília virou o símbolo do desenvolvimento deste período.'),
        F('A construção de Brasília envolveu arquitetos, engenheiros e milhares de trabalhadores, os candangos. A nova capital foi inaugurada em 21 de abril de 1960.', P('jk', 'milhares de trabalhadores, os candangos'), P('jk', 'a nova capital foi inaugurada em 21 de abril de 1960')),
        F('A sala reúne presidentes eleitos e interinos: de Eurico Gaspar Dutra, eleito em 1945, a João Goulart, deposto pelo golpe de 1964.', P('dutra', 'militar eleito pelo voto direto'), P('goulart', 'Em 1964, um golpe civil-militar me retirou do poder'))
      ],
      aconteceu: [
        F('A Constituição de 18 de setembro de 1946 restabeleceu instituições democráticas após o Estado Novo.', L('c1946'), P('dutra', 'restabeleceu instituições democráticas após o Estado Novo')),
        F('Getúlio Vargas voltou à Presidência pelo voto direto em 1951. Em seu governo foi criada a Petrobras, pela Lei nº 2.004, de 3 de outubro de 1953.', P('vargas', 'voltei à Presidência pelo voto direto em 1951'), L('petrobras')),
        F('Uma grave crise política antecedeu o suicídio de Vargas, em agosto de 1954. Em 1955, a disputa em torno da posse de Juscelino Kubitschek levou às breves presidências de Carlos Luz e Nereu Ramos.', P('vargas', 'Uma grave crise política antecedeu meu suicídio em 1954'), P('cafe', 'A crise sucessória levou às breves passagens de Carlos Luz e Nereu Ramos')),
        F('Juscelino governou de 1956 a 1961 com o Plano de Metas, que investiu em energia, transportes e indústria.', P('jk', 'Meu governo promoveu o Plano de Metas, com investimentos em energia, transportes e indústria')),
        F('Jânio Quadros renunciou em 1961. A posse de João Goulart só foi possível com a adoção do parlamentarismo, e um plebiscito restabeleceu o presidencialismo em 1963.', P('janio', 'Renunciei em agosto'), P('goulart', 'Um plebiscito restabeleceu o presidencialismo em 1963')),
        F('Em 1964, um golpe civil-militar depôs Goulart.', P('goulart', 'Em 1964, um golpe civil-militar me retirou do poder'))
      ],
      transformacoes: [
        F('O crescimento econômico do Plano de Metas veio acompanhado de inflação e dificuldades de financiamento.', P('jk', 'O crescimento econômico veio acompanhado de inflação e dificuldades de financiamento')),
        F('A capital do país mudou do Rio de Janeiro para Brasília, inaugurada em 21 de abril de 1960.', P('jk', 'a nova capital foi inaugurada em 21 de abril de 1960')),
        F('A Constituição de 1946 restabeleceu as eleições, mas manteve a proibição de que analfabetos se alistassem como eleitores.', L('c1946')),
        F('Goulart defendeu reformas de base, com propostas agrárias, educacionais e tributárias.', P('goulart', 'Meu governo defendeu reformas de base, incluindo propostas agrárias, educacionais e tributárias'))
      ],
      contexto: [
        S('Foi um período democrático, com eleições e Congresso funcionando. Mesmo assim, a democracia conviveu com restrições: o governo Dutra reprimiu atividades comunistas e sindicais.', P('dutra', 'reprimiu atividades comunistas e sindicais')),
        S('As crises de 1954, 1955 e 1961 mostram que a sucessão presidencial era frágil.', P('nereu', 'A crise mostrou a fragilidade da sucessão presidencial naquele momento')),
        S('Ao estudar Brasília, observe também os custos, as desigualdades e as disputas, não apenas as obras.', P('jk', 'observe tanto as transformações materiais quanto os custos, desigualdades e disputas'))
      ]
    },
    reflect: [
      'Por que Brasília se tornou o símbolo do governo Juscelino Kubitschek?',
      'O que as crises de 1954, 1955 e 1961 revelam sobre a democracia de 1946?',
      'Quem podia e quem não podia votar sob a Constituição de 1946?'
    ],
    route: 'Siga a sequência de presidentes de 1954 a 1956 e descubra por que houve tantos governos em tão pouco tempo. Depois visite a ficha de Juscelino.'
  },
  {
    id: 'jornalista', room: 5,
    role: 'Jornalista de redação',
    short: 'A jornalista',
    profile: 'Profissional de imprensa que trabalhou numa redação de jornal nos anos de censura e de controle da informação da ditadura militar.',
    look: {
      description: 'Mulher adulta de cabelo médio e óculos, blazer sobre blusa, calça de corte reto dos anos 1970, sapatos baixos, bloco de anotações e caneta.',
      skin: '#e6bfa3', hair: '#4a3424', hairStyle: 'medium', glasses: true,
      garments: ['blazer', 'trousers', 'shoes'], prop: 'notebook',
      colors: {shirt: '#e9e2cf', jacket: '#6b5a44', trousers: '#2f3640', shoes: '#2a1f17'}
    },
    greeting: [
      D('Bem-vindo à Sala 05. Eu represento as pessoas que trabalharam em redações de jornal durante a ditadura militar, quando a censura decidia o que podia ser publicado.'),
      D('Sou uma personagem educativa, não uma pessoa histórica real. Os fatos que conto estão nas fichas do acervo, nos atos institucionais e no relatório da Comissão Nacional da Verdade.')
    ],
    answers: {
      quem: [
        D('Eu represento a imprensa sob censura. Escolhemos esse perfil porque o controle da informação foi uma das marcas deste regime.'),
        F('Depois do AI-5, em dezembro de 1968, a repressão foi intensificada e a censura se ampliou.', P('costa', 'A repressão foi intensificada e a censura se ampliou'), L('ai5')),
        F('A sala reúne os cinco generais que presidiram o país, de Castello Branco, em 1964, a João Figueiredo, até 1985.', P('castello', 'primeiro presidente da ditadura militar iniciada em 1964'), P('figueiredo', 'último presidente da ditadura militar, de 1979 a 1985'))
      ],
      aconteceu: [
        F('Em 1964, um golpe civil-militar depôs João Goulart e iniciou a ditadura.', P('goulart', 'Em 1964, um golpe civil-militar me retirou do poder e iniciou uma ditadura')),
        F('O Ato Institucional nº 1, de 9 de abril de 1964, estabeleceu a eleição indireta do presidente pelo Congresso. Castello Branco assumiu dessa forma.', L('ai1'), P('castello', 'Assumi em abril daquele ano por eleição indireta')),
        F('O AI-2, de 27 de outubro de 1965, extinguiu os partidos políticos existentes.', L('ai2'), P('castello', 'O AI-2 extinguiu os partidos existentes')),
        F('O AI-5, de 13 de dezembro de 1968, permitiu fechar o Congresso, cassar mandatos e suspender garantias fundamentais.', L('ai5'), P('costa', 'Em dezembro de 1968, meu governo editou o AI-5')),
        F('Em 1969, o vice-presidente Pedro Aleixo foi impedido de assumir, e uma junta militar governou o país.', P('costa', 'O vice-presidente Pedro Aleixo foi impedido de assumir')),
        F('A Lei da Anistia foi aprovada em 28 de agosto de 1979. As Diretas Já defenderam a eleição pelo voto popular, mas a transição de 1985 ainda ocorreu por eleição indireta.', L('anistia'), P('figueiredo', 'As mobilizações das Diretas Já defenderam a eleição presidencial pelo voto popular'), P('figueiredo', 'A transição de 1985 ainda ocorreu por eleição indireta'))
      ],
      transformacoes: [
        F('Nos chamados anos de chumbo houve intensa repressão política, censura, tortura e desaparecimentos.', P('medici', 'anos de chumbo, de intensa repressão política, censura, tortura e desaparecimentos')),
        F('Ao mesmo tempo ocorreu forte crescimento econômico, o chamado milagre brasileiro, acompanhado de desigualdades e concentração de renda.', P('medici', 'forte crescimento econômico, conhecido como milagre brasileiro, acompanhado de desigualdades e concentração de renda')),
        F('A abertura política anunciada a partir de 1974 foi lenta e controlada, e as mortes de Vladimir Herzog e Manuel Fiel Filho sob custódia do Estado mobilizaram a sociedade.', P('geisel', 'anunciou uma abertura política lenta e controlada'), P('geisel', 'As mortes de Vladimir Herzog e Manuel Fiel Filho sob custódia do Estado mobilizaram a sociedade')),
        F('A Comissão Nacional da Verdade investigou as graves violações de direitos humanos do período e publicou seu relatório final.', L('cnv'))
      ],
      contexto: [
        S('Neste regime, os presidentes eram escolhidos por eleição indireta, e atos institucionais permitiam cassar mandatos e fechar o Congresso. Ter instituições funcionando não é o mesmo que viver em democracia.', L('ai1'), L('ai5'), P('geisel', 'fechei temporariamente o Congresso')),
        S('Números de crescimento econômico não apagam as violações de direitos humanos: os dois precisam ser estudados juntos.', P('medici', 'indicadores econômicos não apagam violações de direitos humanos')),
        S('O fim do regime resultou de disputas e de mobilização da sociedade, não de uma simples concessão.', P('figueiredo', 'resultou de disputas e mobilização coletiva, não de uma concessão simples'))
      ]
    },
    reflect: [
      'Como a censura afetava o que a população sabia sobre o país?',
      'Por que crescimento econômico e violações de direitos humanos devem ser estudados juntos?',
      'Que mobilizações da sociedade pressionaram pelo fim da ditadura?'
    ],
    route: 'Compare as fichas de Costa e Silva e de Geisel: anote o que mudou entre o AI-5 e a abertura. Depois leia a ficha de Figueiredo sobre a Anistia e as Diretas Já.'
  },
  {
    id: 'mesaria', room: 6,
    role: 'Mesária da Justiça Eleitoral',
    short: 'A mesária',
    profile: 'Cidadã que trabalha numa seção eleitoral no dia da votação, símbolo do voto direto retomado na Nova República.',
    look: {
      description: 'Mulher jovem de tranças, camiseta lisa sob camisa aberta, calça jeans, tênis, crachá sem logotipo e uma prancheta.',
      skin: '#5a3a2b', hair: '#1f1a17', hairStyle: 'braids',
      garments: ['tshirt', 'overshirt', 'jeans', 'sneakers', 'badge'], prop: 'clipboard',
      colors: {shirt: '#e8dfc9', jacket: '#4f6f8a', trousers: '#2f4a6a', shoes: '#efeae0'}
    },
    greeting: [
      D('Bem-vindo à Sala 06. Eu represento as pessoas que trabalham nas seções eleitorais no dia da votação. Esta sala conta a volta do voto direto e os desafios da democracia até hoje.'),
      D('Sou uma personagem educativa, não uma pessoa histórica real. Os fatos que conto estão nas fichas do acervo e na Constituição de 1988.')
    ],
    answers: {
      quem: [
        D('Eu represento a participação cidadã nas eleições. Escolhemos esse perfil porque o voto direto é uma das marcas deste período.'),
        F('A Justiça Eleitoral foi criada pelo Código Eleitoral de 1932.', L('codigo1932')),
        F('Fernando Collor foi eleito em 1989, na primeira eleição direta para presidente depois da ditadura.', P('collor', 'Fui eleito em 1989, na primeira eleição direta para presidente depois da ditadura')),
        F('A sala reúne os presidentes de José Sarney, que assumiu em 1985, até o governo em andamento no limite de atualização do museu, novembro de 2026.', P('sarney', 'Assumi em 1985'), P('lula', 'Este museu adota novembro de 2026 como limite de atualização'))
      ],
      aconteceu: [
        F('Tancredo Neves foi eleito indiretamente em 1985, mas adoeceu antes da posse e morreu. José Sarney assumiu como vice-presidente.', P('tancredo', 'Foi eleito indiretamente pelo Colégio Eleitoral em 1985'), P('sarney', 'Assumi em 1985 como vice-presidente eleito de Tancredo Neves')),
        F('A Emenda Constitucional nº 26, de 1985, convocou a Assembleia Nacional Constituinte. A Constituição foi promulgada em 5 de outubro de 1988.', L('ec26'), L('c1988'), P('sarney', 'Em 1988 foi promulgada a Constituição Cidadã')),
        F('Collor foi afastado em 1992 em um processo de impeachment e renunciou. Itamar Franco assumiu.', P('collor', 'Fui afastado em 1992 e renunciei antes da conclusão do julgamento')),
        F('Em 1994 foi implantado o Plano Real, e a nova moeda ajudou a estabilizar os preços.', P('itamar', 'Em 1994, foi implantado o Plano Real'), L('real'), L('bcbReformas')),
        F('Dilma Rousseff, a primeira mulher a exercer a Presidência, teve o mandato encerrado por impeachment em 2016.', P('dilma', 'primeira mulher a exercer a Presidência do Brasil'), P('dilma', 'Em 2016, um processo de impeachment levou ao meu afastamento definitivo')),
        F('O governo de 2019 a 2022 foi profundamente marcado pela pandemia de covid-19.', P('bolsonaro', 'foi profundamente marcado pela pandemia de covid-19'))
      ],
      transformacoes: [
        F('A Constituição de 1988 tornou o voto facultativo para analfabetos, para maiores de 70 anos e para jovens de 16 e 17 anos.', L('c1988')),
        F('A Constituição define o racismo como crime inafiançável e imprescritível. A Lei nº 7.716, de 1989, tipificou os crimes de preconceito de raça ou de cor.', L('c1988'), L('racismo')),
        F('Em 1990, foram aprovados o Estatuto da Criança e do Adolescente e a lei do Sistema Único de Saúde, o SUS.', L('eca'), L('sus')),
        F('A estabilidade da moeda e a possibilidade de reeleição para cargos executivos mudaram a economia e a política.', P('fhc', 'procurei consolidar a estabilidade monetária'), P('fhc', 'mudança constitucional que permitiu a reeleição'))
      ],
      contexto: [
        S('A democracia não termina no dia da eleição. Ela também depende de direitos garantidos, de instituições que se controlam e de debate público.', L('c1988')),
        S('Os acontecimentos recentes ainda estão em debate. Por isso, o museu diferencia fatos institucionais, argumentos políticos e avaliações sobre resultados.', P('dilma', 'diferencie fatos institucionais, argumentos políticos e avaliações sobre os resultados das políticas públicas')),
        S('O governo em andamento no limite de atualização do museu ainda não recebe um balanço histórico definitivo.', P('lula', 'não recebe um balanço histórico definitivo'))
      ]
    },
    reflect: [
      'Que direitos a Constituição de 1988 garantiu que não existiam antes?',
      'Por que a eleição direta de 1989 foi um marco depois de 1964?',
      'Como diferenciar fatos institucionais de opiniões sobre um governo recente?'
    ],
    route: 'Procure as fichas que tratam de impeachment e compare os dois casos. Depois veja na ficha de Itamar Franco como o Plano Real foi implantado.'
  }
];

export const guideByRoom = room => GUIDES.find(g => g.room === Number(room)) || null;

const roomOf = room => ROOMS.find(r => r.id === Number(room)) || null;
const membersOf = room => CATALOG.filter(p => p.room === Number(room));
const pad2 = n => String(n).padStart(2, '0');

/** Presidentes da sala, gerados do acervo para nunca divergir das fichas. */
export function presidentsAnswer(room) {
  const list = membersOf(room);
  const extra = SPECIALS.filter(s => (room === 3 && s.id === 'junta1930') || (room === 2 && s.id === 'julio') || (room === 5 && ['junta1969', 'aleixo'].includes(s.id)) || (room === 6 && s.id === 'tancredo'));
  const out = [
    {kind: 'fato', text: 'Nesta sala você pode conhecer ' + list.length + (list.length === 1 ? ' presidente' : ' presidentes') + ', na ordem do acervo: ' + list.map(p => p.name + ' (' + p.years + ')').join('; ') + '.', basis: list.map(p => ({panel: p.id, evidence: null}))}
  ];
  if (extra.length) out.push({kind: 'fato', text: 'A área de transições também apresenta ' + extra.map(s => s.name + ' (' + s.kind.toLowerCase() + ')').join(' e ') + '. Esses registros explicam a sucessão e não entram na contagem de presidentes.', basis: extra.map(s => ({panel: s.id, evidence: null}))});
  out.push({kind: 'dramatizacao', text: 'Aproxime-se de um busto e interaja para abrir a ficha, ouvir a narração e ver as fontes.'});
  return out;
}

/** Elementos da sala: bustos, totem do quiz, cantina, passagens e ambientação. */
export function observeAnswer(room) {
  const r = roomOf(room), period = periodByRoom(room), cur = currencyById(period?.currency), list = membersOf(room);
  const out = [
    {kind: 'museu', text: 'Os ' + list.length + ' bustos desta sala são estilizados e provisórios: representações do museu, não retratos oficiais. Cada um abre uma ficha com narração e fontes.'},
    {kind: 'museu', text: 'O totem do quiz, perto da entrada, traz perguntas sobre ' + r.title + '. As respostas estão nas fichas.'}
  ];
  if (period) out.push({kind: 'museu', text: 'A cantina da época usa como referência ' + period.refLabel + ' (' + period.event + '), com a moeda vigente: ' + (cur ? cur.name + ' (' + cur.symbol + ')' : '') + '. Os preços do cardápio são ilustrativos.'});
  if (period) out.push({kind: 'museu', text: 'A decoração usa o motivo “' + period.motif + '”, criado pelo museu para identificar a sala. É ambientação, não peça original da época.'});
  if (room < 6) out.push({kind: 'museu', text: 'No fundo da sala, a escada e o elevador acessível levam à Sala ' + pad2(room + 1) + '. As placas da passagem explicam a transição entre os períodos.'});
  else out.push({kind: 'museu', text: 'Esta é a última sala. A porta do fundo encerra o percurso e volta à entrada do museu.'});
  return out;
}

/** Missão da sala, a mesma do passaporte (ranking.js). O guia só a sugere: não dá pontos. */
export function missionFor(room) {
  const m = MISSIONS.find(x => x.room === Number(room));
  return m ? {id: m.id, title: m.title, description: m.description} : null;
}

/** Resposta completa a uma opção do diálogo. */
export function guideAnswer(room, topic) {
  const g = guideByRoom(room); if (!g) return [];
  if (topic === 'presidentes') return presidentsAnswer(g.room);
  if (topic === 'observar') return [...observeAnswer(g.room), {kind: 'dramatizacao', text: g.route}];
  return g.answers[topic] || [];
}

/** Fontes citadas numa resposta: fichas do acervo (com link oficial) e documentos. */
export function sourcesFor(segments) {
  const seen = new Set(), out = [];
  for (const s of segments || []) for (const b of s.basis || []) {
    const key = b.source ? 's:' + b.source : 'p:' + b.panel;
    if (seen.has(key)) continue; seen.add(key);
    if (b.source) { const src = GUIDE_SOURCES[b.source]; if (src) out.push({label: src.name, url: src.url, type: 'documento'}); continue; }
    const p = CATALOG.find(x => x.id === b.panel);
    if (p) out.push({label: 'Ficha do acervo: ' + p.name, url: p.source, type: 'ficha', panel: p.id});
    else { const s2 = SPECIALS.find(x => x.id === b.panel); if (s2) out.push({label: 'Área de transições: ' + s2.name, url: null, type: 'ficha'}); }
  }
  return out;
}

/** Texto corrido de uma resposta, para narração e legenda. */
export function plainText(segments) {
  return (segments || []).map(s => s.text).join(' ');
}
