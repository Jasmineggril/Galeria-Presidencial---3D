# Desempenho, responsividade e acessibilidade universal — dezembro de 2026

> Escopo: quatro modos de experiência (Automático, Completo 3D, Leve 3D e
> 2D acessível), gerenciador adaptativo de qualidade, conexões lentas,
> recuperação de falhas, testes e evidências.
> Data das medições: 13–14/12/2026. Repositório: `Jasmineggril/Galeria-Presidencial---3D`.

**Princípio orientador:** a capacidade de processamento do dispositivo não
determina o direito do visitante de acessar o conhecimento. A fidelidade
visual pode variar; a informação, a acessibilidade, a interatividade
educativa e a continuidade da aprendizagem são preservadas.

---

## 1. Arquitetura dos modos de experiência

### 1.1 Os quatro modos

| Modo | Padrão | O que faz | Quem decide |
|---|---|---|---|
| **Automático** (`auto`) | **Sim, para novos visitantes** | Mede os quadros em tempo real, ajusta primeiro parâmetros de baixo custo e, só depois **oferece** (com consentimento) o Leve e, se necessário, o 2D. Com desempenho estável, devolve o nível completo. | O museu, dentro de limites e sempre avisando |
| **Completo 3D** (`full`) | Não | Nível máximo: texturas cheias, luzes e brilhos, personagens translúcidos, guia em taxa cheia. Nunca é rebaixado automaticamente. | Visitante |
| **Leve 3D** (`light`) | Não | Resolução interna reduzida, limite de pixel ratio, texturas menores, luzes/brilhos simplificados, guia em ~15 Hz, material da sala reconstruído mais leve. Mesmas salas, fichas, quizzes, cantina e passaporte. | Visitante ou capacidade medida |
| **2D acessível** (`2d`) | Não (é a saída quando não há WebGL) | Sem motor gráfico: as seis salas, as 36 fichas, linha do tempo, quizzes, cantina, moedas, fontes, diálogos, passaporte e progresso funcionam em texto. A biblioteca 3D **nem é baixada**. | Visitante, ou ausência de WebGL |

O modo fica em `gp.prefs.v1.mode` (preferência do visitante, normalizada por
`normalizePrefs`). A chave legada `gp.quality` (`alta|baixa`) **não é mais a
fonte do modo**: ela passou a refletir o nível de renderização aplicado
(escrita por `scene.setQuality`), mantida apenas por compatibilidade.

### 1.2 Módulo central: `dist/quality.js`

Módulo puro, sem DOM, testável com relógio injetado:

- `EXPERIENCE_MODES` / `RENDER_LEVELS` / rótulos em português;
- `detectCapabilities()` — **somente informações do navegador**:
  `navigator.connection` (saveData, effectiveType), `deviceMemory`,
  `hardwareConcurrency`, `maxTouchPoints` + `any-pointer: fine` (só-ponteiro)
  e sonda de WebGL. Não usa resolução, sistema operacional nem modelo do
  aparelho; toque grande sozinho **não** é sinal de aparelho fraco.
- `initialLevel(mode, caps)` — sem WebGL → `2d`; restrição medida ou aparelho
  só de toque → `light` (que **sobe sozinho** se os quadros estabilizarem);
  escolha manual respeitada sempre.
- `createQualityManager()` — amostragem de FPS com:
  - aquecimento de 8 s (nada é medido durante a abertura da sala);
  - janela de 2 s, com folga mínima entre decisões (anti-oscilação);
  - **1º** ajuste fino (`detail` 1 → 0.5, passo 0,15, custo baixíssimo: só
    escala resolução interna/texturas);
  - **2º** oferta única do Leve; **3ª** oferta única do 2D — nunca
    aplicação sem consentimento (`qm.accept` / `qm.reject`);
  - subida cautelosa (FPS ≥ 50 por 3 janelas + folga de 45 s) devolve o
    nível quando o modo é Automático;
  - modo manual: **nenhuma decisão automática**;
  - `noteContextLost()` → nível `2d` com motivo (`forced: true`), preservando
    a escolha de modo; `resume()` volta ao nível do modo quando há WebGL.

### 1.3 Orquestração (`dist/museum.js`) e cena (`dist/scene.js`)

- Rádio “Modo de experiência” nas Configurações (Automático primeiro) e o
  botão `#quality-button` do menu “⋯” percorre `auto → full → light → 2d`;
  o `aria-label` anuncia “Modo de experiência: …”.
- `autoTick` (um `requestAnimationFrame` de baixo custo) alimenta o
  gerenciador **apenas** no modo Automático; decisões viram diálogo de
  oferta com “Aceitar”/“Agora não” (oferta registrada: não insiste).
- `in3D()` protege **todas** as chamadas de cena (trocar sala, iniciar
  visita, observar, guia, busto) — a cena pausada/inexistente nunca bloqueia
  o conteúdo textual.
