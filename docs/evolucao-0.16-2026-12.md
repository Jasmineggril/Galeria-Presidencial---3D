# Evolução 0.16.0: objetos, missões, visitas guiadas, HUD e configurações

Data: 12/12/2026. Base: versão 0.15.0 (commit `7923750`, guias históricos e ranking).

Este documento registra o que foi implementado, como foi verificado e o que **não** foi feito ou medido. Os números vêm das execuções descritas aqui. Nenhum resultado foi estimado.

## 1. O que já existia e foi mantido

Nada foi removido. Continuam funcionando:
- acervo das 36 fichas e narrações;
- sala 3D, quizzes, cantinas e carteira;
- avatar, contas opcionais, ranking (local demonstrativo sem servidor; real com servidor);
- QR Code (SVG e PNG, copiar, salvar, compartilhar);
- guias translúcidos (0.15.0) e gerenciador de camadas `ui-layers.js`.

A versão sem backend continua completa. Tudo o que é novo funciona como convidado e fica salvo só no navegador.

## 2. Funcionalidades novas

### 2.1 Objetos históricos interativos (`objects.js`, `object-model.js`, `object-ui.js`)
- 12 objetos, dois por sala, em vitrines:
  - Decreto nº 1 (1889) e Constituição de 1891;
  - mapa do café e das ferrovias, e cartilha das Escolas de Aprendizes Artífices;
  - cédula de 1932 e CLT (1943);
  - planta de Brasília e lei da Petrobras;
  - máquina de escrever de redação e Lei da Anistia;
  - Constituição de 1988 e cédula do Real.
- **Todo objeto é uma recriação ilustrativa.** O aviso aparece em três lugares:
  - na janela do objeto ("Não é o documento, a peça ou a fotografia original");
  - no rótulo 3D da vitrine ("DOCUMENTO · RECRIAÇÃO");
  - nas paradas da visita guiada.

  O texto miúdo dos documentos é só desenho. O museu não inventa palavras de documentos reais.
- Cada trecho tem um rótulo: fato documentado, simplificação pedagógica ou ambientação do museu.
- A base de cada fato é verificada por teste:
  - ou é um trecho literal de uma ficha do acervo;
  - ou é uma fonte oficial cadastrada em `sources.js`. Os objetos usam Planalto (legislação), Comissão Nacional da Verdade e Banco Central.
- A janela mostra identificação, data, contexto, uma pergunta para pensar, as fontes com link e as fichas relacionadas.
- Acesso sem caminhar: botão "Objetos desta sala" e diário de descobertas. Na sala 3D: chegar perto e usar Espaço, Enter ou E, como nos bustos. Também funciona por toque e clique.
- Examinar um objeto vale 10 pontos, uma única vez, com a mesma validação no servidor.

### 2.2 Missões de investigação (`missions.js`)
- Uma missão por sala. Ela é proposta pelo guia, na opção nova **"Você tem alguma missão para mim?"**.
- As etapas são conversar com o guia, examinar objetos, conhecer presidentes e, em algumas missões, fazer o quiz.
- Nenhuma etapa exige a cantina ou compras.
- O progresso é derivado do que o visitante já fez. Por isso a missão pode ser retomada a qualquer momento e não conta nada em dobro.
- Ao concluir, o visitante recebe um retorno educativo com o resumo histórico e 80 pontos, uma única vez.
- As seis "missões" anteriores do ranking passaram a se chamar **desafios de domínio**, e as regras delas não mudaram.

### 2.3 Passaporte e diário (`explorer-ui.js`)
- O passaporte ganhou:
  - carimbos por sala, com a data da visita;
  - personagens encontrados;
  - objetos examinados;
  - investigações com barra de progresso e etapas.
- Aba nova **Diário**, que funciona sem a sala 3D, com:
  - presidentes conhecidos, com atalho para a ficha;
  - documentos e objetos examinados, com atalho para rever;
  - personagens encontrados, com atalho para conversar de novo;
  - missões realizadas;
  - recomendações: quiz abaixo de 80%, objetos e guias pendentes nas salas já visitadas.

