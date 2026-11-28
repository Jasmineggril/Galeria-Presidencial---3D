# Galeria Presidencial — Museu da República

Museu virtual educativo em 3D sobre a história republicana brasileira. O visitante percorre seis salas, de 1889 até hoje, observa bustos estilizados dos 36 presidentes, ouve narrações em forma de dramatização educativa, lê as fichas com fontes e faz quizzes em cada sala.

Publicação: https://galeriapresidencial3d.vercel.app (cada envio para `main` é publicado pelo Vercel a partir de `dist/`, sem etapa de build).
Versão do pacote: 0.11.0.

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
- **Interação**: o objeto mais próximo e à frente (busto, porta, banco ou totem de quiz) aparece no aviso "SELECIONADO", com a instrução de como interagir. **Espaço**, **Enter** e **E** fazem o mesmo que o botão de interação, sempre uma interação por vez.
- **Quiz**: 60 questões, 10 por sala. Cada sessão sorteia 5 questões da sala e a revisão geral sorteia 12 (2 de cada sala), sempre sem repetição e com as alternativas embaralhadas. Veja a seção [Quiz](#quiz).
- **Totem "Quiz desta sala"** em todas as salas, perto da entrada, à direita: abre o quiz sobre a cena sem sair da página.
- **Personagem do visitante** com personalização (nome, tom de pele, penteado e cor, roupa e cor, calçado, acessório), sem restrição por gênero e com animação de caminhada. A prévia e a sala usam a mesma montagem.
- **Três câmeras**: primeira pessoa, terceira pessoa (sem atravessar paredes nem teto) e visão elevada, em que um clique no chão leva o personagem até o ponto.
- **Bancos**: o personagem senta de frente para os bustos.
- **Narração**: 19 MP3 ElevenLabs e síntese do navegador para os outros 17 presidentes. Toca uma narração por vez, e ela para ao fechar a ficha, trocar de peça ou de sala, ou abrir o quiz.
- **Acesso sem 3D**: busca, filtro por sala, linha do tempo, fichas, roteiros, fontes e quizzes funcionam fora da sala. Sem WebGL, o site mostra uma alternativa em texto.
- **Progresso de convidado**: peças visitadas, aparência e resultados de quiz ficam salvos neste navegador (`localStorage`).

### Protótipo ou dependente de configuração externa

- **Bustos v2** (`dist/bust-sculpt.js`): geometria procedural estilizada e **provisória**, baseada numa revisão visual grosseira das fotografias públicas. **Não têm fidelidade facial validada.** Deodoro e Floriano foram o piloto com revisão mais detalhada; os outros 34 aguardam revisão individual. Os GLB e as prévias anteriores continuam em `dist/assets/busts/` e `dist/assets/studies/`.
- **Conta e perfil**: os formulários de entrar, criar conta e recuperar senha só funcionam com um backend configurado (veja [Backend opcional](#backend-opcional)). Na publicação do Vercel não há backend: os formulários aparecem desativados, com explicação, e a visita segue como convidado.
- **Recuperação de senha**: só é oferecida quando o servidor declara envio de e-mail (`passwordRecovery: true`). O backend local não envia e-mails.
- **WebXR (realidade virtual)**: fichas, narração e quiz têm painéis imersivos que usam a mesma lógica de perguntas e pontuação do quiz em HTML. Requer HTTPS e equipamento compatível; **não foi validado em headset**.
- **Piloto do Lula** (`dist/lula-piloto.html`): personagem animado que pisca, mexe a cabeça e abre a boca conforme a amplitude do áudio. Não é reconstrução facial nem sincronização de fonemas.

## Estrutura de pastas

```
dist/                    site publicado (abrir por servidor HTTP, não por file://)
  index.html             página do museu
  museum.js              interface: fichas, quiz, conta, personagem, controles, controle de video game
  museum.css, style.css  estilos (style.css é a base; museum.css, o tema e a responsividade)
  scene.js               sala 3D: estações, portas, escada, elevador, totem do quiz, avatar, câmeras, painéis XR
  world.js               planta, áreas caminháveis, colisão, caminhos, objeto selecionado (puro, testado)
  input.js               teclado, joystick e regras das teclas de interação (puro, testado)
  camera-rig.js          três modos de câmera e colisão da câmera (puro, testado)
  gamepad.js             leitura do controle de video game e navegação por foco (puro, testado)
  quiz-bank.js           banco de 60 questões e montagem das sessões (puro, testado)
  model.js               regras do quiz: resposta única, avanço e pontuação (puro, testado)
  catalog.js             36 biografias, roteiros, fontes, salas e casos especiais
  progress.js, account.js, forms.js   progresso, sessão e validação de formulários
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

`npm test` executa 70 testes automatizados. `npm run check` verifica a sintaxe de todos os módulos e depois executa os mesmos testes. O que eles cobrem:

- **Quiz** (`tests/quiz.test.js`): 10 questões por sala e 60 no total; IDs e enunciados únicos; quatro alternativas distintas; resposta, explicação e fonte em todas; o trecho de apoio de cada questão existe na ficha correspondente; o embaralhamento preserva a resposta correta; sessões de 5 sem repetição; revisão geral com 2 de cada sala; pontuação que não duplica com cliques repetidos.
- **Interação** (`tests/interaction.test.js`): Espaço, Enter e E acionam uma única interação; a repetição automática da tecla mantida não repete a ação; as teclas são ignoradas em campos de texto; Espaço e Enter sobre botões e links ficam com o navegador; nada é capturado com o controle pausado; abrir o quiz pausa os controles e fechá-lo restaura controles e foco; o totem de quiz é alcançável em todas as salas e não é selecionado a partir das chegadas.
- **Demais testes**: planta, escada, colisão e caminhos; câmeras e entrada; personagem e bustos; catálogo e fontes; narração; controle de video game; backend (cadastro, login, isolamento de progresso, CORS, gravação atômica).

## Controles

**Computador**

- **WASD** caminham; **↑/↓** andam; **←/→** giram a câmera; arrastar com o mouse olha em volta; a roda do mouse ou **+/−** aproximam e afastam.
- **Espaço**, **Enter** ou **E** interagem com o objeto selecionado: abrem a ficha do busto, abrem uma porta, fazem o personagem sentar ou levantar e abrem o quiz no totem.
  - A interação só acontece com o objeto próximo indicado em "SELECIONADO". Segurar a tecla não repete a ação.
  - As teclas não são capturadas enquanto se digita ou enquanto uma ficha, menu, quiz ou formulário está aberto.
  - Espaço e Enter sobre um botão ou link fazem o que o navegador faz normalmente, sem acionar a sala junto.
  - O Espaço só deixa de rolar a página enquanto a visita está ativa.
- **C** troca a câmera; **Z/X** giram o busto selecionado. Na visão elevada, clicar no chão leva o personagem até o ponto. Clicar num busto, numa placa ou no totem também interage.
- **Na ficha**: o busto 3D aparece acima dos botões Girar e Frente e pode ser arrastado ou girado com ←/→ quando está em foco. Se a peça está na sala atual, o busto da sala gira junto.

**Celular e tablet**

- O joystick virtual fica à esquerda. Arraste em qualquer outro ponto para girar a câmera; um dedo no joystick e outro na tela funcionam ao mesmo tempo. A pinça aproxima.
- O botão grande à direita interage com o objeto selecionado e mostra a ação (por exemplo, "Abrir ficha" ou "Abrir quiz"). Ao lado fica o botão de câmera.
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
- Janelas longas (fichas, quiz, fontes, conta) rolam por dentro. No quiz em celular, os botões Voltar e Próxima ficam fixos no rodapé da janela.
- A câmera e a renderização se ajustam quando a área 3D muda de tamanho: redimensionamento, rotação do aparelho ou teclado virtual.
- O texto de abertura fica sobre um painel próprio, legível sobre qualquer parte da cena.

## Quiz

- **Banco**: 60 questões em `dist/quiz-bank.js`, 10 por sala. As 18 questões anteriores foram mantidas e ganharam uma quarta alternativa.
- **Campos de cada questão**: ID único (`r1-01` … `r6-10`), sala e período, enunciado, quatro alternativas, uma resposta correta, explicação educativa e fonte.
- **Fonte**: cada questão aponta para a ficha de um presidente (`panel`) e leva a fonte oficial dessa ficha (Biblioteca da Presidência da República ou Arquivo Nacional). O campo `evidence` guarda o trecho da ficha que sustenta a resposta, e um teste confere que esse trecho existe. Não entraram questões sem apoio nas fichas.
- **Sessões**: cada quiz de sala sorteia 5 das 10 questões. A revisão geral sorteia 12, 2 de cada sala. Não há repetição e as alternativas são embaralhadas, preservando a resposta correta.
- **Durante o quiz**: aparecem a sala e o período, a questão atual (por exemplo, "Questão 2 de 5"), a barra de progresso e os acertos até o momento. Depois de cada resposta vêm a correta, a explicação e o link da fonte.
- **Resposta única**: cada questão aceita uma resposta só, e cliques repetidos não somam pontos.
- **Resultado**: placar e revisão de todas as questões, com explicações e fontes. "Tentar novamente" sorteia outra sessão.
- **Onde abrir**: no totem da sala (aproximar e usar clique, toque, Espaço ou Enter), no botão "Quiz desta sala" abaixo da galeria e em "Revisão geral" no acervo em texto.
- **Ao abrir**: a narração para e a movimentação pausa. A tecla usada para abrir não responde à primeira pergunta.
- **Ao fechar**: os controles e o foco voltam à sala.
- **Onde o resultado fica salvo**:
  - **Convidado**: só neste dispositivo, com aviso na tela.
  - **Com conta**: no perfil, apenas com backend configurado e sessão ativa (pela sincronização de progresso existente).

## Backend opcional

O backend é um servidor Node.js que grava em arquivo JSON e serve para uso local e demonstração. Ele não funciona no Vercel. Para iniciar:

```sh
npm run backend
```

Depois abra o museu com `?backend=http://localhost:8787`. Com o backend ativo funcionam cadastro, login, perfil e sincronização de progresso, aparência e resultados de quiz.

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

## Verificação no navegador

**Emulação**: tudo abaixo foi verificado no Chromium automatizado, sem GPU (renderização WebGL por software). O aparelho é emulado: tamanho de tela, toque e orientação. **Não houve teste em aparelho físico nem em headset.**

- **Computador (1440 × 900)**:
  - Chegar a um busto e abrir a ficha com Espaço e, depois, com Enter. Abre uma ficha só, e segurar o Espaço não abre outra.
  - Fechar a ficha: o foco volta à sala.
  - Caminhar até o totem: aparece "Quiz desta sala · República da Espada · 1889–1894".
  - Abrir o quiz com Espaço: a página não rola, a primeira pergunta não é respondida sozinha, o foco vai para o enunciado e W não move o personagem.
  - Responder as 5 questões (clicar duas vezes não soma ponto duas vezes) e ver o placar com a revisão e o aviso de modo convidado. O resultado fica salvo no `localStorage`.
  - Usar "Tentar novamente", fechar e voltar a caminhar.
  - Abrir a revisão geral: são 12 questões.
  - Nenhum erro no console e nenhuma rolagem horizontal.
- **Celular em pé (iPhone 13), deitado e tablet (iPad)**: caminhar com o joystick por toque até o totem, abrir o quiz pelo botão de interação, responder, ver o resultado, fechar e voltar a caminhar. Nenhuma rolagem horizontal em nenhum dos três.
- **Sem WebGL** (Chromium com WebGL desativado, 390 px de largura): a página mostra o aviso e o acervo em texto com as 36 fichas, a ficha abre normalmente e o quiz da sala funciona, com 5 questões e 4 alternativas. Ao fechar o quiz, o foco volta ao botão que o abriu.

## Limitações atuais

- **Bustos**: estilizados e provisórios, sem fidelidade facial validada. 34 dos 36 aguardam revisão individual.
- **Narração**: 17 presidentes ainda usam a voz do navegador, e não há sincronização labial de fonemas.
- **Desempenho e conforto**: FPS, legibilidade e conforto não foram medidos em celulares, tablets, TVs e headsets reais. O desempenho medido aqui não representa um aparelho com GPU.
- **Totem do quiz**: o texto da superfície 3D é só sinalização. As perguntas sempre abrem na janela HTML.
- **Conteúdo**: as questões dependem do texto das fichas. Uma revisão acadêmica final dos roteiros e das questões continua pendente.
- **Backend e contas**: o backend local grava em arquivo e não serve para o Vercel; contas na publicação exigem um provedor com banco de dados. O envio de e-mail de recuperação não está implementado.

## Próximos passos

- Testar em aparelhos físicos (celulares Android e iOS, tablets, TV) e em headset WebXR.
- Fazer a revisão individual dos 34 bustos restantes com comparação às fotografias.
- Gravar os 17 roteiros pendentes e exportar marcações de tempo para legendas sincronizadas.
- Fazer a revisão acadêmica dos roteiros e das 60 questões, ampliando o banco com novas fontes verificadas.
- Integrar um provedor de contas com banco de dados para a publicação.
