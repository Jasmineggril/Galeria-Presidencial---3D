/** Missões de investigação: uma por sala, opcionais, com etapas verificáveis.
 *
 * Módulo puro, usado pelo site e pelo backend (via ranking.js). Cada etapa é
 * conferida a partir do que a pontuação já registra (presidentes conhecidos,
 * objetos examinados, conversa com o guia, quizzes concluídos), então a missão
 * pode ser retomada a qualquer momento e nada depende da cantina.
 *
 * O "retorno" de cada missão é uma simplificação pedagógica: resume fatos que
 * os objetos e as fichas indicadas já apresentam com fonte.
 */
export const STEP_KINDS = Object.freeze({guide: 'Conversar com o guia', object: 'Examinar o objeto', meet: 'Conhecer o presidente', quiz: 'Concluir o quiz da sala'});

export const INVESTIGATIONS = Object.freeze([
  {
    id: 'investigacao-proclamacao', room: 1,
    title: 'Investigar a Proclamação da República',
    goal: 'Descobrir como o novo regime foi criado e quem podia participar dele.',
    steps: [
      {kind: 'guide', room: 1, label: 'Ouça o tipógrafo, guia da Sala 01'},
      {kind: 'object', id: 'decreto-1-1889', label: 'Examine o Decreto nº 1, de 1889'},
      {kind: 'object', id: 'constituicao-1891', label: 'Examine a Constituição de 1891'},
      {kind: 'meet', id: 'deodoro', label: 'Conheça Deodoro da Fonseca'},
      {kind: 'meet', id: 'floriano', label: 'Conheça Floriano Peixoto'}
    ],
    debrief: 'A República foi proclamada por um decreto provisório e organizada pela Constituição de 1891. As regras novas, porém, deixaram analfabetos e outros grupos fora do voto: a participação política continuou restrita.'
  },
  {
    id: 'investigacao-cafe', room: 2,
    title: 'Compreender o café, as cidades e os conflitos',
    goal: 'Relacionar a economia do café com as transformações e os conflitos da Primeira República.',
    steps: [
      {kind: 'guide', room: 2, label: 'Ouça a professora, guia da Sala 02'},
      {kind: 'object', id: 'mapa-cafe-ferrovias', label: 'Examine o mapa do café e das ferrovias'},
      {kind: 'object', id: 'cartilha-aprendizes', label: 'Examine o caderno das Escolas de Aprendizes Artífices'},
      {kind: 'meet', id: 'campos', label: 'Conheça Campos Sales'},
      {kind: 'meet', id: 'washington', label: 'Conheça Washington Luís'},
      {kind: 'quiz', room: 2, label: 'Conclua o quiz da Sala 02'}
    ],
    debrief: 'O país dependia da exportação de café, e a crise de 1929 mostrou essa fragilidade. Ao mesmo tempo, a política dos governadores concentrava o poder, e quem não sabia ler ficava fora do voto.'
  },
  {
    id: 'investigacao-vargas', room: 3,
    title: 'Trabalho e voto na Era Vargas',
    goal: 'Entender as mudanças trabalhistas e eleitorais e a ditadura do Estado Novo.',
    steps: [
      {kind: 'guide', room: 3, label: 'Ouça a operária, guia da Sala 03'},
      {kind: 'object', id: 'cedula-1932', label: 'Examine a cédula do voto secreto'},
      {kind: 'object', id: 'clt-1943', label: 'Examine a CLT'},
      {kind: 'meet', id: 'vargas', label: 'Conheça Getúlio Vargas'},
      {kind: 'quiz', room: 3, label: 'Conclua o quiz da Sala 03'}
    ],
    debrief: 'O Código Eleitoral de 1932 trouxe o voto secreto e o voto das mulheres, e a CLT reuniu as leis trabalhistas em 1943. No mesmo período, o Estado Novo impôs censura e repressão.'
  },
  {
    id: 'investigacao-brasilia', room: 4,
    title: 'Explorar o contexto da construção de Brasília',
    goal: 'Descobrir como a modernização do país e a nova capital marcaram a República de 1946.',
    steps: [
      {kind: 'guide', room: 4, label: 'Ouça o candango, guia da Sala 04'},
      {kind: 'object', id: 'planta-brasilia', label: 'Examine a planta da nova capital'},
      {kind: 'object', id: 'lei-petrobras', label: 'Examine a Lei nº 2.004, de 1953'},
      {kind: 'meet', id: 'jk', label: 'Conheça Juscelino Kubitschek'},
      {kind: 'quiz', room: 4, label: 'Conclua o quiz da Sala 04'}
    ],
    debrief: 'Brasília foi construída por milhares de trabalhadores e inaugurada em 1960, dentro do Plano de Metas. O crescimento veio com inflação, e a democracia de 1946 terminou com o golpe de 1964.'
  },
  {
    id: 'investigacao-censura', room: 5,
    title: 'Censura, repressão e resistência',
    goal: 'Entender como a ditadura restringiu direitos e como a abertura aconteceu.',
    steps: [
      {kind: 'guide', room: 5, label: 'Ouça a jornalista, guia da Sala 05'},
      {kind: 'object', id: 'maquina-redacao', label: 'Examine a máquina de escrever da redação'},
      {kind: 'object', id: 'lei-anistia', label: 'Examine a Lei da Anistia'},
      {kind: 'meet', id: 'costa', label: 'Conheça Costa e Silva'},
      {kind: 'meet', id: 'geisel', label: 'Conheça Ernesto Geisel'},
      {kind: 'quiz', room: 5, label: 'Conclua o quiz da Sala 05'}
    ],
    debrief: 'O AI-5 ampliou a censura e a repressão. A abertura foi lenta e controlada: a Anistia veio em 1979, e a transição de 1985 ainda foi indireta, apesar das Diretas Já.'
  },
  {
    id: 'investigacao-redemocratizacao', room: 6,
    title: 'Analisar a redemocratização',
    goal: 'Comparar os direitos da Constituição de 1988 com as regras das salas anteriores.',
    steps: [
      {kind: 'guide', room: 6, label: 'Ouça a mesária, guia da Sala 06'},
      {kind: 'object', id: 'constituicao-1988', label: 'Examine a Constituição de 1988'},
      {kind: 'object', id: 'cedula-real', label: 'Examine a cédula ilustrativa do real'},
      {kind: 'meet', id: 'sarney', label: 'Conheça José Sarney'},
      {kind: 'meet', id: 'collor', label: 'Conheça Fernando Collor'},
      {kind: 'quiz', room: 6, label: 'Conclua o quiz da Sala 06'}
    ],
    debrief: 'A Constituição de 1988 ampliou o voto e definiu o racismo como crime. Eleições diretas, impeachments e a estabilização da moeda mostram que a democracia também é feita de crises e de instituições.'
  }
]);

export const investigationByRoom = room => INVESTIGATIONS.find(m => m.room === Number(room)) || null;

/** A etapa está cumprida neste estado de pontuação? (estado normalizado por ranking.js) */
export function stepDone(state, step) {
  if (step.kind === 'guide') return !!state.guides?.[step.room];
  if (step.kind === 'object') return !!state.objects?.[step.id];
  if (step.kind === 'meet') return !!state.met?.[step.id];
  if (step.kind === 'quiz') return !!state.quizzes?.['sala-' + step.room];
  return false;
}

/** Progresso de todas as missões: etapas feitas, total e se a missão terminou. */
export function investigationProgress(state) {
  return INVESTIGATIONS.map(m => {
    const steps = m.steps.map(s => ({...s, done: stepDone(state, s)}));
    const done = steps.filter(s => s.done).length;
    return {id: m.id, room: m.room, title: m.title, goal: m.goal, debrief: m.debrief, steps, done, total: steps.length, complete: done === steps.length, started: done > 0};
  });
}