### 2.4 Visitas guiadas (`tours.js`, `tour-ui.js`)
- Três roteiros, todos percorrendo as 6 salas em ordem:

  | Visita | Paradas | Estimativa |
  |---|---|---|
  | Rápida | 12 | 4,8 min |
  | Intermediária | 30 | 14,5 min |
  | Aprofundada | 42 | 30,4 min |

- **As durações são estimativas, não medições com pessoas.** A conta é o tempo de leitura (3 palavras por segundo) mais uma folga por parada: 10 s na abertura da sala, 20 s por presidente, guia ou objeto, e 120 s pelo quiz.
- As paradas só reaproveitam textos que o museu já apresenta com fonte: descrição da sala, resumo da ficha, perfil do guia e texto do objeto.
- Controles: iniciar, pausar e retomar, pular, voltar e encerrar.
- O progresso fica salvo, e "Retomar visita" volta à mesma parada.
- O painel não é modal: a sala continua visível. Uma janela aberta, uma transição ou a aba escondida pausam o relógio.
- Na sala 3D, a visita leva o visitante até o busto, a vitrine ou o guia. Sem a sala 3D, funciona como roteiro de leitura com atalhos.

### 2.5 HUD reorganizado
- Barra com ícones e nome acessível (aria-label e dica):
  - Salas: menu com as 6 salas, que usa a transição;
  - Passaporte, Visitas guiadas, Diário, Inventário (abre a cantina no inventário) e Ranking;
  - Áudio: silenciar ou ativar as narrações;
  - Configurações e Ajuda.
- **Modo completo ou simplificado.** No simplificado (e sempre abaixo de 700 px), ficam na barra só Salas, Passaporte e Ajuda; o resto vai para o menu "⋯" com rótulos.
- O menu "⋯" passou a recolher abaixo de 1500 px (antes 1100 px). Assim a barra fica numa só linha de 1024 a 1920 px.
- O menu de salas e o "⋯" têm altura limitada ao espaço da galeria, com rolagem.
- Esc fecha a superfície do topo, e o foco volta ao botão que a abriu. Isso usa o mesmo gerenciador `ui-layers.js`: um menu por vez, e um modal fecha os menus.

### 2.6 Configurações e acessibilidade (`prefs.js`)
- A janela "Configurações" abre pelo HUD (⚙️) ou pelo rodapé ("Acessibilidade e configurações"). Opções:
  - HUD completo ou simplificado;
  - tamanho do texto (normal, grande, muito grande);
  - contraste reforçado;
  - movimento: seguir o sistema, reduzir ou animações completas;
  - transição entre salas completa ou curta;
  - silenciar narrações, volume e legendas;
  - mostrar FPS.
- Fica salvo só neste navegador (`gp.prefs.v1`). Valores inválidos voltam ao padrão.
- A escolha de movimento vence a preferência do sistema e chega à cena 3D por `setReducedMotion`.

### 2.7 Transição entre épocas
- O cartão mostra a sala, o número romano, o período, os anos e o texto de transição que já existia.
- Duração: cerca de 3 s na opção completa (0,42 s de fade e 2,6 s de leitura) e menos de 1 s na curta. Com movimento reduzido, não há animação e o cartão fica 1,4 s.
- O botão **"Pular transição"** recebe o foco. Enter e Esc também pulam.

### 2.8 Desempenho (`fps.js`)
- Medidor de FPS opcional: média e pior quadro da janela de 2 s. Ele só mede e não altera a renderização. Fica visível na sala quando ativado.
- Os recursos de cada sala já eram liberados ao trocar de sala, e a 0.16 manteve isso. A medição está na seção 4.

## 3. Testes executados (12/12/2026, nesta máquina)

| Comando | Resultado |
|---|---|
| `npm test` (`node --test`) | 191 testes, 191 passaram, 0 falharam |
| `npm run check` (`node --check` em todos os módulos + `node --test`) | 191 testes, 191 passaram |
| `node --test tests/backend.integration.test.js` | 18 testes, 18 passaram |
| `python -m unittest tests/eleven_alignment_test.py tests/qr_decode_test.py` | 5 testes, OK |

