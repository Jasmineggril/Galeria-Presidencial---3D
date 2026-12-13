# Auditoria de QA — Galeria Presidencial 3D

**Data:** 11/12/2026 · **Versão auditada:** commit `885c37f` (`main`), pacote 0.13.0
**Ambiente:** Windows 11, Node 26.13.1, Python 3.12, navegador Chromium integrado ao Claude (sem GPU dedicada, WebGL por software), servidor local `python -m http.server`, backend local `server/server.js`.

## Como os testes foram feitos

- **Automatizados:** `npm test`, `npm run check`, `node --test tests/backend.integration.test.js` e o teste Python com `python -m unittest`.
- **Dados:** script que carrega os módulos reais (`catalog.js`, `quiz-bank.js`, `history-data.js`, `wallet.js`) e confere contagens, arquivos e hashes.
- **Backend:** sondagem com requisições reais a uma instância local, incluindo casos fora da suíte.
- **Navegador:** o museu foi percorrido **com teclas reais simuladas** (W, setas, E), por um piloto automático que lê a posição do visitante por `window.GP_DEBUG.state()`. Nenhuma posição foi "teletransportada" nesse percurso. Quiz, cantina, avatar, narração e conta foram operados pelos botões da interface.
- **Sem WebGL e sem síntese de voz:** cópia temporária do site com `getContext('webgl')` e `speechSynthesis` desativados antes do carregamento.

**Limitações:** não houve teste em aparelho físico (Android, iOS, tablet), headset de RV nem controle de videogame real. O FPS medido no navegador integrado não representa o desempenho real. O conteúdo histórico não foi validado contra fontes acadêmicas.

## Resultados

