# Evolução 0.18 — análise do "prompt master" e lacunas implementadas (16/12/2026)

Este documento registra como o pedido "Evolução da Galeria Presidencial 3D", com 18 itens, foi confrontado com o que o projeto já tinha. Registra também o que foi implementado nesta versão, como foi verificado e o que continua pendente.

## 1. Método

1. Leitura integral do README (versão 0.17.0) e dos documentos em `docs/`.
2. Levantamento no código (`dist/`) e nos testes (`tests/`) de cada recurso pedido.
3. Classificação de cada item em uma das categorias abaixo.
   - **Já existia**: implementado e testado antes desta versão, sem lacuna encontrada.
   - **Ampliado em 0.18**: existia, mas faltava uma parte, implementada agora.
   - **Demonstrativo** ou **depende de infraestrutura**: funciona apenas como protótipo, ou só com backend ou serviço externo.
   - **Não feito**: com o motivo.
4. Implementação só das lacunas reais, com teste automatizado e verificação no navegador (Chromium automatizado, renderização por software, sem GPU).

## 2. Matriz dos 18 itens

| Item do pedido | Situação | Onde está |
| --- | --- | --- |
| 1.1 Gerenciamento central de janelas | Já existia | `dist/ui-layers.js` (um modal por vez, um painel por área, ordem do Esc, bloqueio da cena). Testes em `tests/ui-layers.test.js` |
| 1.1 Avisos de desempenho por cima de janelas | **Corrigido** (PR #10, incluído nesta branch) | a oferta automática de modo leve espera a janela fechar |
| 1.2 Botão de fechar no topo | Já existia nas janelas; **ampliado** (PR #9) nos painéis Menu e Salas | cabeçalho fixo, × de 44 × 44 px, Esc, retorno do foco |
| 1.3 Novo HUD (completo e simplificado) | **Ampliado** (PR #9, #10 e 0.18) | rótulos visíveis; Menu do museu; em telas de toque abaixo de 360 px os modos de câmera passam ao botão de câmera junto ao joystick, para a barra caber numa linha |
| 2 Seis personagens translúcidos | Já existia | `dist/guides.js`, `dist/guide-model.js`, `docs/guias-historicos.md`. As 7 perguntas pedidas existem, e cada trecho é rotulado como fato documentado, simplificação, dramatização ou ambientação |
| 3 Missões | Já existia | `dist/missions.js`, uma por sala, retomáveis e sem exigir a cantina |
| 4 Portais e transições | **Ampliado em 0.18** | antes o cartão de transição tinha uma cor só; agora cada época tem cor, faixa e ambientação próprias, e sem sala de origem o cartão mostra o contexto da sala |
| 5 Passaporte | Já existia | carimbos, presidentes, personagens, missões, quizzes, medalhas e nível (`dist/explorer-ui.js`) |
| 6 Diário | Já existia | seções e atalhos para fichas, também sem caminhar na sala 3D |
| 7 Objetos interativos | **Ampliado em 0.18** | 13 vitrines: entrou uma carta (Sala 02). Rádio, jornal e fotografia: ver seção 5 |
| 8 Visitas guiadas | Já existia | rápida, intermediária e aprofundada, com pausar, pular, voltar, retomar e encerrar |
| 9 Ranking | Já existia; **depende de infraestrutura** | sem backend, pontuação local identificada como demonstrativa; com backend, rankings geral, semanal, mensal e por sala |
| 10 Cadastro, login e perfil | Já existia; **depende de infraestrutura** | apelido, força e confirmação da senha, consentimento do ranking, exportação e exclusão. A recuperação por e-mail só aparece se o servidor declarar envio de e-mail |
| 11 QR Code | Já existia | SVG e PNG gerados por codificador próprio, copiar, salvar e compartilhar |
| 12 Responsividade e acessibilidade | **Verificado e corrigido em 0.18** | ver seção 4 |
| 13 Desempenho | Já existia | modos Automático, Completo, Leve e 2D, medidor de FPS, carregamento por sala. Nenhuma melhoria de desempenho é afirmada nesta versão |
| 14 Testes | Executados | ver seção 4 |
| 15 Documentação e autoavaliação | Este documento e o README | — |

## 3. O que mudou em 0.18

### Cartão de transição com identidade de cada época
- `#transition-veil` recebe `data-era` (1 a 6). A CSS define, por época, o gradiente de fundo e a cor das faixas superior e inferior.
- A nova linha `#veil-motif` mostra a ambientação arquitetônica que o museu escolheu para a sala (pilastras, arcos e friso, art déco, faixa de azulejos, concreto aparente, painéis de vidro), dado que já estava em `PERIODS` (`dist/history-data.js`). Ela é rotulada como "Ambientação do museu", e não como fato histórico.
- Quando não há sala de origem, o texto da transição passa a ser a descrição da sala, em vez de ficar vazio.
- O "Pular transição", o Enter e o Esc continuam encerrando a transição. Com movimento reduzido, ela é instantânea, como antes.
- O contraste do texto claro sobre o fundo escuro foi conferido com axe-core nas seis épocas: nenhuma violação.

### Nova vitrine: "Cartas falsas na campanha de Artur Bernardes" (Sala 02)
- Tipo novo `carta`, com modelo 3D próprio (envelope fechado com lacre, sem texto) em `dist/object-model.js`.
- Os fatos repetem trechos literais da ficha de Artur Bernardes (`bernardes` em `dist/catalog.js`), conferidos pelo teste "toda evidência é trecho literal de uma ficha":
  - a eleição ocorreu em meio a conflitos com setores militares e a uma campanha marcada por acusações e cartas falsas;
  - houve levantes tenentistas, como a revolta de 1924, e grande parte do governo transcorreu sob estado de sítio.
- Uma simplificação pedagógica explica por que conferir a autoria de um documento importa. Um trecho "museu" informa que o envelope é vazio: as cartas não são reproduzidas, para não repetir um texto falso nem inventar palavras.
- A vitrine é a terceira posição de vitrine (`slot 2`, parede esquerda, x = −7,2, z = 1,0), usada só na Sala 02. Ela fica a 2,2 m do centro do balcão da cantina e a 2,4 m do pedestal mais próximo. O teste de rotas confirma que é alcançável a partir da entrada e que, de frente para ela, o alvo de interação é a própria vitrine.
- A peça gera a reprodução digital no inventário (categoria documentos) e conta para a medalha "Olhar atento", cujo texto agora usa o número real de objetos. A pontuação máxima do ranking passou a incluir os 13 objetos.

### Correções encontradas na varredura de telas
- **320 px (toque)**: o botão Menu quebrava para uma segunda linha e cobria a legenda da sala. Agora os modos de câmera saem da barra nessa faixa e continuam no botão de câmera junto ao joystick e na tecla C.
- **Inventário (todas as larguras)**: o texto oculto da contagem nas abas, posicionado em absoluto, alargava a janela e criava rolagem lateral (1583 px de conteúdo numa janela de 375 px). A aba agora é a referência de posição: 375 de 375 px.
- **Marcadores de sala visitada** na legenda: contraste de 4,19:1 sobre o fundo translúcido, corrigido para mais de 4,5:1.

## 4. Verificação (16/12/2026)

| Verificação | Resultado |
| --- | --- |
| `npm test` | 238 testes aprovados, 0 falhas (inclui os 18 de integração do backend) |
| `npm run check` (sintaxe + suíte) | 238 aprovados, 0 falhas |
| `node --test tests/backend.integration.test.js` | 18 aprovados, 0 falhas |
| `python3 -m unittest tests/eleven_alignment_test.py tests/qr_decode_test.py` | 5 testes aprovados (os 3 de leitura do QR Code com OpenCV instalado no ambiente de teste) |
| Varredura em 320, 375, 390, 430, 768, 1024, 1366 e 1920 px | sem rolagem lateral, sem sobreposição entre HUD, legenda, joystick, botões de toque e avisos; Inventário, Ajustes, Passaporte, Cantina, Guia, Objetos e Quiz dentro da tela, com uma janela por vez, × de 44 px ou mais visível mesmo após rolar e fundo bloqueado; nenhum erro de JavaScript |
| axe-core 4 (entrada, museu, Menu, Salas, janela da carta, cartão de transição das 6 épocas, `historia.html`) | nenhuma violação depois das correções |

Limites da verificação: emulação de telas e toque no Chromium, sem GPU, sem aparelho físico, sem leitor de tela real e sem headset. O axe-core detecta parte dos problemas de acessibilidade, não todos, e o resultado não é uma certificação WCAG.

Desempenho: não houve otimização nem comparação nesta versão, então nenhuma melhoria é afirmada. Como referência (site publicado, Chromium emulado), a primeira pintura levou cerca de 0,7 s no computador e 0,2 s no celular emulado, e a entrada do museu transferiu cerca de 3 MB.

## 5. Não feito, e por quê

- **Objeto "rádio" (Sala 03)**: a ideia era apoiar a peça no texto da Constituição de 1937 sobre a censura prévia, que incluía a radiodifusão. O site do Planalto não está acessível na rede deste ambiente, e o texto literal não pôde ser conferido. Pela regra do projeto (não inventar fatos nem fontes), o objeto não foi criado. Para criá-lo, basta ler o art. 122 da Constituição de 1937 na fonte `c1937` já cadastrada e registrar o trecho.
- **Jornal, fotografia e miniaturas**: dependem de fonte primária ou de imagem com licença conferida. Ficam como próxima etapa.
- **Narrações da ElevenLabs**: continuam bloqueadas, porque a chave não tem permissão de Text to Speech, leitura de vozes e leitura de usuário, e falta o ID da voz. Nenhum áudio é anunciado como disponível.
- **Ranking público, recuperação de senha e sincronização entre aparelhos**: dependem de backend persistente e de um provedor de e-mail, que a publicação estática não tem.

## 6. Autoavaliação crítica

**Pontos fortes**
- A maior parte do pedido já estava implementada e testada. Esta versão não recriou o que existia: atacou lacunas medidas.
- Cada fato novo é um trecho literal do acervo, conferido por teste. As recriações e a ambientação são rotuladas como tal.
- As correções de interface vieram de medições automáticas reproduzíveis, nas 8 larguras pedidas, e não de impressão visual.

**Fragilidades e débitos técnicos**
- `dist/museum.js` concentra muita integração em linhas longas, o que dificulta revisão e aumenta o risco de regressões. Vários testes verificam o código por expressões regulares sobre o fonte, um tipo de teste frágil.
- A terceira vitrine existe só na Sala 02. As salas ficam assimétricas até que novas peças com fonte verificada sejam criadas.
- As verificações visuais usam renderização por software. Faltam testes em celulares, tablets e headsets reais, e com leitores de tela (NVDA, VoiceOver, TalkBack).
- A pontuação local pode ser alterada pelo próprio visitante no navegador. Por isso é tratada como demonstrativa.

**Limites históricos e documentais**
- Os guias são perfis sociais da época, não pessoas históricas, e suas falas são dramatizações rotuladas.
- As fichas do acervo, que sustentam os fatos dos objetos, ainda precisam de revisão acadêmica final.
- Os preços das cantinas são ilustrativos, e as fontes dos alimentos estão com leitura completa pendente.

**Prioridades**
1. Ler as fontes oficiais que faltam (Constituição de 1937 e outras) e criar as vitrines pendentes, com evidência literal.
2. Testar em aparelhos físicos e com leitores de tela.
3. Dividir `museum.js` em módulos menores, com testes de comportamento no lugar de testes por expressão regular.
4. Liberar as permissões da ElevenLabs para concluir as narrações.
