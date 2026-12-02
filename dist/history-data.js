/** Dados históricos das cantinas, moedas e passagens entre salas.
 *
 * Módulo puro (sem DOM), usado pelo site e pelo backend. Tudo é associado por
 * IDs estáveis: sala → período (data de referência) → moeda; sala → cardápio →
 * produtos → fontes.
 *
 * Regras de conteúdo:
 * - Os produtos só entram num cardápio quando há fonte que sustente sua presença
 *   naquele período e região. `evidence` diz o tipo de apoio:
 *     'documentado'  → a fonte trata do produto naquele período/região;
 *     'continuidade' → a fonte documenta o produto antes, e ele seguiu existindo;
 *     'tradicao'     → a fonte descreve uma tradição longa, sem data precisa.
 * - Nenhum preço é histórico comprovado: todos são valores ilustrativos do jogo
 *   (`priceKind: 'ilustrativo'`), na menor unidade inteira de cada moeda.
 * - `review` registra o que ainda precisa de conferência em fonte primária.
 */

export const FICTIONAL_PRICE_NOTICE = 'Valor ilustrativo para a atividade educativa; não representa preço histórico comprovado.';
export const VIRTUAL_MONEY_NOTICE = 'Saldo educativo e virtual: não tem valor financeiro, não pode ser comprado com dinheiro real, convertido, sacado nem transferido.';