| ID | Funcionalidade | Resultado | Severidade | Evidência | Correção sugerida |
|---|---|---|---|---|---|
| T01 | Suíte automatizada Node | APROVADO | — | 98/98 antes desta auditoria; 102/102 com os novos testes (96 registrados no README em 29/11) | — |
| T02 | Teste Python (alinhamento ElevenLabs) | APROVADO | — | 2/2 com `python -m unittest`; não roda com `npm test` | Documentar o comando no README |
| T03 | **Publicação na Vercel (link do README)** | **REPROVADO** | **Crítica** | Ver B01 | Ver B01 |
| T04 | Publicação no GitHub Pages | APROVADO | — | Workflow `Deploy GitHub Pages` de `885c37f` com sucesso; `open-canteen` e `bustos-referencias/assets/01-espada.webp` respondem 200 | — |
| T05 | Seis salas carregam | APROVADO | — | Salas 1 a 6 visitadas no percurso real | — |
| T06 | 36 bustos alcançáveis, fichas corretas | APROVADO | — | 36/36 alcançados a pé; E abriu a ficha com o nome certo em todos | — |
| T07 | Colisão com paredes e pedestais | APROVADO | — | 12 s de W pararam em z = −10,68 (parede); desvio dos pedestais nas rotas; `world.test.js` | — |
| T08 | Porta e escada | APROVADO | — | Porta aberta com E, descida degrau a degrau (y 0 → −1,5), troca para a sala seguinte (salas 1→2, 3→4, 5→6) | — |
| T09 | Elevador | APROVADO | — | Salas 2→3 e 4→5 pelo elevador | — |
| T10 | Painel de transição histórica | APROVADO | — | "Você está saindo de República Oligárquica e entrando em Era Vargas e transição…" | — |
| T11 | Conclusão do percurso | APROVADO | — | Saída da sala 6: "Você concluiu o percurso." e "36 de 36 fichas abertas" | — |
| T12 | Bancos (sentar e levantar) | NÃO TESTADO | — | Coberto só por `world.test.js` | Teste manual |
| T13 | WASD e setas | APROVADO | — | W avança cerca de 1,3 m/s; ← gira; A desloca de lado em relação à câmera | — |
| T14 | Interação por E; segurar não repete | APROVADO | — | Segurar E com 8 repetições abriu a ficha 1 vez. Espaço e Enter estão cobertos por `interaction.test.js` | — |
| T15 | Movimento pausado com janela aberta | APROVADO | — | W com a ficha aberta não move; depois do Esc, o foco volta à cena e o movimento retorna sem tecla presa | — |
| T16 | Joystick virtual (320 px) | APROVADO | — | Arrastar para cima levou z de 4,00 a 0,21; o código usa *pointer capture* para soltar | — |
| T17 | Controle de videogame | NÃO TESTADO | — | Exige aparelho; `gamepad.test.js` passa | Teste com controle real |
| T18 | Câmeras 1ª, 3ª e elevada sem atravessar paredes | NÃO TESTADO | — | Só `camera-input.test.js` | Teste manual nas 6 salas |
| T19 | Clique no chão na visão elevada | NÃO TESTADO | — | — | Teste manual |
| T20 | Girar o busto (Z/X) | NÃO TESTADO | — | Medição inconclusiva | Teste manual |
| T21 | Quiz da sala | APROVADO | — | 5 de 10, IDs únicos da sala; confirmar fica desativado sem escolha; explicação e fonte aparecem; resposta fixa depois de confirmada; 3/5 → "quiz concluído" | — |
| T22 | Revisão geral | APROVADO | — | 12 questões, 2 por sala, 12 IDs únicos | — |
| T23 | Embaralhamento das alternativas | APROVADO | — | No banco a correta é sempre a posição 0; em 12.000 sorteios ficou A 2575, B 2444, C 2406, D 2575 | — |
| T24 | Selos e persistência do quiz | APROVADO | — | 5/5 → "domínio do conteúdo"; "★ domínio" continua após recarregar; melhor resultado e tentativas salvos | — |
| T25 | Recompensas valem uma vez | APROVADO | — | Nova tentativa creditou só as 3 questões inéditas (+$300); `quiz:sala-1` creditado uma vez | — |
| T26 | Cantina: produtos, alergênicos, aviso de preço | APROVADO | — | 6 cardápios (4 ou 5 itens), 11 produtos com ingredientes, alergênicos e fontes; "PREÇO ILUSTRATIVO" em cada item | — |
| T27 | Compra, cliques repetidos, recibo, inventário | APROVADO | — | 3 cliques em "Confirmar compra" → 1 compra; 3$600 → 3$500; recibo e inventário corretos | — |
| T28 | Compra sem saldo | APROVADO | — | Saldo NCr$ 0,00 → botões "Saldo insuficiente" desativados, com "Faltam NCr$ …"; nunca negativo | — |
| T29 | Item na mão do avatar | APROVADO | — | "Segurar" → `held: "cup"`, visível na cena e mantido entre salas | — |
| T30 | Persistência ao recarregar | APROVADO | — | Progresso (36), carteira, selos e avatar mantidos | — |
| T31 | Narração gravada: controles e volume | APROVADO | — | `lula.mp3`: tocar, pausar (t = 3,0), continuar (4,5), reiniciar (0,7), volume 0,3 | — |
| T32 | Síntese de voz: controles | APROVADO | — | Deodoro, voz pt-BR: tocar, pausar, continuar e parar | — |
| T33 | Um áudio por vez; corte ao abrir quiz | APROVADO | — | Trocar de ficha pausa o anterior; fechar a ficha ou abrir o quiz pausa | — |
| T34 | Navegador sem síntese de voz | APROVADO | — | "Síntese de voz indisponível neste navegador. Leia o roteiro abaixo." e roteiro visível | — |
| T35 | Integridade dos 19 áudios | APROVADO | — | 19 arquivos, sha256 confere, sem cópias, todos ligados a fichas; 17 fichas usam síntese (novo `assets.test.js`) | — |
| T36 | Avatar: personalizar e ver na sala | APROVADO | — | Pele escura, tranças ruivas, vestido mostarda, botas e óculos: igual na sala e após recarregar | — |
| T37 | Animações de caminhada e repouso | NÃO TESTADO | — | Sem inspeção visual quadro a quadro | Teste manual |
| T38 | Modo convidado | APROVADO | — | Sem backend: "Modo convidado" e dados neste navegador | — |
| T39 | Cadastro e login pela tela (backend local) | APROVADO | — | `?backend=http://localhost:8787`: conta criada e conectada | — |
| T40 | Dados separados entre contas | APROVADO | — | Chave `gp.visitor.progress.v1:<id>` com 0 visitas, convidado com 36 | — |
| T41 | Rotas administrativas | APROVADO | — | Sem token, visitante e DELETE de visitante → 403 | — |
| T42 | Carteira validada no servidor | APROVADO | — | Preço enviado ignorado; `requestId` repetido → duplicate; 40 compras paralelas → 21 aceitas, saldo final 0 | — |
| T43 | Sessão expirada | APROVADO | — | `/me`, `/wallet` e `/progress` → 401 (novo teste de integração) | — |
| T44 | Validação de e-mail no cadastro | REPROVADO → corrigido | Baixa | Ver B02 | Corrigido em seguida (teste de regressão incluído) |
| T45 | Servidor comprova a ação da recompensa | PARCIALMENTE FUNCIONAL | Baixa | Ver B03 (limitação já documentada no README) | Ver B03 |
| T46 | Recuperação de senha | DEPENDE DE INFRAESTRUTURA | — | Resposta uniforme e honesta; sem envio de e-mail configurado | — |
| T47 | Tela de 320 px | APROVADO | — | Sem rolagem lateral; quiz, cantina, avatar e conta com 296 a 304 px | — |
| T48 | Alvos de toque ≥ 44 × 44 px | PARCIALMENTE FUNCIONAL → corrigido a partir de 361 px | Baixa | Ver B04 | Corrigido em seguida |
| T49 | Só teclado | APROVADO | — | Link de pular; foco visível (contorno de 2,4 px); Enter abre, Esc fecha e o foco volta ao botão | — |
| T50 | Sem WebGL | APROVADO | — | "O acervo continua acessível", prévia `studies/*.webp`, fichas, quiz e cantina funcionam | — |
| T51 | Movimento reduzido | NÃO TESTADO | — | O código consulta `prefers-reduced-motion` (CSS e `museum.js`), mas não foi emulado | Teste com a preferência ativa |
| T52 | Legibilidade da dica de rota | REPROVADO → corrigido | Baixa | Ver B05 | Corrigido em seguida |
| T53 | Erros no console | APROVADO | — | Nenhum erro no percurso completo, no modo sem WebGL nem com o backend | — |
| T54 | Vazamento ao trocar de sala | APROVADO | — | 30 trocas de sala: geometrias 122, texturas 17 e objetos 392 voltam iguais na sala 1 | — |
| T55 | FPS e desempenho real | NÃO TESTADO | — | Exige aparelhos físicos | Medir em celular simples |
| T56 | WebXR e headset | NÃO TESTADO | — | Exige headset | Teste com headset |
| T57 | Nome com HTML (XSS) | APROVADO | — | O servidor guarda `<img onerror>`, mas o site exibe com `textContent`, sem executar | Opcional: validar no servidor |
| T58 | CORS | APROVADO | — | Origem estranha sem `Access-Control-Allow-Origin`; localhost aceito só sem configuração | — |
| T59 | Android e iOS físicos | NÃO TESTADO | — | Só emulação de 320 px | Teste em aparelhos |
| T60 | Coerência histórica das 60 questões | NÃO TESTADO | — | O teste automático confere o apoio na ficha, não a fonte acadêmica | Revisão por docente ou especialista |

