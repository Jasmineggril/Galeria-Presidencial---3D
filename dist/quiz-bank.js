/** Banco de questões do museu e montagem das sessões de quiz.
 *
 * Módulo puro (sem DOM), compartilhado pelo quiz em HTML e pelo quiz em RV.
 * Cada questão aponta para a ficha de um presidente (`panel`). O campo
 * `evidence` é um trecho da narração dessa ficha em catalog.js, que já se
 * apoia na biografia oficial indicada em `source`; os testes conferem que
 * o trecho existe. Questões sem apoio nas fichas não entram no banco.
 * Cada questão tem um tema (TOPICS) para distribuir o banco e orientar a revisão.
 *
 * Nas questões, a alternativa correta é escrita primeiro (índice 0). A ordem
 * é sempre embaralhada ao montar uma sessão, preservando a resposta certa.
 */
import {CATALOG, ROOMS} from './catalog.js';

export const ROOM_SESSION_SIZE = 5;
export const GENERAL_PER_ROOM = 2;

const raw = {
 1: [
  ['r1-01', 'deodoro', 'Quem foi o primeiro presidente da República brasileira?',
   ['Deodoro da Fonseca', 'Floriano Peixoto', 'Prudente de Morais', 'Campos Sales'],
   'Deodoro chefiou o governo provisório iniciado em novembro de 1889 e foi eleito pelo Congresso em 1891.',
   'primeiro presidente da República brasileira'],
  ['r1-02', 'floriano', 'Quem assumiu a Presidência após a renúncia de Deodoro da Fonseca, em 1891?',
   ['Floriano Peixoto', 'Getúlio Vargas', 'Campos Sales', 'Hermes da Fonseca'],
   'Floriano era o vice-presidente e assumiu o cargo depois da renúncia de Deodoro.',
   'depois da renúncia de Deodoro da Fonseca'],
  ['r1-03', 'deodoro', 'Em que ano foi promulgada a primeira Constituição republicana do Brasil?',
   ['1891', '1824', '1934', '1946'],
   'A Constituição de 1891 foi a primeira da República. A de 1824 pertence ao Império; as de 1934 e 1946 vieram depois.',
   'Em 1891, uma Constituição'],
  ['r1-04', 'deodoro', 'Quais princípios de organização do Estado a Constituição de 1891 estabeleceu?',
   ['Federalismo e presidencialismo', 'Monarquia e parlamentarismo', 'Estado unitário e voto universal', 'Poder Moderador e Senado vitalício'],
   'A Constituição de 1891 estabeleceu o federalismo e o presidencialismo, mas não garantiu participação política a toda a população.',
   'estabeleceu o federalismo e o presidencialismo'],
  ['r1-05', 'deodoro', 'Em que mês e ano o movimento liderado por Deodoro encerrou a Monarquia?',
   ['Novembro de 1889', 'Maio de 1888', 'Setembro de 1822', 'Outubro de 1930'],
   'Em novembro de 1889 a Monarquia foi encerrada, e Deodoro passou a chefiar o governo provisório.',
   'Em novembro de 1889'],
  ['r1-06', 'deodoro', 'Como Deodoro da Fonseca foi eleito presidente em 1891?',
   ['Pelo Congresso', 'Pelo voto direto de toda a população adulta', 'Por um plebiscito nacional', 'Por indicação do imperador'],
   'A eleição de 1891 foi indireta: o Congresso escolheu Deodoro.',
   'fui eleito pelo Congresso'],
  ['r1-07', 'deodoro', 'Que acontecimento antecedeu a renúncia de Deodoro, em novembro de 1891?',
   ['Ele dissolveu o Congresso e perdeu apoio', 'Ele perdeu uma eleição direta', 'Ele morreu no exercício do cargo', 'Uma junta militar o depôs'],
   'Deodoro entrou em conflito com o Legislativo, dissolveu o Congresso, perdeu apoio e renunciou.',
   'Depois de dissolver o Congresso e perder apoio'],
  ['r1-08', 'floriano', 'Quais conflitos marcaram o governo de Floriano Peixoto?',
   ['A Revolta da Armada e a Revolução Federalista', 'A Revolta da Vacina e a Guerra do Contestado', 'A Coluna Prestes e a revolta de 1924', 'A Revolta da Chibata e as greves de 1917'],
   'A Revolta da Armada e a Revolução Federalista revelaram fortes disputas sobre o rumo do novo regime.',
   'Revolta da Armada e a Revolução Federalista'],
  ['r1-09', 'floriano', 'A quem Floriano Peixoto transmitiu o cargo em 1894?',
   ['Prudente de Morais', 'Deodoro da Fonseca', 'Rodrigues Alves', 'Campos Sales'],
   'Em 1894, Floriano transmitiu a Presidência a Prudente de Morais, primeiro civil no cargo.',
   'transmiti o cargo a Prudente de Morais'],
  ['r1-10', 'floriano', 'Como é conhecido o período dos governos de Deodoro e Floriano?',
   ['República da Espada', 'República Oligárquica', 'Estado Novo', 'Nova República'],
   'Os dois primeiros presidentes eram militares, e o período ficou conhecido como República da Espada.',
   'República da Espada']
 ],
 2: [
  ['r2-01', 'prudente', 'Quem foi o primeiro presidente civil da República?',
   ['Prudente de Morais', 'Hermes da Fonseca', 'Deodoro da Fonseca', 'Floriano Peixoto'],
   'Prudente de Morais, advogado, governou de 1894 a 1898.',
   'primeiro presidente civil da República'],
  ['r2-02', 'campos', 'Qual presidente está associado à política dos governadores?',
   ['Campos Sales', 'José Sarney', 'Jânio Quadros', 'Afonso Pena'],
   'Campos Sales articulou acordos entre o governo federal e os dirigentes estaduais, fortalecendo as oligarquias.',
   'política dos governadores'],
  ['r2-03', 'delfim', 'Por que Delfim Moreira assumiu a Presidência em 1918?',
   ['Rodrigues Alves estava doente e não pôde tomar posse', 'Ele venceu Getúlio Vargas em uma eleição', 'Um golpe militar depôs o presidente', 'Afonso Pena renunciou ao cargo'],
   'Delfim era o vice-presidente eleito; Rodrigues Alves, doente, não tomou posse e morreu depois.',
   'não pôde tomar posse'],
  ['r2-04', 'prudente', 'Qual conflito no sertão baiano marcou o governo de Prudente de Morais?',
   ['A Guerra de Canudos', 'A Guerra do Contestado', 'A Revolta da Chibata', 'A Revolução Federalista'],
   'Expedições militares destruíram a comunidade de Canudos com grande violência.',
   'Guerra de Canudos'],
  ['r2-05', 'rodrigues', 'Em que contexto ocorreu a Revolta da Vacina, em 1904?',
   ['Reformas urbanas e sanitárias no Rio de Janeiro', 'Construção de Brasília', 'Entrada do Brasil na Primeira Guerra Mundial', 'Crise econômica mundial de 1929'],
   'Obras e campanhas de saúde no Rio, então capital, atingiram especialmente a população pobre e geraram tensão social.',
   'Revolta da Vacina, em 1904'],
  ['r2-06', 'nilo', 'A qual iniciativa educacional o governo de Nilo Peçanha está ligado?',
   ['Criação das Escolas de Aprendizes Artífices', 'Fundação da Universidade de Brasília', 'Criação do Mobral', 'Implantação do Enem'],
   'As Escolas de Aprendizes Artífices são um marco da educação profissional federal.',
   'Escolas de Aprendizes Artífices'],
  ['r2-07', 'hermes', 'Contra o que protestaram os marinheiros na Revolta da Chibata?',
   ['Os castigos físicos na Marinha', 'A vacinação obrigatória', 'O fechamento do Congresso', 'A renúncia do presidente'],
   'A Revolta da Chibata ocorreu no início do governo Hermes da Fonseca, contra os castigos físicos na Marinha.',
   'contra os castigos físicos na Marinha'],
  ['r2-08', 'venceslau', 'Durante qual governo o Brasil entrou na Primeira Guerra Mundial, em 1917?',
   ['Venceslau Brás', 'Hermes da Fonseca', 'Epitácio Pessoa', 'Washington Luís'],
   'O mandato de Venceslau Brás (1914–1918) coincidiu com a guerra; em 1917 o Brasil entrou no conflito contra a Alemanha.',
   'Em 1917, o Brasil entrou no conflito'],
  ['r2-09', 'bernardes', 'Quais movimentos Artur Bernardes enfrentou durante o mandato?',
   ['Levantes tenentistas e o avanço da Coluna Prestes', 'A Revolta da Armada e a Revolução Federalista', 'A Guerra de Canudos', 'As mobilizações das Diretas Já'],
   'Bernardes enfrentou a revolta de 1924 e a Coluna Prestes, e governou grande parte do tempo sob estado de sítio.',
   'Coluna Prestes'],
  ['r2-10', 'washington', 'Qual crise econômica mundial atingiu as exportações de café no governo de Washington Luís?',
   ['A crise iniciada em 1929', 'A crise do petróleo dos anos 1970', 'A crise da dívida externa dos anos 1980', 'A crise financeira de 2008'],
   'A crise mundial iniciada em 1929 atingiu as exportações de café, base da economia do período.',
   'crise econômica mundial iniciada em 1929']
 ],
 3: [
  ['r3-01', 'vargas', 'Como se chamou a ditadura estabelecida por Vargas em 1937?',
   ['Estado Novo', 'Plano de Metas', 'Nova República', 'República da Espada'],
   'O Estado Novo durou de 1937 a 1945, com censura e repressão.',
   'estabeleci a ditadura do Estado Novo'],
  ['r3-02', 'vargas', 'Em qual ano Vargas retornou à Presidência pelo voto direto?',
   ['1951', '1937', '1964', '1946'],
   'Deposto em 1945, Vargas voltou ao cargo pelo voto direto em 1951. Esse segundo governo pertence à República de 1946.',
   'voltei à Presidência pelo voto direto em 1951'],
  ['r3-03', 'linhares', 'Quem conduziu a transição presidencial entre 1945 e 1946?',
   ['José Linhares', 'Carlos Luz', 'João Goulart', 'Nereu Ramos'],
   'José Linhares assumiu provisoriamente após a deposição de Vargas, em outubro de 1945.',
   'assumi provisoriamente a Presidência após a deposição de Getúlio Vargas'],
  ['r3-04', 'vargas', 'Que tipo de governo Getúlio Vargas passou a chefiar em 1930?',
   ['Um governo provisório', 'Um governo parlamentarista', 'Uma monarquia constitucional', 'Um governo eleito pelo voto direto'],
   'Vargas chegou ao poder em 1930 e chefiou um governo provisório.',
   'chefiei um governo provisório'],
  ['r3-05', 'vargas', 'Como Vargas foi eleito presidente em 1934?',
   ['Indiretamente', 'Pelo voto direto', 'Por plebiscito', 'Por aclamação em comício'],
   'Em 1934, Vargas foi eleito indiretamente; em 1937 instaurou o Estado Novo.',
   'Fui eleito indiretamente em 1934'],
  ['r3-06', 'vargas', 'Qual conjunto de leis trabalhistas está associado à Era Vargas?',
   ['A CLT', 'O AI-5', 'A Lei da Anistia', 'O Plano Real'],
   'A industrialização e a legislação trabalhista, incluindo a CLT, marcaram o período.',
   'incluindo a CLT'],
  ['r3-07', 'linhares', 'Que cargo José Linhares ocupava quando assumiu a Presidência em 1945?',
   ['Presidente do Supremo Tribunal Federal', 'Vice-presidente da República', 'Presidente da Câmara dos Deputados', 'Comandante do Exército'],
   'Linhares presidia o STF e assumiu provisoriamente para conduzir a transição.',
   'presidente do Supremo Tribunal Federal'],
  ['r3-08', 'linhares', 'O que as eleições de dezembro de 1945 escolheram?',
   ['O presidente e os representantes da Assembleia Constituinte', 'Apenas os governadores dos estados', 'Os integrantes de uma junta militar', 'Somente os prefeitos das capitais'],
   'As eleições escolheram o presidente e os constituintes que elaborariam a nova Constituição.',
   'escolheram presidente e representantes para a Assembleia Constituinte'],
  ['r3-09', 'linhares', 'Quem tomou posse em janeiro de 1946, encerrando a transição?',
   ['Eurico Gaspar Dutra', 'Getúlio Vargas', 'Juscelino Kubitschek', 'Café Filho'],
   'Linhares permaneceu até janeiro de 1946, quando Eurico Gaspar Dutra tomou posse.',
   'Eurico Gaspar Dutra tomou posse'],
  ['r3-10', 'vargas', 'Quais características marcaram a ditadura do Estado Novo?',
   ['Censura e repressão', 'Eleições diretas a cada dois anos', 'Adoção do parlamentarismo', 'Liberdade de imprensa irrestrita'],
   'O Estado Novo foi uma ditadura, com censura e repressão.',
   'com censura e repressão']
 ],
 4: [
  ['r4-01', 'jk', 'Quem governava quando Brasília foi inaugurada, em 1960?',
   ['Juscelino Kubitschek', 'Jânio Quadros', 'Eurico Gaspar Dutra', 'João Goulart'],
   'Brasília foi inaugurada em 21 de abril de 1960, no governo JK.',
   'inaugurada em 21 de abril de 1960'],
  ['r4-02', 'janio', 'Qual presidente renunciou em agosto de 1961?',
   ['Jânio Quadros', 'João Goulart', 'Nereu Ramos', 'Café Filho'],
   'Jânio renunciou depois de cerca de sete meses no cargo, abrindo uma grave crise sucessória.',
   'Renunciei em agosto'],
  ['r4-03', 'goulart', 'O que encerrou o governo de João Goulart?',
   ['O golpe de 1964', 'A Constituição de 1988', 'O fim do mandato e uma reeleição', 'A morte do presidente no cargo'],
   'Goulart foi deposto pelo golpe civil-militar de 1964, que iniciou a ditadura.',
   'Em 1964, um golpe civil-militar me retirou do poder'],
  ['r4-04', 'dutra', 'Qual Constituição foi promulgada durante o governo Dutra?',
   ['A de 1946', 'A de 1891', 'A de 1937', 'A de 1967'],
   'A Constituição de 1946 restabeleceu instituições democráticas após o Estado Novo.',
   'promulgada a Constituição de 1946'],
  ['r4-05', 'dutra', 'Que plano do governo Dutra buscou orientar investimentos em saúde, alimentação, transporte e energia?',
   ['Plano Salte', 'Plano de Metas', 'Plano Real', 'Plano Cruzado'],
   'O nome Salte reúne as iniciais de saúde, alimentação, transporte e energia.',
   'Plano Salte'],
  ['r4-06', 'jk', 'Qual programa de JK previa investimentos em energia, transportes e indústria?',
   ['Plano de Metas', 'Plano Salte', 'Reformas de base', 'II Plano Nacional de Desenvolvimento'],
   'O Plano de Metas teve Brasília como principal símbolo; o crescimento veio acompanhado de inflação.',
   'Plano de Metas'],
  ['r4-07', 'jk', 'Como ficaram conhecidos os trabalhadores que construíram Brasília?',
   ['Candangos', 'Tenentes', 'Bandeirantes', 'Constituintes'],
   'Milhares de trabalhadores, os candangos, participaram da construção da nova capital.',
   'os candangos'],
  ['r4-08', 'janio', 'Qual símbolo representava a campanha de Jânio Quadros pela moralização da política?',
   ['A vassoura', 'A chibata', 'A espada', 'A urna eletrônica'],
   'A vassoura simbolizava a promessa de “varrer” a corrupção.',
   'representada pela vassoura'],
  ['r4-09', 'goulart', 'Que solução permitiu a posse de João Goulart em 1961?',
   ['A adoção temporária do parlamentarismo', 'Uma eleição direta convocada às pressas', 'A nomeação por uma junta militar', 'Um plebiscito realizado antes da posse'],
   'Setores militares se opunham à posse; a saída parlamentarista permitiu sua chegada. Um plebiscito em 1963 restabeleceu o presidencialismo.',
   'adoção temporária do parlamentarismo'],
  ['r4-10', 'goulart', 'Que conjunto de propostas o governo de João Goulart defendeu?',
   ['As reformas de base', 'A política dos governadores', 'O teto de gastos', 'O Plano Cruzado'],
   'As reformas de base incluíam propostas agrárias, educacionais e tributárias.',
   'reformas de base']
 ],
 5: [
  ['r5-01', 'costa', 'Qual ato, editado em 1968, ampliou a repressão e suspendeu garantias?',
   ['AI-5', 'Plano Real', 'CLT', 'Lei da Anistia'],
   'O AI-5, do governo Costa e Silva, permitiu fechar o Congresso, cassar mandatos e suspender garantias fundamentais.',
   'editou o AI-5'],
  ['r5-02', 'figueiredo', 'Quem foi o último presidente da ditadura militar?',
   ['João Figueiredo', 'Castello Branco', 'Emílio Médici', 'Ernesto Geisel'],
   'Figueiredo governou de 1979 a 1985.',
   'último presidente da ditadura militar'],
  ['r5-03', 'medici', 'Qual é uma característica central dos chamados anos de chumbo?',
   ['Intensa repressão política e censura', 'Eleições presidenciais diretas', 'Sufrágio universal sem restrições', 'Plena liberdade de imprensa'],
   'O governo Médici foi marcado por repressão, censura, tortura e desaparecimentos.',
   'anos de chumbo, de intensa repressão política'],
  ['r5-04', 'castello', 'Quem foi o primeiro presidente da ditadura militar iniciada em 1964?',
   ['Castello Branco', 'Costa e Silva', 'Emílio Médici', 'João Figueiredo'],
   'Castello Branco assumiu em abril de 1964 por eleição indireta, após o golpe.',
   'primeiro presidente da ditadura militar'],
  ['r5-05', 'castello', 'O que o AI-2 determinou?',
   ['A extinção dos partidos existentes', 'A anistia aos presos políticos', 'A eleição direta para presidente', 'A promulgação da Constituição de 1988'],
   'O AI-2 extinguiu os partidos existentes e ampliou o poder do regime.',
   'O AI-2 extinguiu os partidos existentes'],
  ['r5-06', 'costa', 'O que aconteceu quando Costa e Silva se afastou por doença, em 1969?',
   ['O vice Pedro Aleixo foi impedido de assumir e uma junta militar passou a governar', 'O vice Pedro Aleixo assumiu normalmente', 'Uma eleição direta foi convocada', 'O presidente do STF assumiu o cargo'],
   'O impedimento de Pedro Aleixo e a junta militar aprofundaram o caráter autoritário do regime.',
   'Pedro Aleixo foi impedido de assumir'],
  ['r5-07', 'medici', 'Como ficou conhecido o forte crescimento econômico do governo Médici?',
   ['Milagre brasileiro', 'Plano de Metas', 'Encilhamento', 'Plano Cruzado'],
   'O “milagre” foi acompanhado de desigualdades e concentração de renda, e não apaga as violações de direitos humanos.',
   'milagre brasileiro'],
  ['r5-08', 'geisel', 'Como foi anunciada a abertura política no governo Geisel?',
   ['Lenta e controlada', 'Imediata e completa', 'Por meio de um plebiscito', 'Com eleição direta em 1974'],
   'A abertura foi anunciada como lenta e controlada, mas o governo manteve práticas autoritárias e repressão.',
   'abertura política lenta e controlada'],
  ['r5-09', 'figueiredo', 'Qual lei foi aprovada durante o governo Figueiredo?',
   ['Lei da Anistia', 'AI-5', 'CLT', 'Lei Áurea'],
   'A Lei da Anistia e a reorganização partidária fizeram parte da abertura.',
   'Lei da Anistia'],
  ['r5-10', 'figueiredo', 'O que defendiam as mobilizações das Diretas Já?',
   ['A eleição presidencial pelo voto popular', 'O fechamento do Congresso', 'A volta da Monarquia', 'A manutenção da eleição indireta'],
   'Mesmo com as Diretas Já, a transição de 1985 ainda ocorreu por eleição indireta.',
   'Diretas Já defenderam a eleição presidencial pelo voto popular']
 ],
 6: [
  ['r6-01', 'sarney', 'Quem elaborou a Constituição promulgada em 1988?',
   ['A Assembleia Nacional Constituinte, com participação social', 'O presidente Sarney, sozinho', 'Uma junta militar', 'O Supremo Tribunal Federal'],
   'A Constituição Cidadã foi fruto de um processo constituinte coletivo.',
   'elaborada pela Assembleia Nacional Constituinte'],
  ['r6-02', 'itamar', 'Durante qual governo foi implantado o Plano Real?',
   ['Itamar Franco', 'Fernando Collor', 'José Sarney', 'Jair Bolsonaro'],
   'O Plano Real foi implantado em 1994, no governo Itamar, com Fernando Henrique Cardoso no Ministério da Fazenda.',
   'Em 1994, foi implantado o Plano Real'],
  ['r6-03', 'dilma', 'Quem foi a primeira mulher a exercer a Presidência do Brasil?',
   ['Dilma Rousseff', 'Michel Temer', 'Itamar Franco', 'José Sarney'],
   'Dilma assumiu em janeiro de 2011 e foi reeleita em 2014.',
   'primeira mulher a exercer a Presidência'],
  ['r6-04', 'sarney', 'Por que José Sarney assumiu a Presidência em 1985?',
   ['Tancredo Neves adoeceu antes da posse e morreu', 'Sarney venceu a eleição direta de 1985', 'Figueiredo renunciou em favor dele', 'Uma junta militar o nomeou'],
   'Sarney era o vice-presidente eleito na chapa de Tancredo, que não chegou a exercer o cargo.',
   'Tancredo Neves, que adoeceu antes da posse'],
  ['r6-05', 'sarney', 'Qual plano econômico foi lançado no governo Sarney para enfrentar a inflação?',
   ['Plano Cruzado', 'Plano Real', 'Plano Salte', 'Plano de Metas'],
   'Sarney enfrentou inflação elevada e lançou planos econômicos, entre eles o Plano Cruzado.',
   'Plano Cruzado'],
  ['r6-06', 'collor', 'A eleição de Fernando Collor, em 1989, foi a primeira de que tipo depois da ditadura?',
   ['Eleição direta para presidente', 'Eleição indireta pelo Colégio Eleitoral', 'Eleição parlamentarista', 'Eleição para a Assembleia Constituinte'],
   'Foi a primeira eleição direta para presidente desde a ditadura.',
   'primeira eleição direta para presidente depois da ditadura'],
  ['r6-07', 'collor', 'O que levou ao processo de impeachment de Fernando Collor?',
   ['Denúncias de corrupção', 'O fim regular do mandato', 'A promulgação de uma nova Constituição', 'Uma guerra externa'],
   'As denúncias levaram a investigações, manifestações e ao impeachment; Collor renunciou antes do fim do julgamento.',
   'Denúncias de corrupção levaram'],
  ['r6-08', 'fhc', 'Que mudança constitucional permitiu a Fernando Henrique Cardoso disputar um segundo mandato?',
   ['A permissão de reeleição para cargos executivos', 'O fim do voto direto', 'A adoção do parlamentarismo', 'A criação do Colégio Eleitoral'],
   'FHC foi reeleito após a mudança constitucional que passou a permitir a reeleição.',
   'permitiu a reeleição para cargos executivos'],
  ['r6-09', 'temer', 'Como Michel Temer chegou à Presidência em 2016?',
   ['Por sucessão constitucional, como vice-presidente', 'Por uma eleição presidencial em 2016', 'Por escolha de uma junta militar', 'Por nomeação do Supremo Tribunal Federal'],
   'Temer assumiu interinamente em maio e definitivamente em agosto de 2016, após o impeachment de Dilma Rousseff.',
   'sucessão constitucional como vice-presidente'],
  ['r6-10', 'bolsonaro', 'Qual crise sanitária marcou profundamente o governo de 2019 a 2022?',
   ['A pandemia de covid-19', 'A epidemia de gripe de 1918', 'A campanha contra a varíola de 1904', 'A crise do petróleo de 1973'],
   'O mandato de Jair Bolsonaro foi profundamente marcado pela pandemia de covid-19.',
   'pandemia de covid-19']
 ]
};