/* ------------------------------------------------------------------ fontes */
// `checked`: 'lida' quando o texto foi lido na íntegra durante a pesquisa;
// 'busca' quando a fonte foi localizada por mecanismo de busca (título e resumo),
// sem leitura do texto completo — pendente de conferência documental.
export const SOURCES = {
  bcbReformas: {name: 'Banco Central do Brasil · Reformas do sistema monetário brasileiro', url: 'https://www.bcb.gov.br/ingles/museu-espacos/refmone-i.asp?frame=1', read: '2026-11-28', checked: 'lida'},
  senadoMoedas: {name: 'Senado Federal · Manual de Comunicação · Unidades monetárias brasileiras', url: 'https://www12.senado.leg.br/manualdecomunicacao/guia-de-economia/unidades-monetarias-brasileiras', read: '2026-11-28', checked: 'lida'},
  bcbCartilha: {name: 'Banco Central do Brasil · Cartilha Dinheiro no Brasil (Museu de Valores)', url: 'https://www.bcb.gov.br/content/acessoinformacao/museudocs/pub/Cartilha_Dinheiro_no_Brasil.pdf', checked: 'busca'},
  cafeMedicina: {name: 'Revista Pesquisa FAPESP · O médico e o café no Brasil do século XIX', url: 'https://revistapesquisa.fapesp.br/o-medico-e-o-cafe-no-brasil-do-seculo-xix/', checked: 'busca'},
  cafeSaoPaulo: {name: 'CAMARGO, Daisy de. Café e cachaça, cafeteria e taberna em São Paulo (fim do séc. XIX e início do XX). Pem/UNESP', url: 'https://seer.assis.unesp.br/index.php/pem/article/download/3842/2955/14984', checked: 'busca'},
  cafeNeuville: {name: 'Revista de História Comparada (UFRJ) · O Café Neuville no Rio de Janeiro da década de 1830', url: 'https://revistas.ufrj.br/index.php/RevistaHistoriaComparada/article/view/73899/50990', checked: 'busca'},
  algrantiDoces: {name: 'ALGRANTI, Leila M. Os doces na culinária luso-brasileira (séculos XVII a XIX). Anais de História de Além-Mar VI, 2005', url: 'https://revistas.rcaap.pt/aham/article/download/37749/26081', checked: 'busca'},
  deliciasSinhas: {name: 'Agência FAPESP · Delícias históricas (receitas de doces paulistas do século XIX, Centro de Memória da Unicamp)', url: 'https://agencia.fapesp.br/delicias-historicas/8264', checked: 'busca'},
  doceFrutas: {name: 'Revista Mangut (UFRJ) · doces de frutas no Brasil, com base em Câmara Cascudo', url: 'https://revistas.ufrj.br/index.php/mangut/article/view/64149/42564', checked: 'busca'},
  cocadaFreyre: {name: 'Cadernos de Estudos Sociais (Fundaj) · culinária, Câmara Cascudo e Gilberto Freyre (doces de coco)', url: 'https://fundaj.emnuvens.com.br/CIC/article/download/766/502/845', checked: 'busca'},
  sorveteGelo: {name: 'Revista Espaço Acadêmico (UEM) · comércio de gelo natural no Brasil do século XIX', url: 'https://periodicos.uem.br/ojs/index.php/EspacoAcademico/article/download/14188/8152', checked: 'busca'},
  sorveteBelle: {name: 'MONTELEONE, Joana. Sobre gelos e sorvetes no século XIX (Brasil de Fato, 2019)', url: 'https://www.brasildefato.com.br/2019/11/01/sobre-gelos-e-sorvetes-no-seculo-xix-ou-sobre-como-o-capital-cria-novas-necessidades/', checked: 'busca'},
  ervaCuritiba: {name: 'Prefeitura de Curitiba · legado ervateiro da cidade (meados do séc. XIX ao início do XX)', url: 'https://www.curitiba.pr.gov.br/noticias/seis-lugares-em-curitiba-para-conhecer-um-pouco-do-legado-ervateiro-na-cidade/78749', checked: 'busca'},
  guarana1921: {name: 'Guaraná Antarctica (verbete) · lançamento em 18/08/1921, São Paulo', url: 'https://pt.wikipedia.org/wiki/Guaran%C3%A1_Antarctica', checked: 'busca'},
  hemeroteca: {name: 'Hemeroteca Digital Brasileira (Biblioteca Nacional)', url: 'https://bndigital.bn.gov.br/hemeroteca-digital/', checked: 'busca'},
  leiteCondensado: {name: 'O Povo · Leite condensado da fábrica de Araras (SP) completa 100 anos no Brasil (1921–2021)', url: 'https://mais.opovo.com.br/jornal/vidaearte/2021/01/29/leite-moca--leite-condensado-da-nestle-comemora-100-anos-de-brasil.html', checked: 'busca'},
  matePraia: {name: 'Revista Geografia em Atos (UNESP) · comércio de mate e limonada nas praias do Rio; patrimônio imaterial (2012)', url: 'https://revista.fct.unesp.br/index.php/geografiaematos/article/download/10834/7768/46341', checked: 'busca'},
  matePraiaSons: {name: 'Rio Memórias · Rio de Sons (consolidação dos vendedores de mate nas praias, anos 1950–1960)', url: 'https://riomemorias.com.br/wp-content/uploads/2023/10/Pesquisa-Pod-Temporada-4-Rio-de-Sons-Episodio-6-Um-dia-de-sons-cariocas.pdf', checked: 'busca'},
  acaiRio: {name: 'GUIMARÃES, L. A. C. O açaí já “parou” o carioca? Paper do NAEA/UFPA, 1998', url: 'https://periodicos.ufpa.br/index.php/pnaea/article/download/11832/8201', checked: 'busca'},
  brigadeiroAedos: {name: 'Revista Aedos (UFRGS) · história do brigadeiro', url: 'https://seer.ufrgs.br/aedos/article/view/88452', checked: 'busca'}
};