- `scene.setQuality(level, {rebuild, detail})` aplica: `renderPixelRatio()`
  (teto 1,75 e orçamento de 2,6 M px no Completo; teto 1 e 1,28 M px no
  Leve; ×`detail`, piso 0,4), escala de texturas (`texSize`), classes CSS
  (`gp-glow`, `gp-accent-light`), taxa do guia e reconstrução da sala.
- `pauseScene()`/`resumeScene()` liberam a renderização quando a sala 3D
  não está em uso; `disposeExhibition()` libera geometrias/texturas/materiais
  ao trocar de sala ou reconstruir.

---

## 2. Conexões lentas

- **A-Frame (1.277.807 B) passou a ser baixado sob demanda** em
  `boot3D()`; o modo 2D nunca o pede e a página de texto renderiza antes.
  Falha de download vira mensagem + “Tentar de novo”, não trava.
- `config.js` com `defer`; imagens do acervo com `loading="lazy"` + largura/
  altura declarados (sem layout shift).
- Sinais `saveData` ou conexão `2g`/`3g` → nível Leve inicial (só leitura
  do navegador, sem download extra).
- Timeout de 25 s da cena mostra o painel de recuperação (nunca dispara em
  modo 2D ou com cena iniciada).
- Áudio: narração só carrega sob comando do visitante (botão “Ouvir”).
- **Não há** service worker/offline: suporte offline **não é declarado**.

---

## 3. Recuperação de falhas

| Falha | Detecção | Recuperação oferecida |
|---|---|---|
| Sem WebGL | sonda em `detectCapabilities` | Abre direto no 2D, com motivo no painel |
| Perda de contexto WebGL | listener `webglcontextlost` na cena | Vai ao 2D com explicação (“placa de vídeo, driver ou economia de energia”), preserva a escolha de modo e oferece “Voltar à sala 3D”; `webglcontextrestored` avisa que a gráfica voltou |
| Biblioteca 3D não baixa | `onerror` do script dinâmico | Mensagem + “Tentar a sala 3D de novo” + “Usar o modo 2D acessível” |
| Cena lenta/travada (25 s) | timeout de abertura | Painel de recuperação com as duas alternativas |
| Erro de inicialização da cena | callback `error` do A-Frame | Mesmo painel, com motivo textual |
| Promessa rejeitada / recurso não baixado | `unhandledrejection` + `error` (captura) | Aviso único no popover (rede/áudio/genérico), sem travar e sem repetir |
| Perda de conexão durante atividade | falhas de `fetch` no mesmo handler | “Sua visita continua salva — tente novamente” |

**Progresso:** progresso, carteira, quiz, avatar e preferências são gravados
em `localStorage` **fora da cena 3D**; trocar de modo (em qualquer direção)
não os toca — verificado em navegador (teste C11).

---

## 4. Problemas identificados na auditoria e corrigidos

| # | Problema (linha de base `1c7a835`) | Correção |
|---|---|---|
| 1 | `#tour-open` era o único botão **sem nome acessível** | Marcado `hidden` (controle já existe no menu) — a11y: 1 → 0 sem nome |
| 2 | `#gallery-status` não era região viva | `role="status"` — trocas de modo/sala anunciadas a leitores de tela |
| 3 | Sem tratamento de `webglcontextlost` (falha silenciosa) | Listeners + pausa/recuperação + explicação ao visitante |
| 4 | Sem `unhandledrejection` (erro de rede/áudio invisível) | Handler global com aviso único e compreensível |
| 5 | A-Frame (1,2 MB) bloqueava a primeira pintura | Carregamento sob demanda a partir do `boot3D` |
| 6 | Falha da cena só mostrava texto, sem saída | Painel com “Tentar de novo” e “Usar o modo 2D” |
| 7 | Chave legada `gp.quality` decidia o nível sozinha (aparelho de toque sem sinais de RAM/núcleos caía no Completo) | Nível inicial passou a sair dos sinais do navegador; toque-only começa no Leve e **sobe sozinho** quando estável |
| 8 | Rádio “Automático” não vinha marcado no HTML | `checked` no HTML + sincronização ao abrir as Configurações |
| 9 | Cabeçalho/`?backend=` (commit `11db97e`) | Navegação quebra em duas linhas até 1060 px; `?backend=` só em localhost |

Itens auditados e **mantidos** (sem mudança necessária): janelas `<dialog>`
com cabeçalho fixo e × de 44 px; `loading="lazy"` no acervo; teclas/Esc/foco
devolvido; skip link; 53 media queries; alvos de toque de 44 px nos botões
da cena (o gate de 361 px em `museum.css` é coberto por
`.scene-tools .tool-button { min-width: 44px; min-height: 44px }`).