Os 18 testes de integração do backend estão dentro dos 191. Eram 176 na 0.15.0.

Arquivo novo: `tests/objects-missions-tours.test.js`, com 15 testes. Ele cobre:
- objetos: evidência literal, fonte oficial, sem citações entre aspas, vitrines fora das rotas e alcançáveis, janela acessível;
- missões: etapas válidas, sem cantina, progresso, conclusão única;
- ranking: objeto, guia e ids inválidos;
- a opção de missão do guia;
- visitas: duração dentro de ±20% do alvo, avançar, pausar, pular, concluir, retomar e estado salvo inválido;
- HUD e configurações;
- medidor de FPS.

Testes alterados:
- `ui-layout.test.js`: contagem de janelas de 8 para 10;
- `guides.test.js`: sete opções de conversa;
- `ranking.test.js`: tabela de pontos e pontuação máxima.

## 4. Verificação no navegador e medições

Ambiente: navegador embutido do app Claude (Chromium), servidor estático local `python -m http.server`, tela **emulada**, devicePixelRatio 1,25. Não houve teste em aparelho físico.

### 4.1 Larguras (320, 375, 390, 430, 768, 1024, 1366 e 1920 px)
Em cada largura, um script entrou na sala e verificou:
- se havia rolagem horizontal;
- se a barra ficava dentro da galeria;
- se algum botão da barra, das ações da sala ou da visita tinha menos de 44 px;
- se os menus Salas e "⋯" cabiam na tela e na galeria, com foco no primeiro item;
- se o painel da visita ficava dentro da galeria sem cobrir a barra;
- se as janelas de objeto e de configurações cabiam, com o × de 44 px no canto superior direito.

Problemas encontrados e corrigidos durante a verificação:
1. Em telas estreitas, os botões do menu de salas tinham largura 0: uma regra antiga esconde `.tool-button.wide`.
2. Em 320 px, o menu "⋯" passava 88 px da borda inferior da galeria, que corta o que sai dela. A altura agora é calculada na abertura.
3. Em 1024 e 1366 px havia rolagem horizontal: a linha de ações da sala (com os botões novos) e o menu do topo não quebravam. Agora quebram.
4. Em 1920 px, os rótulos de texto faziam a barra ocupar três linhas (122 px). Agora a barra tem só ícones e fica numa linha.
5. O botão "Pular transição" só recebia o foco se já houvesse um elemento focado. Agora sempre recebe, fora do modo RV.

Resultado final:
- sem rolagem horizontal nas 8 larguras;
- todos os itens acima aprovados de 1024 a 1920 px e em 320 px;
- em 375, 390 e 430 px, as janelas ocupam a largura toda e a medida dá 375,2 px numa tela de 375. É arredondamento da emulação: a janela do guia, que já existia, dá o mesmo número. Não há rolagem.

Ressalva: os três botões de modo de câmera (1ª pessoa, 3ª pessoa, visão elevada) têm 36 px de altura em telas médias e grandes. Isso já era assim antes da 0.16. Atende ao mínimo de 24 px do critério 2.5.8 da WCAG 2.2 (AA), mas não à meta interna de 44 px.

### 4.2 Funcionamento (1366 px)
- O objeto abre pelo botão, com o foco no título e o aviso de recriação. Ao fechar, o foco volta. O objeto examinado foi gravado na pontuação local.
- O passo da missão gerou o aviso "2 de 5 etapas".
- Visita intermediária: 30 paradas. Pular levou à parada do guia e depois à do objeto; pausar, fechar e reabrir voltou à mesma parada.
- A transição da sala 1 para a 3 pelo menu Salas mostrou o cartão da época. O botão de pular encerrou tudo em cerca de 1 s desde o clique no menu, e a sala 3 carregou os objetos certos.
- Esc fecha o painel da visita e o menu de salas, e o foco volta ao botão.

