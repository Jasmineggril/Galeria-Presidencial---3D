# Galeria Presidencial — Museu da República

Museu virtual educativo em 3D sobre a história republicana brasileira. O visitante percorre seis salas, de 1889 até hoje, observa bustos estilizados dos 36 presidentes, ouve narrações em forma de dramatização educativa, lê as fichas com fontes e faz quizzes em cada sala.

Publicação: https://galeriapresidencial3d.vercel.app (cada envio para `main` é publicado pelo Vercel a partir de `dist/`, sem etapa de build).
Versão do pacote: 0.13.0.

## Objetivo educativo e público

Apoiar o estudo da história política do Brasil republicano de forma exploratória, para estudantes do ensino médio e do início da graduação, professores e o público em geral. Os textos diferenciam período histórico, regime e forma de acesso ao cargo, e tratam igualmente presidentes civis, militares e interinos. Todo o conteúdo pode ser lido sem caminhar pela sala 3D.

## Contexto acadêmico

- Universidade do Distrito Federal (UnDF) — Engenharia de Software
- Projeto Aplicado V — Gestão e Produção · 2026.2
- Professora: Cíntia da Costa Souza
- Equipe: Jasmine de Sá Araujo, Francisco Daniel Bento dos Santos e Estevão Souza Araújo

## Tecnologias

Identificadas no código deste repositório:

- **HTML, CSS e JavaScript** (módulos ES), sem framework e sem etapa de build.
- **A-Frame 1.7.0**, com o Three.js embutido, distribuído localmente em `dist/vendor/aframe.min.js` (licença MIT em `dist/vendor/AFRAME-LICENSE.txt`). WebXR vem pelo próprio A-Frame.
- **Web Speech API** (síntese de voz do navegador) e **Web Audio API** (animação do piloto do Lula guiada pela amplitude do áudio).
- **Gamepad API** para controles de video game.
- **Node.js** (sem dependências externas) só para os testes (`node:test`) e o backend opcional (`server/server.js`, módulo `http` nativo).
- **Python 3** só para servir os arquivos localmente (`http.server`) e para scripts auxiliares em `scripts/`.
- **ElevenLabs**, usado fora do aplicativo para gerar 19 narrações em MP3. O site não chama a API.

## Funcionalidades

### Funcionando