/* ------------------------------------------------------------------ moedas */
// Linha do tempo monetária (Banco Central; Senado como apoio). Datas no formato ISO.
// `minor`: quantas unidades inteiras formam 1 unidade de exibição (réis: 1; com centavos: 100).
export const CURRENCIES = [
  {id: 'reis', name: 'Réis (plural de real)', symbol: 'Rs', start: null, end: '1942-10-31', minor: 1, unitName: 'réis',
   format: 'reis', note: 'Os valores eram escritos com o cifrão separando milhares (1$000 = mil-réis) e dois-pontos para contos (4:750$400).', sources: ['bcbReformas', 'senadoMoedas']},
  {id: 'cruzeiro-1942', name: 'Cruzeiro', symbol: 'Cr$', start: '1942-11-01', end: '1967-02-12', minor: 100, unitName: 'cruzeiros',
   conversion: '1.000 réis = Cr$ 1,00 (Decreto-Lei 4.791/1942)', note: 'O centavo foi abolido em 12/02/1964 (Lei 4.511/1964); a partir daí os valores eram escritos sem centavos.', sources: ['bcbReformas', 'senadoMoedas']},
  {id: 'cruzeiro-novo', name: 'Cruzeiro Novo', symbol: 'NCr$', start: '1967-02-13', end: '1970-05-14', minor: 100, unitName: 'cruzeiros novos',
   conversion: 'Cr$ 1.000 = NCr$ 1,00 (Decreto-Lei 1/1965; Resolução CMN 47/1967)', note: 'Moeda transitória, com centavos. O Banco Central registra a equivalência de mil cruzeiros; o glossário do Senado traz 100, divergência registrada para revisão.', sources: ['bcbReformas', 'senadoMoedas']},
  {id: 'cruzeiro-1970', name: 'Cruzeiro', symbol: 'Cr$', start: '1970-05-15', end: '1986-02-27', minor: 100, unitName: 'cruzeiros',
   conversion: 'NCr$ 1,00 = Cr$ 1,00 (Resolução CMN 144/1970)', note: 'O centavo foi abolido em 16/08/1984 (Lei 7.214/1984).', sources: ['bcbReformas', 'senadoMoedas']},
  {id: 'cruzado', name: 'Cruzado', symbol: 'Cz$', start: '1986-02-28', end: '1989-01-15', minor: 100, unitName: 'cruzados',
   conversion: 'Cr$ 1.000 = Cz$ 1,00 (Decreto-Lei 2.283/1986)', sources: ['bcbReformas', 'senadoMoedas']},
  {id: 'cruzado-novo', name: 'Cruzado Novo', symbol: 'NCz$', start: '1989-01-16', end: '1990-03-15', minor: 100, unitName: 'cruzados novos',
   conversion: 'Cz$ 1.000 = NCz$ 1,00 (MP 32/1989; Lei 7.730/1989)', sources: ['bcbReformas', 'senadoMoedas']},
  {id: 'cruzeiro-1990', name: 'Cruzeiro', symbol: 'Cr$', start: '1990-03-16', end: '1993-07-31', minor: 100, unitName: 'cruzeiros',
   conversion: 'NCz$ 1,00 = Cr$ 1,00 (MP 168/1990; Lei 8.024/1990)', sources: ['bcbReformas', 'senadoMoedas']},
  {id: 'cruzeiro-real', name: 'Cruzeiro Real', symbol: 'CR$', start: '1993-08-01', end: '1994-06-30', minor: 100, unitName: 'cruzeiros reais',
   conversion: 'Cr$ 1.000 = CR$ 1,00 (MP 336/1993; Lei 8.697/1993)', note: 'O Senado registra 2/8/1993; o Banco Central, vigência a partir de 1/8/1993.', sources: ['bcbReformas', 'senadoMoedas']},
  {id: 'real', name: 'Real', symbol: 'R$', start: '1994-07-01', end: null, minor: 100, unitName: 'reais',
   conversion: 'CR$ 2.750,00 = R$ 1,00 (MP 542/1994; Lei 9.069/1995)', note: 'Preparado pela URV (MP 434/1994; Lei 8.880/1994).', sources: ['bcbReformas', 'senadoMoedas']}
];
export const currencyById = id => CURRENCIES.find(c => c.id === id) || null;
/** Moeda vigente numa data ISO (AAAA-MM-DD), pela linha do tempo do Banco Central. */
export function currencyAt(date) {
  return CURRENCIES.find(c => (!c.start || c.start <= date) && (!c.end || date <= c.end)) || null;
}