### 4.3 Desempenho medido (1366 × 768, sala 1, câmera parada, 5 s por amostra)

| Qualidade | FPS médio | Quadro mediano | p95 | Pior quadro |
|---|---|---|---|---|
| Alta | 92,6 | 9,4 ms | 19,4 ms | 29,2 ms |
| Baixa | 105,7 | 7,0 ms | 20,7 ms | 62,2 ms |

- Cena da sala 1: 261 chamadas de desenho, cerca de 70 mil triângulos, 213 geometrias e 21 texturas.
- Seis idas e voltas entre as salas 1 e 6: geometrias estáveis (213 na sala 1, 203 na sala 6) e texturas estáveis (21). Não houve crescimento.
- **Limites destes números:**
  - foram medidos num computador de desenvolvimento, sem garantia de que a GPU seja a de um aparelho típico, e numa única amostra por qualidade;
  - o pior quadro da qualidade baixa (62 ms) parece um evento isolado e não foi investigado;
  - não medem celular nem headset;
  - não há medição comparável da 0.15.0, então não dá para afirmar o custo exato das vitrines. A sala 1 tem 2 vitrines a mais, cada uma com poucas malhas simples, sem textura nova.

## 5. Acessibilidade (alinhamento com a WCAG 2.2 AA, sem certificação)
- Todas as superfícies novas são alcançáveis por teclado:
  - janelas `<dialog>` com título ligado, × "Fechar janela" de 44 px e Esc;
  - menus com aria-expanded e aria-controls, e foco no primeiro item;
  - painel da visita com região rotulada e Esc.
- Objetos, guias, visitas e diário têm caminho sem a sala 3D.
- Movimento reduzido, tamanho de texto, contraste reforçado, legendas e silenciar estão nas configurações.
- O texto de cada parada e de cada objeto está na página. A sala 3D não é o único meio de acesso.
- Não houve auditoria com leitor de tela real (NVDA, VoiceOver) nem com pessoas com deficiência. O alinhamento é declarado, não certificado.

## 6. Limitações reais
- As durações das visitas são estimadas por contagem de palavras, não cronometradas com visitantes.
- As recriações dos objetos são formas simples (folha, livro, mapa, cédula, máquina, planta), sem imagens dos originais. Isso é proposital, para não sugerir autenticidade, mas limita a riqueza visual.
- O tamanho de texto usa `zoom` em blocos da página e das janelas: funciona em Chromium e no Safari recente; no Firefox, só a partir da versão 126.
- O contraste reforçado escurece cores e bordas e sublinha links, mas não refaz todas as cores do site. Não foi medido com ferramenta de contraste em todas as telas.
- O medidor de FPS mede a própria página e é afetado por abas em segundo plano.
- A visita não narra as paradas em voz alta. O texto aparece no painel, e a narração continua disponível nas fichas e no guia.
- Os pontos de objetos e missões entram no ranking com backend pelas mesmas regras do servidor. O caminho com conta não foi testado no navegador nesta etapa, só pelos testes de unidade e de integração.

## 7. Autoavaliação crítica
- **Bem resolvido:**
  - os conteúdos novos não afirmam nada sem base verificada por teste;
  - os objetos se declaram recriações em todo lugar;
  - as missões reaproveitam o progresso existente em vez de criar outro;
  - tudo funciona sem backend e sem a sala 3D.
- **Ficou aquém do pedido:**
  - não há medição em aparelhos reais;
  - não há teste com leitor de tela;
  - a visita guiada não tem áudio próprio;
  - a qualidade gráfica não foi reduzida automaticamente pelo FPS medido. Ela continua manual, por escolha: mudar a qualidade sem avisar o visitante seria pior do que oferecer o botão.
- **Riscos:**
  - o HUD ganhou 7 botões, e mesmo com o modo simplificado a barra ficou mais cheia;
  - o limite de recolhimento do "⋯" passou para 1500 px, o que muda o hábito de quem já usava telas de 1100 a 1500 px.