---

## 5. Resultados comparativos de desempenho

### 5.1 Ambiente (idêntico nos dois lados)

Playwright 1.66, Chromium headless, **WebGL por SwiftShader (software)**,
servidor local, mesma máquina. Os FPS são, portanto, **emulados** e servem
para comparação relativa, não como meta de dispositivo real.

### 5.2 Linha de base (`1c7a835`) × código atual

| Indicador | Base 13/12 | Atual 14/14 | Variação |
|---|---:|---:|---|
| DOMContentLoaded (texto visível) | 1687 ms | **1534 ms** | −153 ms |
| Evento `load` | 1781 ms | 2389 ms | +608 ms* |
| Transferência total | 4 363 504 B / 87 req | 4 392 500 B / 88 req | +29 KB (módulo novo) |
| Heap JS (antes → depois, delta 3 s) | 24,5 MB → 24,5 MB (0) | 24,5 MB → 24,5 MB (0) | — |
| FPS padrão (software) | 9,7 | **10,6** | +9 % |
| Botões sem nome acessível | **1** | **0** | corrigido |
| Controles interativos / de formulário | 273 / 38 | 278 / 42 | +5 / +4 (modos) |
| Erros de console e de página | 0 | 0 | — |
| Viewports (9 tamanhos) sem estouro horizontal | 9/9 | 9/9 | — |
| Foco perdido ao abrir/fechar janelas | 0 | 0 | — |

\* O evento `load` agora espera o A-Frame baixado dinamicamente; o que o
visitante percebe (DOM pintado) melhorou — é o DCL acima. Em rede real a
diferença é maior: o texto não espera a biblioteca 3D.

### 5.3 3D × 2D no mesmo servidor (medição nova, `measure2d.mjs`)

| Indicador | Automático/3D | 2D acessível | Ganho |
|---|---:|---:|---:|
| DOMContentLoaded | 1544 ms | **352 ms** | −77 % |
| Evento `load` | 2596 ms | **429 ms** | −83 % |
| Transferência | 4 392 500 B | **3 114 393 B** | −1 278 107 B (≈ o A-Frame) |
| Requisições | 88 | 87 | −1 |
| A-Frame baixado | sim | **não** | — |
| Cena 3D criada | sim | não | zero custo de abertura |

### 5.4 Completo × Leve (bateria `modes.mjs`, software)

| Nível | FPS emulado |
|---|---:|
| Completo 3D | 8,7–9,7 |
| Leve 3D | **11,8–12,8** (+30 a +35 %) |

Meta teórica (60 FPS Completo / 30 FPS Leve) **não** é verificável em
SwiftShader e não foi alegada; em GPU real a diferença esperada é a mesma
direção, maior magnitude.

### 5.5 Conexão limitada

Em contexto com `navigator.connection.effectiveType = '2g'` (injetado no
navegador), o museu abre no nível **Leve** (`levelSource: 'caps'`) com a
cena já renderizando em `quality: baixa` — sem download adicional e sem
bloquear o conteúdo.

---

## 6. Testes executados

| Suíte | Comando | Resultado |
|---|---|---|
| Unitários/estruturais (27 arquivos + `experience-modes.test.js`) | `npm test` | **212/212 passando** (191 da linha de base + 21 novos) |
| Verificação de sintaxe de todo o código | `npm run check` | **212/212** (inclui `node --check dist/quality.js`) |
| Bateria de navegador (Playwright, 34 verificações) | `modes.mjs` | **34/34**, 0 erros de console/página |
| Medição de desempenho/responsividade/a11y (harness) | `measure.mjs` | 9 viewports, 2 janelas, a11y — ver §5.2 |
| 3D × 2D (tempo de carga) | `measure2d.mjs` | ver §5.3 |

### 6.1 Cobertura dos testes novos (`tests/experience-modes.test.js`, 21)

Modo padrão e normalização · sinais do navegador (saveData/2g/memória/
núcleos) e **não**-sinais (ponteiro, resolução) · WebGL ausente → 2D ·
aquecimento sem decisões · ajuste fino antes de qualquer oferta · oferta
única do Leve com recusa registrada · aceite + volta automática com
estabilidade · oferta única do 2D em desempenho crítico · modo manual sem
decisões · perda de contexto com motivo e modo preservado · folgas
anti-oscilação · aparelho só de toque que **sobe sozinho** · fiação no museu,
na cena, nas Configurações e no CSS · quatro rádios no HTML · região viva do
status · A-Frame sob demanda · falhas não previstas com aviso único ·
conteúdo textual independente da cena.

### 6.2 Classificação das evidências

- **Automatizados:** todos os 212 testes de código e as 34 verificações de
  navegador.
- **Emulados:** WebGL via SwiftShader (FPS), rede 2G via
  `NetworkInformation` injetado, 9 viewports por redimensionamento de
  janela (não por dispositivo físico).