/* ------------------------------------------------------------------ períodos */
// Uma data de referência por cantina. A moeda é a vigente nessa data (testado).
export const PERIODS = [
  {room: 1, refDate: '1891-02-24', refLabel: '24/02/1891', place: 'Rio de Janeiro (capital federal)', event: 'Promulgação da primeira Constituição republicana', currency: 'reis', numeral: 'I', motif: 'Pilastras', light: '#ffe6b8'},
  {room: 2, refDate: '1922-09-07', refLabel: '07/09/1922', place: 'São Paulo e Rio de Janeiro', event: 'Centenário da Independência', currency: 'reis', numeral: 'II', motif: 'Arcos e friso', light: '#ffe3b0'},
  {room: 3, refDate: '1944-06-01', refLabel: 'junho de 1944', place: 'Rio de Janeiro (capital federal)', event: 'Estado Novo, durante a Segunda Guerra; o cruzeiro circula desde 1/11/1942', currency: 'cruzeiro-1942', numeral: 'III', motif: 'Art déco', light: '#ffeccc'},
  {room: 4, refDate: '1960-04-21', refLabel: '21/04/1960', place: 'Rio de Janeiro e Brasília', event: 'Inauguração de Brasília', currency: 'cruzeiro-1942', numeral: 'IV', motif: 'Faixa de azulejos', light: '#fff0d2'},
  {room: 5, refDate: '1968-06-01', refLabel: 'junho de 1968', place: 'Rio de Janeiro', event: 'Ditadura militar; o cruzeiro novo circula desde 13/02/1967', currency: 'cruzeiro-novo', numeral: 'V', motif: 'Concreto aparente', light: '#f2ead8'},
  {room: 6, refDate: '1995-07-01', refLabel: '01/07/1995', place: 'Rio de Janeiro', event: 'Primeiro aniversário do Real; a Nova República passou por cinco moedas', currency: 'real', numeral: 'VI', motif: 'Painéis de vidro', light: '#fff3da'}
];
export const periodByRoom = room => PERIODS.find(p => p.room === room) || null;