/** Temas das questões, para distribuir o banco e indicar o que revisar. */
export const TOPICS = {
 presidentes: 'Presidentes e mandatos',
 acontecimentos: 'Acontecimentos históricos',
 instituicoes: 'Instituições e transformações políticas',
 sociedade: 'Contexto social e econômico',
 transicoes: 'Transições e sucessões'
};
const topicOf = {
 'r1-01': 'presidentes',
 'r1-02': 'transicoes',
 'r1-03': 'instituicoes',
 'r1-04': 'instituicoes',
 'r1-05': 'acontecimentos',
 'r1-06': 'instituicoes',
 'r1-07': 'transicoes',
 'r1-08': 'acontecimentos',
 'r1-09': 'transicoes',
 'r1-10': 'presidentes',
 'r2-01': 'presidentes',
 'r2-02': 'instituicoes',
 'r2-03': 'transicoes',
 'r2-04': 'acontecimentos',
 'r2-05': 'sociedade',
 'r2-06': 'sociedade',
 'r2-07': 'sociedade',
 'r2-08': 'acontecimentos',
 'r2-09': 'acontecimentos',
 'r2-10': 'acontecimentos',
 'r3-01': 'instituicoes',
 'r3-02': 'presidentes',
 'r3-03': 'transicoes',
 'r3-04': 'instituicoes',
 'r3-05': 'presidentes',
 'r3-06': 'sociedade',
 'r3-07': 'transicoes',
 'r3-08': 'instituicoes',
 'r3-09': 'transicoes',
 'r3-10': 'instituicoes',
 'r4-01': 'acontecimentos',
 'r4-02': 'transicoes',
 'r4-03': 'transicoes',
 'r4-04': 'instituicoes',
 'r4-05': 'presidentes',
 'r4-06': 'presidentes',
 'r4-07': 'sociedade',
 'r4-08': 'presidentes',
 'r4-09': 'instituicoes',
 'r4-10': 'sociedade',
 'r5-01': 'instituicoes',
 'r5-02': 'presidentes',
 'r5-03': 'sociedade',
 'r5-04': 'presidentes',
 'r5-05': 'instituicoes',
 'r5-06': 'transicoes',
 'r5-07': 'sociedade',
 'r5-08': 'instituicoes',
 'r5-09': 'instituicoes',
 'r5-10': 'sociedade',
 'r6-01': 'instituicoes',
 'r6-02': 'acontecimentos',
 'r6-03': 'presidentes',
 'r6-04': 'transicoes',
 'r6-05': 'acontecimentos',
 'r6-06': 'instituicoes',
 'r6-07': 'acontecimentos',
 'r6-08': 'instituicoes',
 'r6-09': 'transicoes',
 'r6-10': 'sociedade'
};