- **Acervo**: 36 registros de presidentes individuais, incluindo interinos. Mandatos repetidos ficam na mesma ficha. Juntas, eleitos não empossados e o vice impedido de 1969 ficam na área "Transições e sucessões", fora da contagem. Corte histórico: 02/11/2026.
- **Seis salas** ligadas por escada real (seis degraus, com colisão) até um patamar, onde se abre a porta da sala seguinte. Também há elevador acessível, retorno à sala anterior, menu de acesso direto e botão ⌂ de volta à entrada. Só a sala atual fica montada na memória.
- **Estações**: em cada uma, busto 3D sobre pedestal, placa com nome e período e anel de destaque quando o visitante se aproxima. A ficha traz a fotografia histórica com crédito, a biografia, a fonte e o busto 3D giratório.
- **Interação**: um único alvo por vez (busto, porta, banco ou totem de quiz) é escolhido pela distância e pela direção em que o visitante olha, com desempate fixo. O alvo recebe um anel de destaque, e o aviso "SELECIONADO" mostra o nome e a ação, por exemplo "Espaço / Enter — Conhecer presidente", "Espaço / Enter — Abrir porta" ou "Espaço / Enter — Iniciar quiz". Teclado (**Espaço**, **Enter**, **E**), botão de toque, controle e clique chamam a mesma função de interação da cena. Objetos fora do alcance ou em outro nível (patamar × salão) não são selecionados.
- **Quiz**: 60 questões, 10 por sala. Cada sessão sorteia 5 questões da sala e a revisão geral sorteia 12 (2 de cada sala), sempre sem repetição e com as alternativas embaralhadas. Veja a seção [Quiz](#quiz).
- **Totem "Quiz desta sala"** em todas as salas, perto da entrada, à direita: abre o quiz sobre a cena sem sair da página.
- **Personagem do visitante** com personalização (nome, tom de pele, penteado e cor, roupa e cor, calçado, acessório), sem restrição por gênero e com animação de caminhada. A prévia e a sala usam a mesma montagem.
- **Três câmeras**: primeira pessoa, terceira pessoa (sem atravessar paredes nem teto) e visão elevada, em que um clique no chão leva o personagem até o ponto.
- **Bancos**: o personagem senta de frente para os bustos.
- **Narração**: 19 MP3 ElevenLabs e síntese do navegador para os outros 17 presidentes. Toca uma narração por vez, e ela para ao fechar a ficha, trocar de peça ou de sala, ou abrir o quiz.
- **Acesso sem 3D**: busca, filtro por sala, linha do tempo, fichas, roteiros, fontes e quizzes funcionam fora da sala. Sem WebGL, o site mostra uma alternativa em texto.
- **Progresso**: peças visitadas, aparência e resultados de quiz (último, melhor e número de tentativas) ficam salvos neste navegador (`localStorage`). Cada conta conectada usa um registro separado do convidado, para que resultados de pessoas diferentes no mesmo navegador não se misturem.
- **Selo por sala**: a lista de salas mostra "✓ quiz feito" depois de concluir o quiz da sala e "★ domínio" quando alguma tentativa chega a 80% de acertos. Concluir o quiz não é tratado como dominar o conteúdo. Não há ranking, cronômetro nem modo multijogador.

- **Cantinas históricas**: um balcão em cada sala, perto da entrada, à esquerda. Cada um tem bebidas e doces com fonte para a data de referência da sala, além de ingredientes, alergênicos conhecidos, contexto e preço na moeda vigente. Veja [Cantinas, moedas e passagens](#cantinas-moedas-e-passagens).
- **Carteira histórica**: saldo virtual por sala, na moeda da data da cantina. Recompensas valem uma vez por ação; cada compra pede confirmação e gera recibo; há inventário e o personagem pode segurar o item comprado.
- **Passagens com identidade de cada era**: placas com número, numeral romano, nome e período da sala de destino; setas de ida e volta; luz na cor da era; e o texto "Você está saindo de … e entrando em …" com a transição histórica. A escada, o elevador e o menu mostram a mesma informação.

### Demonstrativo ou provisório

- **Bustos v2** (`dist/bust-sculpt.js`): geometria procedural estilizada e **provisória**, baseada numa revisão visual grosseira das fotografias públicas. **Não têm fidelidade facial validada.** Deodoro e Floriano foram o piloto com revisão mais detalhada; os outros 34 aguardam revisão individual. Os GLB e as prévias anteriores continuam em `dist/assets/busts/` e `dist/assets/studies/`.
- **Conceitos 2D gerados por IA**: ficam numa "Área de desenvolvimento" recolhida na ficha, identificados como conceito 2D de apoio. Não são fotografias, modelos 3D nem texturas faciais, e não aparecem na sala.
- **Piloto do Lula** (`dist/lula-piloto.html`): personagem animado que pisca, mexe a cabeça e abre a boca conforme a amplitude do áudio. Não é reconstrução facial nem sincronização de fonemas.
- **Área administrativa** (`dist/admin.html`): demonstrativa, ligada ao backend local.
- **Preços das cantinas**: todos são ilustrativos. Cada produto mostra o aviso "Valor ilustrativo para a atividade educativa; não representa preço histórico comprovado." Nenhum preço histórico foi documentado nesta versão.
- **Cardápios**: montados com fontes secundárias. Só o Banco Central e o Senado (moedas) foram lidos na íntegra; as demais fontes foram localizadas por busca e estão marcadas como "leitura completa pendente".

### Dependente de infraestrutura externa

- **Conta e perfil**: os formulários de entrar, criar conta e recuperar senha só funcionam com um backend configurado (veja [Backend opcional](#backend-opcional)). Na publicação do Vercel não há backend: os formulários aparecem desativados, com explicação, e a visita segue como convidado.
- **Recuperação de senha**: só é oferecida quando o servidor declara envio de e-mail (`passwordRecovery: true`). O backend local não envia e-mails.
- **Sincronização do progresso com a conta**: só acontece com backend configurado e sessão ativa.
- **Carteira com conta**: saldo, recompensas e compras são validados e guardados pelo servidor. O preço vem do cardápio do servidor, o mesmo pedido não desconta duas vezes e o envio do progresso não altera a carteira. Sem backend, a carteira é do convidado, neste dispositivo.
- **WebXR (realidade virtual)**: fichas, narração e quiz têm painéis imersivos que usam o mesmo objeto de perguntas e pontuação do quiz em HTML. Requer HTTPS e equipamento compatível; **não foi validado em headset**.
- **Narrações ElevenLabs**: geradas fora do site; os MP3 ficam no repositório. A voz do navegador depende do sistema do visitante.

## Estrutura de pastas

```
dist/                    site publicado (abrir por servidor HTTP, não por file://)
  index.html             página do museu
  museum.js              interface: fichas, conta, personagem, controles, controle de video game
  museum.css, style.css  estilos (style.css é a base; museum.css, o tema e a responsividade)
  scene.js               sala 3D: estações, portas, escada, elevador, totem do quiz, avatar, câmeras, painéis XR
  world.js               planta, áreas caminháveis, colisão, caminhos, objeto selecionado (puro, testado)
  input.js               teclado, joystick e regras das teclas de interação (puro, testado)
  camera-rig.js          três modos de câmera e colisão da câmera (puro, testado)
  gamepad.js             leitura do controle de video game e navegação por foco (puro, testado)
  quiz-bank.js           banco de 60 questões, temas e montagem das sessões (puro, testado)
  model.js               regras do quiz: resposta única, avanço e pontuação (puro, testado)
  quiz-ui.js             interface HTML do quiz: escolher, confirmar, explicação, resultado e revisão
  history-data.js        moedas, períodos, produtos, cardápios, regras da carteira, transições e fontes (puro, testado)
  wallet.js              regras da carteira: recompensas, compras, inventário e formatação exata (puro, testado)
  wallet-store.js        onde a carteira fica: neste dispositivo (convidado) ou no servidor (conta)
  canteen-ui.js          interface da cantina: cardápio, confirmação, recibo, inventário e linha do tempo das moedas
  catalog.js             36 biografias, roteiros, fontes, salas e casos especiais
  progress.js            progresso por convidado ou conta, resultados e selos do quiz (testado)
  account.js, forms.js   sessão e validação de formulários
  avatar.js, avatar-model.js          dados e modelo 3D do personagem
  bust-sculpt.js         bustos v2 (busts.js e catalog-busts.js mantêm os GLB anteriores)
  recorded-narrator.js, narrator.js   narração gravada e síntese do navegador
  assets/                retratos com créditos, áudios e manifesto, GLB, prévias
  vendor/                A-Frame 1.7.0 e licença
  content.js, app.js     primeira versão, com cinco peças, mantida como referência (não usada pelo index.html)
server/server.js         backend opcional (Node.js, arquivo JSON)
tests/                   testes automatizados (node:test)
docs/                    esquema do banco, exemplo de variáveis e capturas de tela
scripts/                 roteiros e geradores auxiliares (narração, cobertura)
```

## Requisitos, instalação e execução

Para visitar o museu basta um navegador atual com WebGL; sem WebGL, o conteúdo em texto continua disponível. Não há dependências para instalar.

Não abra o HTML diretamente com `file://`. Na pasta do projeto, rode:

```sh
python3 -m http.server 8000 --directory dist
```

Depois abra http://localhost:8000. Também dá para usar `iniciar.sh` (Linux e macOS) ou `iniciar_windows.bat` (Windows).

Os testes e o backend opcional precisam de Node.js 18 ou mais recente.

## Testes

```sh
npm test
```

```sh
npm run check
```

`npm test` executa 96 testes automatizados. `npm run check` verifica a sintaxe de todos os módulos e depois executa os mesmos testes. O que eles cobrem:

- **Quiz** (`tests/quiz.test.js`):
  - estrutura do banco: 10 questões por sala e 60 no total, IDs e enunciados únicos, quatro alternativas distintas, resposta, explicação e fonte em todas;
  - apoio nas fichas: o trecho de cada questão existe na ficha correspondente;
  - temas em todas as salas e temas para revisar que agrupam só os erros;
  - sorteio: o embaralhamento preserva a resposta correta, as sessões têm 5 questões sem repetição e a revisão geral tem 2 de cada sala;
  - respostas: a pontuação não duplica com cliques repetidos, a resposta confirmada não muda e não se avança sem responder.
- **Interação** (`tests/interaction.test.js`):
  - Espaço, Enter e E acionam uma única interação, e a repetição automática da tecla mantida não repete a ação;
  - as teclas são ignoradas em campos de texto, e Espaço e Enter sobre botões e links ficam com o navegador;
  - nada é capturado com o controle pausado;
  - alcance: objetos fora do alcance ou em outro nível não são selecionados, e a escolha entre vários objetos próximos é única e previsível;
  - abrir o quiz pausa os controles e fechá-lo restaura controles e foco;
  - o totem de quiz é alcançável em todas as salas e não é selecionado a partir das chegadas.
- **Progresso** (`tests/progress.test.js`):
  - o resultado do convidado fica salvo e volta ao recarregar (último, melhor e tentativas);
  - resultados inválidos não são gravados;
  - o selo separa "concluído" de "domínio";
  - contas diferentes no mesmo navegador não misturam resultados.
- **Cantinas e moedas** (`tests/history.test.js`):
  - a linha do tempo monetária é contínua e confere com os marcos do Banco Central;
  - cada cantina usa a moeda vigente na sua data de referência, dentro do período da sala;
  - nenhum produto é posterior à data, e todos têm fonte, ingredientes e alergênicos;
  - não há álcool nem presidentes associados a produtos;
  - os preços são inteiros e marcados como ilustrativos;
  - as fontes estão marcadas como lidas ou pendentes, e as passagens têm texto nos dois sentidos.
- **Carteira** (`tests/wallet.test.js`):
  - a compra desconta uma vez e o mesmo pedido repetido não desconta de novo;
  - compra sem saldo é recusada, assim como quantidade, produto ou pedido inválidos;
  - o preço enviado é ignorado;
  - recompensas valem uma vez, também depois de recarregar;
  - saldos ficam separados por sala, e a formatação exata de réis, Cr$, NCr$ e R$ é conferida.
- **Servidor da carteira** (`tests/backend.integration.test.js`):
  - o preço vem do servidor e compras repetidas, mesmo em paralelo, descontam uma vez;
  - compra sem saldo responde 409 e recompensa repetida é recusada;
  - `PUT /progress` não altera a carteira, e contas diferentes ficam isoladas.
- **Rotas** (`tests/interaction.test.js`): a cantina é alcançável em todas as salas e há caminho livre da entrada até cada busto, totem, cantina e porta. A cantina não fica perto de escadas ou elevadores nem é selecionada nas chegadas.
- **Demais testes**: planta, escada, colisão e caminhos; câmeras e entrada; personagem e bustos; catálogo e fontes; narração; controle de video game; backend (cadastro, login, isolamento de progresso, CORS, gravação atômica).

## Controles

**Computador**

- **WASD** caminham; **↑/↓** andam; **←/→** giram a câmera; arrastar com o mouse olha em volta; a roda do mouse ou **+/−** aproximam e afastam.
- **Espaço**, **Enter** ou **E** interagem com o objeto em destaque: conhecer o presidente (abre a ficha), abrir uma porta, sentar ou levantar e iniciar o quiz no totem.
  - A interação só acontece com o único objeto próximo indicado em "SELECIONADO". Segurar a tecla não repete a ação, e o mesmo Enter não aciona um botão e a sala juntos.
  - As teclas não são capturadas enquanto se digita ou enquanto uma ficha, menu, quiz ou formulário está aberto.
  - Espaço e Enter sobre um botão ou link fazem o que o navegador faz normalmente, sem acionar a sala junto.
  - O Espaço só deixa de rolar a página enquanto a visita está ativa.
- **C** troca a câmera; **Z/X** giram o busto selecionado. Na visão elevada, clicar no chão leva o personagem até o ponto. Clicar num busto, numa placa ou no totem também interage.
- **Na ficha**: o busto 3D aparece acima dos botões Girar e Frente e pode ser arrastado ou girado com ←/→ quando está em foco. Se a peça está na sala atual, o busto da sala gira junto.

**Celular e tablet**

- O joystick virtual fica à esquerda. Arraste em qualquer outro ponto para girar a câmera; um dedo no joystick e outro na tela funcionam ao mesmo tempo. A pinça aproxima.
- O botão grande à direita interage com o objeto selecionado e mostra a ação (por exemplo, "Conhecer presidente" ou "Iniciar quiz"). Ao lado fica o botão de câmera.
- As setas ← → no alto levam à peça anterior ou seguinte.

**Controle de video game** (Gamepad API, mapeamento padrão): o analógico esquerdo caminha e o direito gira a câmera. **A** interage, **B** volta ou fecha, **Y** troca a câmera, **X** ou Start mostram os controles. LB/RB vão à peça anterior/seguinte, LT/RT aproximam/afastam e Select alterna a tela cheia. Em fichas e menus, o direcional move o foco e A confirma.

**Controle remoto de TV**: as setas andam e giram, OK (Enter) interage com a sala em foco. Nas janelas, as setas movem o foco e Voltar fecha.

Os controles pausam ao abrir fichas, quiz, conta, personalização e menus, e voltam ao fechar, com o foco de volta à sala. Em WebXR, use controles com raio ou seleção por olhar.

## Telas e responsividade

- **Computador**: lista de salas à esquerda e galeria ao lado.
- **Tablet e celular**: as salas viram uma faixa horizontal e a galeria ocupa a largura toda.
- **Celular em pé**: o menu do topo passa para uma segunda linha com rolagem própria, sem alargar a página.
- **Celular deitado**: a galeria ocupa a altura da tela e os controles ficam compactos.
- **TV e telas a partir de 1600 px**: a interface fica maior e o foco mais visível.
- Botões de toque têm pelo menos 44 × 44 px e as áreas seguras de telas com recorte são respeitadas.
- Nenhuma janela passa da largura da tela, nem em celulares de 320 px. Janelas longas (fichas, personagem, quiz, fontes, conta) rolam por dentro. No quiz em celular, os botões Voltar e Próxima ficam fixos no rodapé da janela.
- A câmera e a renderização se ajustam quando a área 3D muda de tamanho: redimensionamento, rotação do aparelho ou teclado virtual.
- O texto de abertura fica sobre um painel próprio, legível sobre qualquer parte da cena.

## Quiz

**Banco** (`dist/quiz-bank.js`): 60 questões, 10 por sala.

| Sala | Período | Questões |
| :--- | :--- | :---: |
| 1 · República da Espada | 1889–1894 | 10 |
| 2 · República Oligárquica | 1894–1930 | 10 |
| 3 · Era Vargas e transição | 1930–1946 | 10 |
| 4 · República de 1946 | 1946–1964 | 10 |
| 5 · Ditadura militar | 1964–1985 | 10 |
| 6 · Nova República | 1985–atualidade | 10 |

- **Campos de cada questão**: ID único (`r1-01` … `r6-10`), sala e período, tema, enunciado, quatro alternativas, uma resposta correta, explicação educativa e fonte.
- **Temas**: presidentes e mandatos (11), acontecimentos históricos (10), instituições e transformações políticas (17), contexto social e econômico (10), transições e sucessões (12). Cada sala tem pelo menos três temas.
- **Fonte**: cada questão aponta para a ficha de um presidente (`panel`) e leva a fonte oficial dessa ficha (Biblioteca da Presidência da República ou Arquivo Nacional). O campo `evidence` guarda o trecho da ficha que sustenta a resposta, e um teste confere que esse trecho existe. Não entraram questões sem apoio nas fichas, por isso não há pendências de fonte. As 18 questões anteriores foram mantidas e ganharam uma quarta alternativa.
- **Partidas**: o quiz da sala sorteia 5 das 10 questões; a revisão geral sorteia 12, 2 de cada sala. Não há repetição, as alternativas são embaralhadas preservando a resposta correta, e cada nova tentativa faz outro sorteio. Não há cronômetro.
- **Cada pergunta**: "Pergunta X de Y", tema e acertos até o momento.
  1. Escolher uma alternativa (estado "Selecionada").
  2. Confirmar a resposta.
  3. Ver os estados "Correta" e "Sua resposta", a explicação, a fonte e o link "Ver a ficha de…". Abrir a ficha não perde a partida: ao fechá-la, o quiz volta à mesma pergunta.
  4. Avançar, o que só é possível depois de confirmar.
- **Regras**: a resposta confirmada não muda, cliques repetidos não somam pontos e não se avança sem responder.
- **Resultado**:
  - acertos e selo da sala ("quiz concluído" ou "domínio do conteúdo", a partir de 80%);
  - temas para revisar, com links para as fichas relacionadas;
  - revisão de todas as perguntas, com explicações e fontes;
  - os botões **Tentar novamente**, **Revisar conteúdo** (leva ao acervo filtrado pela sala) e **Continuar visita**.
- **Onde abrir**: no totem da sala (aproximar e usar clique, toque, Espaço ou Enter), no botão "Quiz desta sala" abaixo da galeria e em "Revisão geral" no acervo em texto. Funciona também sem WebGL.
- **Ao abrir**: a narração para e a movimentação pausa. A tecla usada para abrir não escolhe nem responde a primeira pergunta.
- **Ao fechar**: os controles e o foco voltam à sala, sem teclas presas.
- **Onde o resultado fica salvo**:
  - **Convidado**: só neste dispositivo, com aviso na tela.
  - **Com conta**: no perfil, apenas com backend configurado e sessão ativa (pela sincronização de progresso existente).
- **WebXR**: o quiz em RV usa o mesmo objeto de perguntas e pontuação; lá, tocar numa alternativa já confirma a resposta.

## Cantinas, moedas e passagens

A visita continua aberta a todos: comprar, ganhar créditos ou acertar o quiz nunca é exigido para trocar de sala, e todas as informações das cantinas também ficam no botão **Cantina desta sala** (abaixo da galeria), inclusive sem WebGL.

**Como funciona**
- Aproxime-se do balcão (à esquerda da entrada). O balcão recebe destaque e aparece "Espaço / Enter — Ver cardápio da época". Também funcionam o clique, o toque e o botão de interação.
- A janela da cantina pausa a caminhada e mostra:
  - a moeda, o símbolo, a data de referência, quando a moeda circulou e o saldo;
  - o aviso de dinheiro virtual;
  - o cardápio, com o saldo necessário para cada item.
- Ao comprar, aparece a confirmação com produto, quantidade (1 a 3), preço, total e saldo depois. "Confirmar compra" desconta uma única vez, mesmo com duplo clique, e mostra o recibo educativo com o contexto histórico do produto.
- O item vai para o inventário e pode ser segurado na sala, como um objeto leve na mão do personagem.
- Ao fechar, os controles e o foco voltam à sala.

**Carteira**
- Cada sala tem saldo próprio, na moeda da sua data. Não há conversão entre moedas.
- Saldo inicial e recompensas (uma vez por ação, também depois de recarregar):
  - conhecer cada presidente da sala (abrir a ficha);
  - concluir o quiz da sala;
  - acertar cada pergunta pela primeira vez.
- O dinheiro é exclusivamente virtual: sem compra com dinheiro real, conversão, saque, transferência, apostas ou recompensas aleatórias.
- Valores ficam em inteiros na menor unidade de cada moeda (réis ou centavos), sem arredondamento.

| Sala | Data de referência | Moeda (símbolo) | Bebidas | Doces | Fontes principais |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 · República da Espada | 24/02/1891 | Real, plural réis (Rs; ex.: 2$000) | café coado; chá de erva-mate (consumo no Sul) | doces de ovos; goiabada | Rev. História Comparada (UFRJ); Pesquisa FAPESP; Prefeitura de Curitiba; Algranti (2005); Mangut (UFRJ); Agência FAPESP |
| 2 · República Oligárquica | 07/09/1922 | Real, plural réis (Rs) | café coado; refrigerante de guaraná (lançado em SP em 1921) | sorvete de frutas; cocada | Camargo (UNESP); verbete sobre o lançamento de 1921 (conferir na Hemeroteca); Rev. Espaço Acadêmico (UEM); Monteleone; Fundaj |
| 3 · Era Vargas e transição | junho de 1944 | Cruzeiro (Cr$), desde 01/11/1942 | café coado; refrigerante de guaraná | goiabada; cocada | as mesmas, por continuidade |
| 4 · República de 1946 | 21/04/1960 | Cruzeiro (Cr$), ainda com centavos | café coado; mate gelado de praia (Rio, anos 1950) | sorvete de frutas; cocada | Geografia em Atos (UNESP); Rio Memórias |
| 5 · Ditadura militar | junho de 1968 | Cruzeiro Novo (NCr$), desde 13/02/1967 | café coado; mate gelado; refrigerante de guaraná | pudim de leite condensado; goiabada | leite condensado fabricado no Brasil desde 1921 (O Povo) |
| 6 · Nova República | 01/07/1995 | Real (R$), desde 01/07/1994 | café coado; mate gelado; açaí em polpa (Rio, anos 1990) | brigadeiro; cocada | Guimarães (NAEA/UFPA, 1998); Aedos (UFRGS) |

- **Preços**: todos os preços são **ilustrativos** (fictícios do jogo), com aviso em cada produto. Nenhum é preço histórico documentado.
- **Moedas**: a linha do tempo tem as 9 moedas, do réis ao Real, com datas e conversões do Banco Central. A Nova República sozinha teve cinco moedas, do cruzeiro ao Real; a cantina da Sala 6 usa a data de 01/07/1995 e explica isso.
- **Apoio de cada produto**: indicado como "presença documentada", "ingrediente documentado; preparo sem data precisa" ou "tradição de longa data".
- **Sem álcool e sem presidentes**: nenhuma bebida tem álcool, e nenhum presidente é associado ao consumo de produtos.

**Passagens entre salas**
- As placas da escada e do elevador mostram número, numeral romano (I a VI), nome e período da sala de destino.
- No patamar e ao lado do elevador há um painel com "Você está saindo de [período] e entrando em [período]" e um parágrafo sobre a transição, escrito com base nas fichas do acervo. Na chegada, junto à entrada, há o painel de volta (↑).
- A luz da escada usa a cor da era de destino.
- O elevador e o menu de salas mostram o mesmo texto na tela de transição, sem penalidade por escolher a alternativa. A tela de transição respeita o movimento reduzido.
- Os balcões ficam longe das escadas, elevadores e corredores; um teste confere que há caminho livre até cada busto, totem, cantina e porta.

**Pendências de revisão documental**
- **Fontes**: conferir o texto completo das fontes marcadas "localizada; leitura completa pendente". A rede desta sessão só permitiu ler o Banco Central e o Senado.
- **Guaraná**: confirmar o anúncio do lançamento no Correio Paulistano de 18/08/1921 (Hemeroteca Digital).
- **Erva-mate**: confirmar o consumo da bebida em 1891, não só a indústria ervateira.
- **Pudim de leite condensado**: documentar a popularização da receita.
- **Cruzeiro novo**: registrar a divergência sobre a equivalência (o Banco Central diz Cr$ 1.000; o glossário do Senado diz 100).
- **Preços**: se houver interesse em preços históricos, procurá-los em anúncios da época antes de marcá-los como documentados.

## Backend opcional

O backend é um servidor Node.js que grava em arquivo JSON e serve para uso local e demonstração. Ele não funciona no Vercel. Para iniciar:

```sh
npm run backend
```

Depois abra o museu com `?backend=http://localhost:8787`. Com o backend ativo funcionam cadastro, login, perfil e sincronização de progresso, aparência e resultados de quiz.

Rotas da carteira (todas exigem login): `GET /wallet`, `POST /wallet/reward` (`rewardId`), `POST /wallet/purchase` (`itemId`, `quantity`, `requestId`) e `POST /wallet/hold`.
- O servidor calcula preço e recompensa pelas mesmas regras do site (`dist/wallet.js`) e grava dentro de uma trava de escrita.
- Um `requestId` repetido não desconta de novo; preço e saldo enviados pelo cliente são ignorados.
- O servidor não consegue comprovar que a pessoa abriu a ficha ou acertou a pergunta: aceita cada recompensa uma única vez e com valor fixo.

Variáveis de ambiente: `PORT` (padrão 8787), `GP_DATA_FILE` (padrão `data/db.json`) e `GP_ALLOWED_ORIGINS` (origens permitidas no CORS, separadas por vírgula). O arquivo `docs/env.example` traz um exemplo sem segredos, e `docs/backend-schema.sql` traz o esquema de referência.

Para tornar uma conta administradora, promova pela linha de comando (não há promoção pela interface):

```sh
node server/server.js --promote admin@exemplo.org
```

A área administrativa demonstrativa fica em `dist/admin.html`. Nenhum segredo fica no repositório nem no navegador: chaves como a do ElevenLabs só devem existir no ambiente de quem executa os scripts.

## Narrações

- **ElevenLabs**: 19 narrações em `dist/assets/audio/`, listadas em `manifest.json`. Voz Paulo, Eleven v4, em dramatização educativa: não imitam a voz dos presidentes.
- **Pendentes**: os outros 17 roteiros estão em `scripts/narracoes-pendentes.json`.
- **Voz do navegador**: sem MP3, o site usa a síntese de voz do navegador. Se ela não estiver disponível, o roteiro continua legível.
- **Legendas**: como o ElevenLabs não exportou marcações de tempo, o roteiro aparece completo em vez de legendas sincronizadas.
- **Geração**: o script `scripts/prepare-lula-audio.py` roda só localmente e lê a chave do ambiente.

## Fontes, créditos e licenças

- **Biografias**: Biblioteca da Presidência da República e Arquivo Nacional, com links por ficha, mais fontes complementares do Senado. Lista completa em "Fontes e créditos", no site.
- **Dados públicos**: `dist/DADOS_PUBLICOS.md` e `dist/public-data.js`.
- **Fotografias**: as 36 têm licença individual (domínio público, CC BY ou CC BY-SA), registrada em `dist/assets/credits.json`.
- **Bustos, personagem, totem e ilustração vetorial**: originais, produzidos por código, sem modelos ou texturas externas. Não são digitalizações nem retratos oficiais.
- **A-Frame e Three.js**: licença MIT, distribuída com a biblioteca.
- **Narrações e quizzes**: as narrações são dramatizações educativas, não citações nem gravações históricas. As questões do quiz resumem as fichas e citam a mesma fonte.

## Verificação

Três tipos de verificação, separados:

1. **Testes automatizados** (`npm run check`): 79 testes, todos passando.
2. **Navegador com emulação**: Chromium automatizado, sem GPU (WebGL por software). O tamanho de tela, o toque e a orientação são emulados.
3. **Aparelho físico ou headset**: **não houve teste.**

**Quiz e interação · computador (1440 × 900), emulação**:
1. Entrar no museu e chegar a um busto: aparece "Deodoro da Fonseca · 1889–1891 — Espaço / Enter — Conhecer presidente".
2. Abrir a ficha com Espaço e, depois, com Enter: abre uma ficha só por vez.
3. Fechar a ficha: o personagem volta a caminhar, com o foco na sala.
4. Caminhar até o totem: aparece "Quiz desta sala · República da Espada · 1889–1894 — Espaço / Enter — Iniciar quiz".
5. Abrir o quiz com Enter. Nenhuma alternativa vem escolhida e "Confirmar resposta" fica desativado até escolher.
6. Responder as 5 perguntas. Depois de confirmar, as alternativas travam, aparecem a explicação, a fonte e o link da ficha, e um clique extra não muda nada.
7. Ver o resultado: acertos, selo da sala, temas para revisar e as ações "Continuar visita", "Revisar conteúdo" e "Tentar novamente". O resultado fica salvo (`sala-1`, com melhor resultado e tentativas), e o selo "✓ quiz feito" aparece na lista de salas.
8. "Continuar visita": o personagem volta a caminhar.
9. Trocar para a Sala 2: o totem mostra "República Oligárquica · 1894–1930" e abre o quiz da Sala 2.
10. Abrir a ficha pelo quiz e fechá-la: o quiz volta na mesma pergunta.

Nenhum erro no console e nenhuma rolagem horizontal.

**Celular em pé (iPhone 13), celular deitado e tablet (iPad), emulação com toque**: nos três, o mesmo fluxo passou.
1. Tocar em "Conhecer presidente" e abrir a ficha; fechar.
2. Caminhar com o joystick até o totem e tocar em "Iniciar quiz".
3. Escolher, confirmar e avançar nas 5 perguntas.
4. Ver o resultado com as três ações e voltar a caminhar.

Nenhuma rolagem horizontal nos três.

**Janelas em celular de 320 px (iPhone SE), emulação**: personagem, conta e ficha cabem na largura da tela e rolam por dentro. Todos os controles têm pelo menos 44 px.

**Sem WebGL** (Chromium com WebGL desativado):
- aparecem o aviso e o acervo em texto com as 36 fichas, e a ficha abre;
- o quiz da sala funciona, com escolha e confirmação;
- ao fechar o quiz, o foco volta ao botão que o abriu.

**Cantinas, carteira e passagens (emulação)**:
- **Computador**:
  1. Caminhar até o balcão da Sala 1: aparece "Cantina da época · 24/02/1891 · Real (plural réis) (Rs) — Espaço / Enter — Ver cardápio da época".
  2. Abrir com Enter: a caminhada pausa e o foco vai para o título. Aparecem o saldo 2$000 e 4 produtos, cada um com o aviso de preço ilustrativo.
  3. Comprar um café com duplo clique em "Confirmar": desconta só $100 (saldo 1$900), registra uma compra e mostra o recibo.
  4. Segurar o item: o personagem passa a segurar a xícara.
  5. Gastar até faltar saldo: o botão vira "Saldo insuficiente" e mostra quanto falta.
  6. Fechar: o foco volta à sala e o personagem anda.
  7. Abrir uma ficha: +$200 na carteira da Sala 1. Repetir ou recarregar a página não credita de novo, e o item segurado continua depois de recarregar.
- **Elevador da Sala 1 para a Sala 2**: a tela de transição mostra "Sala 02 · II · República Oligárquica" e "Você está saindo de República da Espada e entrando em República Oligárquica", com o texto de 1894. A chegada informa a moeda da cantina, e o aviso da sala anterior não fica na tela.
- **Celular em pé e deitado, com toque**: joystick até o balcão, "Toque em “Ver cardápio da época”", compra, recibo, fechar e voltar a caminhar. A janela cabe na tela (374 de 390 px e 734 de 750 px), sem rolagem lateral.
- **Sem WebGL**: o botão "Cantina desta sala" abre a cantina da Sala 6 (R$ 5,00, 5 produtos). A compra só pelo teclado (Enter em "Comprar" e em "Confirmar") atualiza o saldo para R$ 2,50. A linha do tempo mostra as 9 moedas, com o Real destacado, e ao fechar o foco volta ao botão.

**Capturas reais** desta verificação estão em `docs/capturas/`, de `20-` a `36-`. Da `29-` à `36-`: cantina, cardápio, confirmação, recibo, placa do elevador, celular e cantina sem WebGL. Antes delas: busto selecionado, totem, quiz com alternativa selecionada, explicação e fonte, resultado com temas, celular, tablet e conta em 320 px.

## Limitações atuais

- **Bustos**: estilizados e provisórios, sem fidelidade facial validada. 34 dos 36 aguardam revisão individual.
- **Narração**: 17 presidentes ainda usam a voz do navegador, e não há sincronização labial de fonemas.
- **Desempenho e conforto**: FPS, legibilidade e conforto não foram medidos em celulares, tablets, TVs e headsets reais. O desempenho medido aqui não representa um aparelho com GPU.
- **Totem do quiz**: o texto da superfície 3D é só sinalização. As perguntas sempre abrem na janela HTML.
- **Cantinas**: preços ilustrativos; fontes secundárias com leitura completa pendente (veja as pendências na seção das cantinas); o servidor não comprova a ação que gera cada recompensa, só garante que ela vale uma vez.
- **Item segurado**: é uma forma simples presa ao personagem, sem animação de consumo.
- **Selo**: é local ao navegador (ou ao perfil, com backend). Não há ranking, cronômetro nem multijogador.
- **Abertura e fechamento do quiz**: a restauração de controles e foco tem teste automático da regra; o fluxo completo na página só foi conferido no navegador.
- **Conteúdo**: as questões dependem do texto das fichas. Uma revisão acadêmica final dos roteiros e das questões continua pendente.
- **Backend e contas**: o backend local grava em arquivo e não serve para o Vercel; contas na publicação exigem um provedor com banco de dados. O envio de e-mail de recuperação não está implementado.

## Próximos passos

- Testar em aparelhos físicos (celulares Android e iOS, tablets, TV) e em headset WebXR.
- Fazer a revisão individual dos 34 bustos restantes com comparação às fotografias.
- Gravar os 17 roteiros pendentes e exportar marcações de tempo para legendas sincronizadas.
- Fazer a revisão acadêmica dos roteiros e das 60 questões, ampliando o banco com novas fontes verificadas.
- Integrar um provedor de contas com banco de dados para a publicação.