**Resumo:** 48 itens efetivamente testados, dos quais 43 aprovados (**89,6 %**), 3 reprovados e 2 parcialmente funcionais. Além disso, 11 não testados e 1 que depende de infraestrutura.

## Bugs

### B01 — O site da Vercel não recebe atualizações desde 29/11/2026 (crítico)
1. **Funcionalidade:** publicação; é o link principal do README.
2. **Passos:** abrir `https://galeriapresidencial3d.vercel.app/quiz-bank.js` ou procurar o botão "Cantina desta sala".
3. **Esperado:** a versão do `main` (`885c37f`), com quiz de 60 questões, cantinas e carteira.
4. **Encontrado:** `quiz-bank.js`, `canteen-ui.js`, `wallet.js`, `history-data.js` e `quiz-ui.js` respondem 404. A página não tem cantina. `01-espada.webp` responde 404 e os cabeçalhos novos do `vercel.json` não aparecem. A API do GitHub registra o último deploy da Vercel em 29/11 (`e8dbfb3`, ambiente Preview); os commits de 02/12 (`7d8d4de`) e de 11/12 (`885c37f`) foram só para o GitHub Pages.
5. **Causa provável:** a integração da Vercel com o GitHub parou de criar deploys de produção (projeto desconectado, branch de produção diferente de `main` ou deploys pausados). Não é possível confirmar sem acesso ao painel da Vercel.
6. **Arquivos:** configuração no painel da Vercel; `vercel.json` está válido.
7. **Correção:** no painel da Vercel, conferir *Settings → Git* (repositório conectado e *Production Branch* = `main`) e fazer *Redeploy* do `main`. Outra opção é apontar o README para o GitHub Pages (`https://jasmineggril.github.io/Galeria-Presidencial---3D/`), que está atualizado.
8. **Regressão:** depois de cada deploy, conferir que `/quiz-bank.js` e `/canteen-ui.js` respondem 200 (dá para automatizar no workflow).