/* ------------------------------------------------------------------ produtos */
// `since`: ano a partir do qual a fonte sustenta o produto (no Brasil ou na região indicada).
export const PRODUCTS = {
  cafe: {name: 'Café coado', kind: 'bebida', icon: 'cup', since: 1830,
    description: 'Café passado no coador, servido quente.',
    ingredients: ['café torrado e moído', 'água', 'açúcar (opcional)'], allergens: [], contains: ['cafeína'],
    context: 'Bebida das cafeterias urbanas do Rio e de São Paulo no século XIX e início do XX; médicos do Rio chegaram a recomendá-la como alimento. O café era o principal produto de exportação do país.',
    sources: ['cafeNeuville', 'cafeMedicina', 'cafeSaoPaulo'], evidence: 'documentado'},
  mate: {name: 'Chá de erva-mate', kind: 'bebida', icon: 'cup', since: 1850,
    description: 'Infusão de folhas de erva-mate.',
    ingredients: ['erva-mate', 'água', 'açúcar (opcional)'], allergens: [], contains: ['cafeína'],
    context: 'Curitiba foi um dos grandes polos da indústria ervateira entre meados do século XIX e o início do XX. O consumo era mais forte no Sul; a disponibilidade no Rio em 1891 não está documentada aqui.',
    region: 'Paraná e Sul do Brasil', sources: ['ervaCuritiba'], evidence: 'documentado',
    review: 'Confirmar o consumo da bebida (e não só da indústria) no período, em fonte primária.'},
  guarana: {name: 'Refrigerante de guaraná', kind: 'bebida', icon: 'bottle', since: 1921,
    description: 'Bebida gaseificada adoçada, feita com extrato de guaraná.',
    ingredients: ['água gaseificada', 'açúcar', 'extrato de guaraná'], allergens: [], contains: ['cafeína'],
    context: 'Lançado em São Paulo em 18/08/1921 por uma cervejaria paulista, com anúncios nos jornais da cidade. O guaraná é uma planta nativa da Amazônia.',
    region: 'São Paulo (lançamento)', sources: ['guarana1921', 'hemeroteca'], evidence: 'documentado',
    review: 'Fonte secundária. Conferir o anúncio original no Correio Paulistano de 18/08/1921 (Hemeroteca Digital).'},
  mateGelado: {name: 'Mate gelado de praia', kind: 'bebida', icon: 'glass', since: 1950,
    description: 'Chá-mate tostado servido frio, às vezes com limão.',
    ingredients: ['mate tostado', 'água', 'açúcar', 'limão (opcional)'], allergens: [], contains: ['cafeína'],
    context: 'Os vendedores de mate se consolidaram nas praias do Rio a partir dos anos 1950, com o aumento de banhistas. A atividade foi declarada patrimônio imaterial carioca em 2012.',
    region: 'Rio de Janeiro', sources: ['matePraia', 'matePraiaSons'], evidence: 'documentado'},
  acai: {name: 'Açaí em polpa', kind: 'bebida', icon: 'bowl', since: 1992,
    description: 'Polpa batida do fruto do açaí.',
    ingredients: ['polpa de açaí', 'açúcar ou xarope (no Rio, frequentemente)'], allergens: [], contains: [],
    context: 'Alimento cotidiano de populações da Amazônia. No Rio, o consumo de polpa vinda do Pará cresceu muito no início dos anos 1990, sobretudo na zona sul.',
    region: 'Amazônia (origem); Rio de Janeiro (consumo nos anos 1990)', sources: ['acaiRio'], evidence: 'documentado'},
  docesOvos: {name: 'Doces de ovos (fios de ovos)', kind: 'doce', icon: 'sweet', since: 1700,
    description: 'Fios de gema cozidos em calda de açúcar.',
    ingredients: ['gemas de ovo', 'açúcar', 'água'], allergens: ['ovo'], contains: [],
    context: 'Herança da doçaria dos conventos portugueses, adaptada no Brasil com o açúcar abundante; estudada para os séculos XVII a XIX.',
    sources: ['algrantiDoces'], evidence: 'tradicao'},
  goiabada: {name: 'Goiabada', kind: 'doce', icon: 'block', since: 1800,
    description: 'Doce de goiaba em pasta, cortado em fatias.',
    ingredients: ['goiaba', 'açúcar'], allergens: [], contains: [],
    context: 'Goiabada e marmelada tornaram-se, desde o período colonial, doces de fruta típicos do Brasil; receitas paulistas do século XIX foram recuperadas de manuscritos.',
    sources: ['doceFrutas', 'deliciasSinhas'], evidence: 'tradicao'},
  cocada: {name: 'Cocada', kind: 'doce', icon: 'sweet', since: 1800,
    description: 'Doce de coco ralado cozido com açúcar.',
    ingredients: ['coco ralado', 'açúcar'], allergens: ['coco'], contains: [],
    context: 'Doce de coco registrado por Gilberto Freyre entre os doces da tradição do Nordeste, ligado à economia do açúcar.',
    region: 'Nordeste (tradição), difundida no país', sources: ['cocadaFreyre'], evidence: 'tradicao'},
  sorvete: {name: 'Sorvete de frutas', kind: 'doce', icon: 'icecream', since: 1834,
    description: 'Sorvete de frutas brasileiras, feito com gelo.',
    ingredients: ['frutas', 'açúcar', 'água', 'gelo'], allergens: [], contains: [],
    context: 'O gelo natural chegou ao Rio em 1834, de navio; a partir daí surgiram sorvetes de frutas brasileiras, que se tornaram o doce por excelência da belle époque.',
    region: 'Rio de Janeiro e capitais', sources: ['sorveteGelo', 'sorveteBelle'], evidence: 'documentado'},
  pudim: {name: 'Pudim de leite condensado', kind: 'doce', icon: 'pudding', since: 1921,
    description: 'Pudim assado em banho-maria, com calda de caramelo.',
    ingredients: ['leite condensado', 'leite', 'ovos', 'açúcar'], allergens: ['leite', 'ovo'], contains: ['lactose'],
    context: 'O leite condensado passou a ser fabricado no Brasil em 1921 (Araras, SP). A popularização do pudim feito com ele não tem data precisa nesta pesquisa.',
    sources: ['leiteCondensado'], evidence: 'continuidade',
    review: 'Documentar a popularização da receita (livros de receitas ou anúncios dos anos 1950–1960).'},
  brigadeiro: {name: 'Brigadeiro', kind: 'doce', icon: 'sweet', since: 1990,
    description: 'Docinho de leite condensado, chocolate e manteiga.',
    ingredients: ['leite condensado', 'chocolate ou cacau em pó', 'manteiga', 'chocolate granulado'], allergens: ['leite'], contains: ['lactose'],
    context: 'Muito popular em festas na década de 1990. A história de que surgiu na campanha presidencial de 1945 é uma narrativa tradicional, sem documentação firme; por isso ele só aparece nesta cantina.',
    sources: ['brigadeiroAedos'], evidence: 'tradicao',
    review: 'A origem em 1945 não foi comprovada; não usar o produto em cantinas anteriores sem fonte primária.'}
};