- **Físicos:** **não executados** — nenhum celular de entrada, tablet
  escolar ou máquina sem GPU foi testado nesta rodada.
- **Estimados:** as metas de FPS (§9 do briefing) e a magnitude do ganho em
  GPU real.
- **Não executados:** testes de leitor de tela com voz (NVDA/VoiceOver),
  zoom de 200–400 %, auditoria formal de contraste, testes offline/PWA.

---

## 7. Acessibilidade e responsividade: o que mudou

- **Nome acessível completo:** 0 botões sem nome (era 1).
- **Região viva** no status da galeria: modo, sala e trocas são anunciados.
- **Modo 2D = acesso sem exploração 3D:** teclado/mouse/touch percorrem
  salas, fichas, quiz, cantina, moedas, fontes e passaporte; HUD 3D e
  controles de cena são ocultados (`html.mode-2d`), o conteúdo flui
  (`height:auto`) e nada depende de WebGL.
- **Movimento reduzido** e volume continuam valendo em todos os modos
  (preferências não são reduzidas pela qualidade gráfica).
- **Alvos de toque ≥ 44 px** mantidos nos 9 tamanhos de viewport.
- **Janelas:** continuam `role=dialog` implícito via `<dialog>`, cabeçalho
  fixo, × “Fechar janela”, Esc, foco devolvido — verificado em 320×568 e
  1920×1080 com rolagem interna.
- **Aviso de qualidade não remove acessibilidade:** rebaixar resolução só
  afeta texturas/luzes — legendas, roteiros, navegação por teclado e
  alternativas a gestos permanecem.

**Não declarada conformidade WCAG 2.2 AA:** os itens acima foram medidos por
automação; contraste, zoom e leitor de tela dependem de auditoria própria.

---

## 8. Limitações técnicas restantes

1. **FPS medido em software (SwiftShader)** — números absolutos baixos por
   construção; a comparação relativa é válida, a meta de dispositivo real
   não foi verificada.
2. **Sem testes em dispositivos físicos** (celulares de entrada, tablets,
   máquinas sem GPU).
3. **Sem auditoria formal de WCAG** (contraste, zoom 400 %, leitores de tela).
4. **Sem PWA/service worker:** nada de suporte offline declarado.
5. **Áudios (≈12 MB em mp3)** continuam sob demanda, mas sem pré-carregamento
   progressivo nem transcodificação para ogg/aac.
6. `lula-piloto.html` (página separada do piloto) ainda carrega o A-Frame
   estaticamente — só o museu principal usa carregamento sob demanda.
7. O modo Automático não faz *benchmark* de draw calls por quadro (custo
   proibido no briefing); decide só por FPS/estabilidade/estados do navegador.
8. Ofertas de downgrade acontecem no máximo uma vez por visita e não
   persistem como “recusado” entre sessões (a recusa vale para a sessão).

---

## 9. Recomendações de manutenção

- Ao adicionar cena 3D em outro lugar, passar por `in3D()`/`setQuality()` e
  registrar geometrias no `disposeExhibition()` correspondente.
- Ao adicionar elemento interativo, garantir nome acessível e alvo ≥ 44 px
  (o harness `measure.mjs` acusa em `a11y.noName`).
- Qualquer novo teste deve entrar em `npm test` (o `check` também roda a
  suíte); manter `dist/quality.js` no `check`.
- Ao publicar: push em `main` → GitHub Actions → deploy hook da Vercel
  (`.github/workflows/vercel-deploy.yml`).
- Reexecutar `measure.mjs` e `modes.mjs` após mudanças de cena e comparar com
  `baseline.json`/`updated.json` (arquivos do harness, fora do repositório).

---

## 10. Arquivos modificados (relação à linha de base `1c7a835`)

| Arquivo | Mudança |
|---|---|
| `dist/quality.js` | **novo** — modos, capacidade, gerenciador adaptativo |
| `dist/museum.js` | orquestração dos modos, ofertas, boot/`boot3D` sob demanda, guardas `in3D()`, falhas globais |
| `dist/scene.js` | `setQuality`, pixel ratio, escala de texturas, pausa/retomada, perda de contexto, dispose |
| `dist/prefs.js` | preferência `mode` (padrão `auto`) |
| `dist/index.html` | campo “Modo de experiência”, painel 2D, ações de recuperação, `role="status"`, A-Frame fora do HTML estático |
| `dist/museum.css` | estilo do painel 2D e `html.mode-2d` |
| `dist/config.js` | `?backend=` restrito a localhost |
| `package.json` | `check` inclui `dist/quality.js` |
| `tests/experience-modes.test.js` | **novo** — 21 testes |
| `docs/performance-accessibility-2026-12.md` | **novo** — este documento |