### B02 — Cadastro aceita e-mail sem formato válido (baixa)
1. Backend opcional, `/auth/signup`.
2. `POST /auth/signup` com `email: "abc"`.
3. Esperado: 400.
4. Encontrado: 200, conta criada.
5. O servidor só verifica se o campo está vazio. O formulário do site usa `type="email"`, mas a API aceita qualquer texto.
6. `server/server.js`, rota `/auth/signup`.
7. Validar com uma expressão simples (`/^[^\s@]+@[^\s@]+\.[^\s@]+$/`) e limitar o tamanho do nome e do e-mail.
8. Teste de integração: e-mail inválido → 400.

### B03 — Recompensas podem ser pedidas sem a ação correspondente (baixa, já documentada)
1. Carteira com backend.
2. `POST /wallet/reward {rewardId: "bust:deodoro"}` sem ter aberto a ficha.
3. Esperado (ideal): crédito só depois de a ação ser registrada.
4. Encontrado: crédito concedido, uma única vez. O README já declara a limitação.
5. O servidor não guarda o histórico de ações.
6. `server/server.js`, `dist/wallet.js`.
7. Para `bust:*`, exigir que o ID esteja em `progress.visited` da conta. Para `q:*` e `quiz:*`, registrar a partida no servidor.
8. Teste: recompensa de busto não visitado → recusada.

### B04 — Botões da cena abaixo de 44 px em telas estreitas (baixa)
1. Controles da visita (ajuda, início e tela cheia).
2. Tela de 320 px → entrar no museu.
3. Esperado (README): pelo menos 44 × 44 px.
4. Encontrado: `help-button` 30 × 44, `reset-view` 30 × 44, `fullscreen-button` 31 × 44. Passa no mínimo da WCAG 2.2 AA (24 × 24), mas não no que o README promete.
5. Largura reduzida pelo layout compacto.
6. `dist/museum.css`.
7. `min-width: 44px` nesses botões.
8. Teste visual em 320 px.

### B05 — Dica de rota com fonte de 9 px (baixa)
1. Legenda da sala ("Siga até o fundo: escada ↓ ou elevador para a Sala 02").
2. Entrar no museu em qualquer tamanho de tela.
3. Esperado: texto legível.
4. Encontrado: `.route-hint` com 9 px e espaçamento de 2 px. O contraste é de cerca de 6:1 (suficiente), mas o tamanho atrapalha a leitura.
5. Estilo da legenda.
6. `dist/museum.css`, `.route-hint`.
7. Pelo menos 12 px e espaçamento menor.
8. Conferência visual.