const byId = id => CATALOG.find(p => p.id === id);

/** Banco completo, por sala. A alternativa correta está no índice 0 (antes de embaralhar). */
export const QUESTION_BANK = Object.fromEntries(Object.entries(raw).map(([roomId, list]) => {
 const room = ROOMS.find(r => r.id === Number(roomId));
 return [roomId, list.map(([id, panel, question, options, explanation, evidence]) => {
  const p = byId(panel);
  return {
   id, room: Number(roomId), period: room ? room.title + ' · ' + room.years : '', topic: topicOf[id], topicLabel: TOPICS[topicOf[id]],
   question, options, answer: 0, explanation, panel, evidence,
   source: p?.source || null, sourceName: p?.sourceName || null
  };
 })];
}));
export const ALL_QUESTIONS = Object.values(QUESTION_BANK).flat();

/** Embaralhamento de Fisher–Yates; `rng` retorna números em [0, 1). */
export function shuffle(list, rng = Math.random) {
 const a = [...list];
 for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
 return a;
}
/** Sorteia `n` itens distintos (sem repetição). */
export function sample(list, n, rng = Math.random) { return shuffle(list, rng).slice(0, Math.max(0, Math.min(n, list.length))); }
/** Embaralha as alternativas e reposiciona o índice da resposta correta. */
export function shuffleOptions(q, rng = Math.random) {
 const order = shuffle(q.options.map((_, i) => i), rng);
 return { ...q, options: order.map(i => q.options[i]), answer: order.indexOf(q.answer) };
}
/** Sessão de uma sala: 5 questões sorteadas sem repetição, alternativas embaralhadas. */
export function roomSession(roomId, rng = Math.random, size = ROOM_SESSION_SIZE) {
 return sample(QUESTION_BANK[roomId] || [], size, rng).map(q => shuffleOptions(q, rng));
}
/** Revisão geral: 2 questões de cada sala (12), na ordem das salas. */
export function generalSession(rng = Math.random, perRoom = GENERAL_PER_ROOM) {
 return ROOMS.flatMap(r => sample(QUESTION_BANK[r.id] || [], perRoom, rng)).map(q => shuffleOptions(q, rng));
}

/** Temas a revisar: agrupa as questões erradas por tema e pela ficha relacionada. */
export function reviewTopics(questions, answers) {
 const groups = new Map();
 questions.forEach((q, i) => {
  if (answers[i] === q.answer) return;
  const g = groups.get(q.topic) || { topic: q.topic, label: TOPICS[q.topic] || q.topic, panels: [] };
  if (!g.panels.includes(q.panel)) g.panels.push(q.panel);
  groups.set(q.topic, g);
 });
 return [...groups.values()];
}