/* ------------------------------------------------------------------ cardápios */
// Preços em unidades inteiras da moeda (réis; ou centavos). Todos ilustrativos.
const I = 'ilustrativo';
export const MENUS = {
  1: [{product: 'cafe', price: 100, priceKind: I}, {product: 'mate', price: 100, priceKind: I}, {product: 'docesOvos', price: 300, priceKind: I}, {product: 'goiabada', price: 200, priceKind: I}],
  2: [{product: 'cafe', price: 200, priceKind: I}, {product: 'guarana', price: 400, priceKind: I}, {product: 'sorvete', price: 500, priceKind: I}, {product: 'cocada', price: 300, priceKind: I}],
  3: [{product: 'cafe', price: 50, priceKind: I}, {product: 'guarana', price: 100, priceKind: I}, {product: 'goiabada', price: 150, priceKind: I}, {product: 'cocada', price: 100, priceKind: I}],
  4: [{product: 'cafe', price: 1000, priceKind: I}, {product: 'mateGelado', price: 1500, priceKind: I}, {product: 'sorvete', price: 3000, priceKind: I}, {product: 'cocada', price: 2000, priceKind: I}],
  5: [{product: 'cafe', price: 20, priceKind: I}, {product: 'mateGelado', price: 30, priceKind: I}, {product: 'guarana', price: 40, priceKind: I}, {product: 'pudim', price: 60, priceKind: I}, {product: 'goiabada', price: 50, priceKind: I}],
  6: [{product: 'cafe', price: 50, priceKind: I}, {product: 'mateGelado', price: 100, priceKind: I}, {product: 'acai', price: 250, priceKind: I}, {product: 'brigadeiro', price: 50, priceKind: I}, {product: 'cocada', price: 100, priceKind: I}]
};
/** Item do cardápio com ID estável `sala:produto`. */
export function menuFor(room) {
  return (MENUS[room] || []).map(m => ({...m, id: room + ':' + m.product, room, info: PRODUCTS[m.product]}));
}
export function menuItem(id) {
  const [room, product] = String(id).split(':');
  return menuFor(Number(room)).find(m => m.product === product) || null;
}

/* ------------------------------------------------------------------ carteira */
// Saldo inicial e recompensas por sala, na menor unidade da moeda da cantina.
export const WALLET_RULES = {
  1: {initial: 2000, bust: 200, quiz: 500, correct: 100},
  2: {initial: 3000, bust: 300, quiz: 800, correct: 100},
  3: {initial: 500, bust: 100, quiz: 300, correct: 50},
  4: {initial: 10000, bust: 2000, quiz: 5000, correct: 1000},
  5: {initial: 200, bust: 40, quiz: 100, correct: 20},
  6: {initial: 500, bust: 100, quiz: 300, correct: 50}
};

/* ------------------------------------------------------------------ passagens */
// Texto curto de cada transição, com base nas fichas do acervo (catalog.js).
export const TRANSITIONS = {
  '1-2': 'Em 1894, Floriano Peixoto transmitiu o cargo a Prudente de Morais, primeiro presidente civil. Começa o período marcado pelo poder das oligarquias estaduais.',
  '2-3': 'Em outubro de 1930, Washington Luís foi deposto. Depois de uma junta governativa, Getúlio Vargas assumiu o governo provisório, encerrando a Primeira República.',
  '3-4': 'Vargas foi deposto em 1945. José Linhares conduziu as eleições de dezembro, e a Constituição de 1946 restabeleceu instituições democráticas.',
  '4-5': 'Em 1964, um golpe civil-militar depôs João Goulart e iniciou a ditadura militar.',
  '5-6': 'Em 1985, o ciclo de presidentes militares chegou ao fim. José Sarney assumiu como vice-presidente eleito após a doença de Tancredo Neves.'
};
export function transitionText(from, to) {
  const a = Math.min(from, to), b = Math.max(from, to);
  return TRANSITIONS[a + '-' + b] || '';
}