## Correções feitas depois da auditoria (11/12/2026)
- **B02 — corrigido.** `/auth/signup` recusa e-mail fora do formato `algo@dominio.tld`, nome com mais de 80 caracteres e senha com mais de 200. A validação acontece antes do limite de tentativas, para quem digitou errado não perder a cota. Teste de integração: "cadastro recusa e-mail inválido e campos longos demais".
- **B03 — não corrigido, por decisão técnica.** O site pede a recompensa antes de o progresso chegar ao servidor. Exigir a visita registrada atrasaria visitantes legítimos e não impediria fraude, porque qualquer cliente pode enviar "visitei" e "quero a recompensa" em sequência. Comprovar a ação exigiria que o servidor entregasse o conteúdo da ficha, o que muda a arquitetura de site estático. A limitação continua documentada no README. Como o saldo é só educativo, o risco é baixo.
- **B04 — corrigido a partir de 361 px.** `#help-button`, `#reset-view` e `#fullscreen-button` ficam com 44 × 44 em telas sensíveis ao toque ou estreitas, desde que tenham pelo menos 361 px. Conferido em 375 px: os quatro controles numa linha, sem sobreposição. Em 320 px os três botões continuam com 30 × 44, porque não cabem ao lado dos modos de câmera; aplicar 44 px ali empurrava o botão de tela cheia para cima do nome da sala (regressão vista e desfeita). Ainda fica acima do mínimo de 24 × 24 da WCAG 2.2 AA. O README foi ajustado.
- **B05 — corrigido.** Causa: `museum.css` importa `style.css` (versão antiga), onde `.view-caption span{font-size:9px;letter-spacing:2px}` vencia `.route-hint`. A nova regra `.view-caption .route-hint{font-size:12px}` deixa a dica com 12 px; o rótulo "SALA 01" continua com 9 px, como planejado.

## Novos testes desta auditoria
- `tests/assets.test.js`: integridade dos 19 áudios (existência, assinatura MP3, sha256, sem cópias, ligação com as fichas); retrato e prévia de cada ficha; cabeçalhos do `vercel.json`.
- `tests/backend.integration.test.js`: sessão expirada recusada em `/me`, `/wallet` e `/progress`; sessão válida aceita pelo hash.

## Cobertura insuficiente
- Câmeras (1ª, 3ª e elevada) e clique para andar: só testes de unidade.
- Bancos, giro do busto e animações do avatar: sem teste de interface.
- Controle de videogame, WebXR, aparelhos físicos e desempenho real: não testados.
- Fluxo de interface do quiz e da cantina: não há teste automatizado de ponta a ponta (este relatório testou manualmente). Uma suíte Playwright cobriria o percurso feito aqui.

## Experiência do usuário
- O visitante precisa chegar bem perto do balcão da cantina (alcance de 1,2 m) para o E funcionar. Funciona, mas com menos folga que os bustos (2,3 m).
- A dica de rota tem fonte de 9 px (B05).
- Em 320 px, o letreiro da sala ocupa boa parte da cena.

## Pontos históricos e educacionais para revisão
- As 60 questões e os textos de transição precisam de revisão acadêmica: os testes só garantem coerência com as fichas.
- As fontes das cantinas estão marcadas como "leitura completa pendente"; os preços são ilustrativos e sinalizados corretamente.
- O cruzeiro novo tem uma divergência de equivalência (Banco Central × Senado) que já é exibida na cantina.
- O recorte histórico está em 02/11/2026; mudanças depois disso exigem revisão.

## Prioridades de correção
1. **B01** — reativar a Vercel ou trocar o link: hoje o público vê uma versão sem quiz de 60 questões, cantina nem carteira.
2. B02 e B03 — validação no backend (só importam se o backend for usado em produção).
3. B04 e B05 — ajustes de CSS.
4. Testes em aparelhos físicos e revisão acadêmica do conteúdo.

## Plano de testes de regressão
- A cada envio: `npm run check` e `python -m unittest tests/eleven_alignment_test.py`.
- Depois de cada deploy: conferir que `/quiz-bank.js`, `/canteen-ui.js` e `/bustos-referencias/assets/01-espada.webp` respondem 200 na URL pública.
- Antes de apresentar: o percurso desta auditoria (36 fichas a pé, escada e elevador, quiz com 5/5 e 3/5, compra até zerar o saldo, recarregar e conferir a persistência) e o modo sem WebGL.
- Antes de uma versão pública: celular Android, iPhone, tablet e um computador sem GPU dedicada.

## Parecer técnico
**Apresentação acadêmica:** a versão do `main` está pronta. O percurso completo funciona sem erros, com quiz, cantina, narração, avatar e persistência funcionando. Os recursos de acessibilidade testados também funcionam. Para a apresentação, use o GitHub Pages ou corrija a Vercel antes (B01). Do contrário, a banca verá uma versão sem as funcionalidades descritas no README.

**Uso público:** é viável como site estático, depois de resolver o B01 e testar em aparelhos físicos. O backend continua sendo um protótipo local, com persistência em JSON; não deve ir para produção sem banco persistente, envio de e-mail e as validações de B02 e B03.
