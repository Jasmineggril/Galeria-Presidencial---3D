/** Fontes oficiais lidas para os guias e os objetos históricos.
 * checked: 'lida' (texto conferido) ou 'portal' (portal oficial de referência). */
import {SOURCES as HISTORY_SOURCES} from './history-data.js';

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
