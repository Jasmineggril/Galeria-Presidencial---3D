# 🏛️ Galeria Presidencial 3D

**Museu virtual educativo sobre os presidentes do Brasil.**

Explore seis salas históricas, conheça os presidentes por meio de bustos tridimensionais, ouça narrações educativas, responda aos quizzes de cada sala e descubra, nas cantinas dos corredores, hábitos alimentares e moedas de cada época.

🌐 [Visitar o museu](https://galeriapresidencial3d.vercel.app/)  
💻 [Repositório do projeto](https://github.com/Jasmineggril/Galeria-Presidencial---3D)

> Projeto acadêmico em desenvolvimento. Os bustos são representações estilizadas e provisórias, sem fidelidade facial garantida.

Versão do pacote: 0.18.0. Cada envio para `main` é publicado pelo Vercel a partir de `dist/`, sem etapa de build.

## 🎯 Objetivo

Apresentar a história da República brasileira por meio de uma experiência interativa que combina exploração de ambientes 3D, personagens personalizáveis, conteúdo histórico, narração e atividades educativas.

O museu permite conhecer o acervo pela circulação nas salas ou pelo acesso direto às fichas, fontes, quizzes e cantinas, inclusive sem WebGL.

**Público-alvo**: estudantes do ensino médio e do início da graduação, professores e o público em geral.

## 🎓 Contexto acadêmico

| Informação | Descrição |
|---|---|
| Instituição | Universidade do Distrito Federal — UnDF |
| Curso | Engenharia de Software |
| Disciplina | Projeto Aplicado V — Gestão e Produção |
| Semestre | 2026.2 |
| Professora | Cíntia da Costa Souza |

### Equipe

- Jasmine de Sá Araujo.
- Francisco Daniel Bento dos Santos.
- Estevão Souza Araújo.

## 🛠️ Tecnologias

| Tecnologia | Utilização |
|---|---|
| HTML5 | Estrutura da aplicação e interfaces |
| CSS3 | Identidade visual, layouts e responsividade |
| JavaScript com ES Modules | Interações, catálogo e lógica da aplicação (sem framework e sem build) |
| A-Frame 1.7.0 | Construção e gerenciamento da experiência 3D (distribuído em `dist/vendor/`) |
| Three.js (embutido no A-Frame) | Geometria, materiais, personagens e renderização |
| WebGL | Renderização tridimensional no navegador |
| WebXR | Recursos de realidade virtual em ambientes compatíveis |
| Web Audio API | Análise sonora para animação aproximada |
| Web Speech API | Narração alternativa pela voz do navegador |
| Gamepad API | Controles de videogame |
| ElevenLabs | Produção das gravações de narração (fora do site) |
| LocalStorage | Preferências, progresso, quizzes e carteira do convidado |
| Node.js | Backend opcional e testes automatizados (`node:test`) |
| Python | Servidor HTTP simples para desenvolvimento |
| Vercel | Hospedagem do frontend |

## ✨ Funcionalidades

As funcionalidades estão separadas em três grupos:

- **Implementado**: funciona na publicação.
- **Demonstrativo ou provisório**: funciona, mas é protótipo ou tem conteúdo pendente.
- **Depende de infraestrutura externa**: precisa de backend ou serviço configurado.

### Acervo histórico — implementado

- 36 registros individuais de presidentes, incluindo interinos.
- Mandatos repetidos reunidos na mesma ficha.
- Biografias, resumos e roteiros educativos.
- Fotografias históricas com origem e créditos.
- Fontes históricas relacionadas aos conteúdos.
- Busca por nome e filtro por período.
- Linha do tempo.
- Área sobre transições, juntas e eleitos não empossados.

O catálogo possui corte histórico em **2 de novembro de 2026**. Atualizações posteriores precisam de revisão documental.

A contagem de pessoas adotada pelo projeto não equivale automaticamente à numeração oficial dos presidentes.

### Museu tridimensional — implementado

- Seis salas organizadas por períodos históricos.
- Bustos em pedestais com identificação.
- Portas, escadas com degraus e colisão, e passagens entre salas.
- Elevador como alternativa de transição, com a mesma informação histórica da escada.
- Colisões e áreas de circulação.
- Bancos interativos.
- Seleção de peças e abertura de fichas.
- Carregamento da exposição por sala.
- Totem **Quiz desta sala** e **cantina da época** em cada sala.

As salas são carregadas progressivamente. As transições não representam seis ambientes completos renderizados simultaneamente.

### Interação — implementado

- **Espaço**, **Enter** e **E** fazem o mesmo que o botão de interação, o clique, o toque e o botão A do controle.
- Um único alvo por vez é escolhido pela distância e pela direção do olhar, com desempate fixo. Objetos fora do alcance ou em outro nível não são acionados.
- O alvo recebe destaque, e o aviso **SELECIONADO** mostra o nome e a ação. Exemplos: "Espaço / Enter — Conhecer presidente", "Abrir porta", "Iniciar quiz" e "Ver cardápio da época". No celular aparece "Toque em …".
- Segurar a tecla não repete a ação.
- As teclas não são capturadas enquanto se digita ou com uma janela aberta.
- Espaço e Enter sobre botões e links mantêm o comportamento do navegador.
- O Espaço só deixa de rolar a página durante a visita.
- Abrir uma ficha, o quiz ou a cantina pausa a movimentação. Ao fechar, os controles e o foco voltam sem deixar teclas presas.

### Avatar do visitante — implementado

- Personalização de nome e aparência.
- Escolha de pele, cabelo, roupas, calçados e acessórios.
- Opções sem restrição por gênero.
- Prévia tridimensional.
- Personagem na cena utilizando a mesma montagem da prévia.
- Animações de parado e caminhada.
- Pode segurar o item comprado na cantina, em uma representação leve, sem animação de consumo.
- Salvamento local para convidados.

O avatar do visitante é diferente dos bustos presidenciais.

### Câmeras — implementado

- Primeira pessoa.
- Terceira pessoa, sem atravessar paredes nem teto.
- Visão elevada.
- Ajuste de aproximação.
- Caminhada até pontos selecionados na visão elevada.

### Narração — implementado, com cobertura parcial

- 19 gravações ElevenLabs cadastradas.
- Síntese do navegador para os outros 17 presidentes.
- Controles de reprodução, pausa, continuação, reinício e parada.
- Controle de volume conforme suporte da plataforma.
- Uma narração ativa por vez; ela é interrompida ao abrir o quiz.
- Roteiro escrito disponível.

> As falas são dramatizações educativas com voz sintética. Não são gravações originais nem imitações da voz dos presidentes.

Sem marcações temporais reais, o sistema apresenta o roteiro completo. A animação de boca por intensidade sonora é aproximada e não equivale à sincronização de fonemas.

### Quizzes — implementado

- **Banco de 60 questões**, 10 por sala, em `dist/quiz-bank.js`. As 18 questões anteriores foram mantidas.
- Cada questão tem:
  - ID único, sala e período;
  - tema;
  - quatro alternativas e uma resposta correta;
  - explicação educativa;
  - fonte da ficha relacionada.
- Os cinco temas são: presidentes e mandatos, acontecimentos, instituições, contexto social e transições.
- Cada resposta se apoia em um trecho da ficha do presidente, conferido por teste automático.
- O **quiz da sala** sorteia 5 questões; a **revisão geral** sorteia 12, sendo 2 de cada sala. Não há repetição e as alternativas são embaralhadas. Não há cronômetro.
- Cada pergunta mostra "Pergunta X de Y". O fluxo é escolher, **confirmar**, ver a explicação e a fonte e só então avançar.
- A resposta confirmada não muda, e cliques repetidos não somam pontos.
- O resultado mostra:
  - os acertos;
  - o selo da sala ("quiz concluído" ou "domínio do conteúdo", a partir de 80%);
  - os temas para revisar, com link para as fichas;
  - os botões **Tentar novamente**, **Revisar conteúdo** e **Continuar visita**.
- O quiz abre pelo totem da sala, pelo botão "Quiz desta sala" e pela "Revisão geral" do acervo. A tecla que abre o quiz não escolhe a primeira resposta.
- O quiz em realidade virtual usa as mesmas perguntas e a mesma pontuação.

### Cantinas históricas e carteira educativa

**Implementado**:
- Um balcão em cada sala, perto da entrada, fora das rotas e das passagens.
- A cantina abre pelo balcão (clique, toque, Espaço ou Enter) ou pelo botão "Cantina desta sala", também sem WebGL.
- Cada produto tem:
  - desenho original, sem marcas nem embalagens;
  - descrição e ingredientes;
  - alergênicos conhecidos, com ressalva de que não há dados sobre preparo;
  - contexto, região e tipo de apoio documental;
  - fontes e preço.
- A carteira tem um saldo virtual por sala, na moeda vigente na data de referência da cantina. Não há conversão entre moedas.
- Recompensas valem uma vez por ação, também depois de recarregar a página:
  - conhecer cada presidente da sala;
  - concluir o quiz da sala;
  - acertar cada pergunta pela primeira vez.
- Compra:
  1. Confirmação com produto, quantidade, preço e saldo depois.
  2. Desconto único, mesmo com duplo clique.
  3. Recibo educativo e item no inventário.
  4. Compra sem saldo é bloqueada.
- A linha do tempo monetária mostra as 9 moedas brasileiras, do réis ao Real, conferidas na página do Banco Central.

> O dinheiro é exclusivamente virtual: sem compra com dinheiro real, conversão, saque, transferência, apostas ou recompensas aleatórias. Comprar ou acertar o quiz nunca é necessário para trocar de sala.

**Demonstrativo**:
- Todos os preços são fictícios. Cada produto mostra: "Valor ilustrativo para a atividade educativa; não representa preço histórico comprovado."
- As fontes dos alimentos estão marcadas como "leitura completa pendente". Veja [Cantinas, moedas e passagens](#-cantinas-moedas-e-passagens).

### Passagens entre salas — implementado

- Placas da escada, do elevador e do patamar com o número, o numeral romano (I a VI), o nome e o período da sala de destino, além de setas de ida e volta.
- Luz na cor da era de destino guiando o percurso.
- Painel com "Você está saindo de [período] e entrando em [período]" e um texto curto da transição histórica, baseado nas fichas.
- A escada, o elevador e o menu mostram a mesma informação na tela de transição. Não há penalidade por usar o elevador, e a tela respeita o movimento reduzido.

### Conta e progresso

**Implementado**:
- Visita como convidado sem cadastro.
- Aparência, progresso, resultados de quiz (último, melhor e tentativas) e carteira salvos neste navegador.
- Cada conta conectada usa um registro separado do convidado, para que resultados de pessoas diferentes no mesmo navegador não se misturem.
- Selo de quiz por sala na lista de salas.

**Depende de infraestrutura externa**:
- Cadastro, login e sincronização exigem backend configurado.
- Com backend, a carteira é validada no servidor: o preço vem do cardápio do servidor, o mesmo pedido não desconta duas vezes e o envio do progresso não altera a carteira.

**Com backend (implementado, ver [docs/ranking-e-contas.md](docs/ranking-e-contas.md))**:
- Cadastro com apelido público exclusivo, confirmação e força da senha, aceite dos termos e consentimento opcional e separado para o ranking.
- Login com bloqueio após tentativas excessivas, sessões guardadas só como hash, alteração de senha, saída da conta, exportação e exclusão de dados.
- Perfil de explorador (visitante, estudante ou professor verificado), turmas e área administrativa com permissões verificadas no servidor.

**Demonstrativo**:
- Interface de recuperação de senha, que só é oferecida quando o servidor declara envio de e-mail (nenhum provedor de e-mail está configurado).

### Ranking dos Exploradores da História

- Pontos por conhecer presidentes, concluir quizzes, acertar questões na primeira tentativa, explorar salas, concluir missões e finalizar as seis salas. Cada recompensa conta uma vez.
- Cinco níveis (de Iniciante da História a Mestre da História Brasileira), dez medalhas, seis missões, diário de descobertas e passaporte histórico (🏆 no menu e no HUD).
- **Sem backend**: pontuação local e demonstrativa, identificada como tal, sem ranking público.
- **Com backend**: ranking geral, semanal, mensal e por sala, calculado e validado no servidor. Participação opcional e só pelo apelido.
- Regras, limites e testes em [docs/ranking-e-contas.md](docs/ranking-e-contas.md).

### Guias históricos das salas

- Um personagem 3D translúcido por sala (tipógrafo, professora normalista, operária têxtil, candango, jornalista de redação, mesária), apresentado como **perfil social da época, não pessoa histórica**.
- Seis perguntas por guia, com cada trecho rotulado como fato documentado, simplificação pedagógica, dramatização educativa ou ambientação do museu, e com as fontes listadas.
- Abre pela cena (aproxime-se e interaja) ou pelo botão **Guia desta sala**. Tem narração por voz sintética com legenda e respeita a preferência por movimento reduzido.
- Fontes, posição na sala, testes e limites em [docs/guias-historicos.md](docs/guias-historicos.md).

A publicação estática do frontend não ativa automaticamente esses serviços.

### Objetos, missões, visitas guiadas e configurações (0.16.0)

- **Objetos históricos**: 13 vitrines, duas por sala e três na Sala 02, com documentos, cédulas, mapa, planta, máquina de escrever e carta. Todas são **recriações ilustrativas**, com data, contexto, pergunta para pensar e fonte oficial. Também abrem pelo botão "Objetos desta sala", sem caminhar.
- **Missões de investigação**: uma por sala, oferecidas pelo guia em "Você tem alguma missão para mim?". O progresso é retomável, a missão não exige a cantina e termina com um retorno educativo.
- **Passaporte e diário**: carimbos por sala, personagens, objetos e investigações. O diário reúne descobertas e recomendações, com atalhos para fichas, objetos e guias.
- **Visitas guiadas**: rápida (cerca de 5 min), intermediária (cerca de 15 min) e aprofundada (cerca de 30 min), com pausar, pular, voltar, retomar e encerrar. As durações são estimadas pelo tempo de leitura.
- **HUD**: salas, passaporte, visitas, diário, inventário, ranking, áudio, configurações e ajuda, em modo completo ou simplificado.
- **Configurações**: tamanho do texto, contraste reforçado, movimento, transição curta ou completa (com "Pular transição"), áudio, legendas e medidor de FPS.
- Detalhes, medições e limitações em [docs/evolucao-0.16-2026-12.md](docs/evolucao-0.16-2026-12.md).

### Inventário, guarda-volumes, fichas ampliadas e página de história (0.17.0)

- **Correção:** as fichas dos objetos históricos voltaram a abrir na sala 3D por Espaço, Enter, E, botão de interação, toque, clique e controle (o museu não repassava o callback da cena). Um teste impede que isso se repita.
- **Inventário Histórico Interativo** (🎒 no HUD, na descrição da sala e na cantina): alimentos e bebidas, objetos, documentos e reproduções, moedas, lembranças, conquistas e itens equipados, com filtros por categoria, sala e nome, prévia 3D girável e as ações Examinar, Segurar e Guardar. Os itens vêm do que o visitante já conquistou (cantina, objetos examinados, guias, quizzes, missões, conquistas); repetir uma ação não duplica recompensas. As peças originais ficam nas vitrines: o visitante recebe reproduções digitais.
- **Segurar e guardar** com animação do braço, item na mão em terceira e primeira pessoa, destino bolso ou mochila; mais curta no Leve 3D, sem animação com movimento reduzido, indicador de texto no 2D.
- **Guarda-volumes** na entrada da Sala 01: deixar e retirar itens, com animação até o compartimento e quantidades conservadas.
- **Ficha do objeto ampliada:** peça em 3D para girar, "Por que importa" (leitura do museu, rotulada), narração pela voz do navegador e registro no diário e no inventário.
- **[História da Presidência do Brasil](dist/historia.html):** seis períodos, linha do tempo, 36 presidentes com retrato e crédito, busca, filtro, links para as salas e fichas, narração e referências. Funciona sem WebGL.
- **ElevenLabs:** pendente. A chave cadastrada no ambiente não tem permissão de leitura de créditos, vozes nem síntese; nenhum áudio foi gerado e nenhum é anunciado como disponível.
- Arquitetura, verificação, limitações e autoavaliação em [docs/interatividade-acervo-2026-12.md](docs/interatividade-acervo-2026-12.md).

### HUD, transições por época e nova vitrine (0.18.0)

- **HUD**: rótulos visíveis, painéis Menu e Salas com × de 44 px no topo, retorno do foco e barra numa linha de 320 a 1920 px.
- **Transições**: o cartão entre salas tem cor, faixas e ambientação próprias de cada época. Continua com "Pular transição" e respeita o movimento reduzido.
- **Nova vitrine na Sala 02**: "Cartas falsas na campanha de Artur Bernardes", recriação de um envelope vazio, com fatos tirados da ficha do presidente.
- **Correções**: a oferta automática de modo leve não fecha mais a janela aberta; o foco volta ao botão Menu no celular; o Inventário não rola para o lado; contrastes e nomes acessíveis foram ajustados.
- Análise dos 18 itens do pedido de evolução, verificação nas 8 larguras, limitações e autoavaliação em [docs/evolucao-0.18-2026-12.md](docs/evolucao-0.18-2026-12.md).

## 🗺️ Salas históricas

| Sala | Período | Registros | Cantina: data de referência | Moeda da cantina |
|---|---|---:|---|---|
| 1 | República da Espada (1889–1894) | 2 | 24/02/1891 | Real, plural réis (ex.: 2$000) |
| 2 | República Oligárquica (1894–1930) | 11 | 07/09/1922 | Real, plural réis |
| 3 | Era Vargas e transição (1930–1946) | 2 | junho de 1944 | Cruzeiro (Cr$), desde 01/11/1942 |
| 4 | República de 1946 (1946–1964) | 8 | 21/04/1960 | Cruzeiro (Cr$) |
| 5 | Ditadura militar (1964–1985) | 5 | junho de 1968 | Cruzeiro Novo (NCr$) |
| 6 | Nova República (1985–atualidade) | 8 | 01/07/1995 | Real (R$) |
| **Total** | | **36** | | |

Vargas e Mazzilli possuem relações com mais de um contexto histórico, sem duplicação de seus registros.

Juntas governativas, eleitos não empossados e outros casos especiais são contextualizados separadamente.

As seis salas não correspondem a seis moedas: só a Nova República passou por cinco (cruzeiro, cruzado, cruzado novo, cruzeiro real e Real).

## 🥤 Cantinas, moedas e passagens

| Sala | Bebidas | Doces | Fontes principais |
|---|---|---|---|
| 1 | café coado; chá de erva-mate (consumo no Sul) | doces de ovos; goiabada | Rev. História Comparada (UFRJ); Pesquisa FAPESP; Prefeitura de Curitiba; Algranti (2005); Mangut (UFRJ); Agência FAPESP |
| 2 | café coado; refrigerante de guaraná (lançado em SP em 1921) | sorvete de frutas; cocada | Camargo (UNESP); verbete sobre o lançamento de 1921; Rev. Espaço Acadêmico (UEM); Monteleone; Fundaj |
| 3 | café coado; refrigerante de guaraná | goiabada; cocada | as mesmas, por continuidade |
| 4 | café coado; mate gelado de praia (Rio, anos 1950) | sorvete de frutas; cocada | Geografia em Atos (UNESP); Rio Memórias |
| 5 | café coado; mate gelado; refrigerante de guaraná | pudim de leite condensado; goiabada | leite condensado fabricado no Brasil desde 1921 (O Povo) |
| 6 | café coado; mate gelado; açaí em polpa (Rio, anos 1990) | brigadeiro; cocada | Guimarães (NAEA/UFPA, 1998); Aedos (UFRGS) |

- **Moedas**: fonte é a página de reformas monetárias do Banco Central do Brasil e o glossário de unidades monetárias do Senado, ambos lidos na íntegra.
- **Preços**: todos **ilustrativos**. Nenhum preço histórico foi documentado nesta versão.
- **Apoio de cada produto**: indicado como "presença documentada", "ingrediente documentado; preparo sem data precisa" ou "tradição de longa data".
- **Escolhas de conteúdo**:
  - só bebidas sem álcool;
  - nenhum presidente associado ao consumo de produtos;
  - nenhum produto aparece antes da data em que a fonte o sustenta.
- **Excluídos por falta de fonte**: o brigadeiro antes de 1995, porque a origem em 1945 é narrativa tradicional sem documentação firme, e a garapa em 1891, porque a única fonte encontrada é de 1944.

**Pendências de revisão documental**:
- **Fontes dos alimentos**: foram localizadas por busca e precisam de leitura completa.
- **Guaraná**: conferir o anúncio de lançamento no Correio Paulistano de 18/08/1921, na Hemeroteca Digital.
- **Erva-mate**: confirmar o consumo da bebida em 1891, não só a indústria ervateira.
- **Pudim de leite condensado**: documentar a popularização da receita.
- **Cruzeiro novo**: registrar a divergência sobre a equivalência (o Banco Central diz Cr$ 1.000; o Senado diz 100).
- **Preços históricos**: procurá-los em anúncios da época antes de marcar algum como documentado.

## 🚀 Executar localmente

### Requisitos

- Git para clonar o repositório.
- Python 3 para servir o frontend.
- Navegador com JavaScript.
- WebGL para acessar a cena 3D; sem WebGL, o conteúdo em texto continua disponível.
- Node.js 18 ou mais recente, com ES Modules, `fetch` e `node:test`, para backend e testes.

### 1. Clonar

```bash
git clone https://github.com/Jasmineggril/Galeria-Presidencial---3D.git
```

```bash
cd Galeria-Presidencial---3D
```

### 2. Iniciar o frontend

```bash
python -m http.server 8000 --directory dist
```

Se o comando Python do sistema for `python3`:

```bash
python3 -m http.server 8000 --directory dist
```

Acessar:

```text
http://localhost:8000
```

Também é possível usar `iniciar.sh` (Linux e macOS) ou `iniciar_windows.bat` (Windows).

Não abrir `index.html` diretamente com `file://`, pois a aplicação utiliza módulos JavaScript e carregamento de arquivos por HTTP.

O frontend utiliza dependências distribuídas no projeto e não exige `npm install`.

## 🔌 Backend opcional

Em outro terminal, na raiz do projeto:

```bash
npm run backend
```

A porta padrão é:

```text
http://localhost:8787
```

Para desenvolvimento local, indique a API ao abrir:

```text
http://localhost:8000/?backend=http://localhost:8787
```

### Variáveis principais

| Variável | Finalidade |
|---|---|
| `PORT` | Porta da API |
| `GP_DATA_FILE` | Caminho do arquivo de persistência local |
| `GP_ALLOWED_ORIGINS` | Origens autorizadas para CORS |
| `GP_SESSION_TTL_HOURS` | Validade da sessão (padrão 168 h) |
| `GP_RATE_SIGNUP` / `GP_RATE_SIGNIN` | Limites por minuto e por IP para cadastro e login |

Consulte `docs/env.example` e o código do servidor para a configuração vigente.

### Rotas da carteira

Todas exigem login:

| Rota | Finalidade |
|---|---|
| `GET /wallet` | Consultar saldos, compras e inventário |
| `POST /wallet/reward` | Creditar recompensa (`rewardId`), uma vez por ID |
| `POST /wallet/purchase` | Comprar (`itemId`, `quantity`, `requestId`) |
| `POST /wallet/hold` | Escolher o item que o personagem segura |

O servidor usa as mesmas regras do site (`dist/wallet.js`) e grava dentro de uma trava de escrita. Preço e saldo enviados pelo cliente são ignorados, e um `requestId` repetido não desconta de novo. O servidor não comprova a ação que gera cada recompensa: só garante que ela vale uma vez e com valor fixo.

### Provisionar administrador

Depois de cadastrar o usuário, interrompa o servidor local e execute:

```bash
node server/server.js --promote email-do-administrador@exemplo.com
```

Reinicie o backend:

```bash
npm run backend
```

A promoção deve ser executada apenas pelo responsável pelo ambiente.

### Limites do backend local

- A persistência em JSON é destinada ao protótipo local.
- Não utilizar disco efêmero de hospedagem serverless como banco permanente.
- Produção exige infraestrutura persistente e configuração adequada.
- A recuperação de senha depende de serviço de envio de e-mail.
- Não habilitar a recuperação como disponível sem configurar e validar o fluxo completo.
- Nunca publicar arquivos de dados, senhas ou chaves.

## 📲 Compartilhar o museu

A página inicial tem a seção **Compartilhar museu**, com um atalho no topo:
- QR Code para `https://galeriapresidencial3d.vercel.app/`, com a legenda "Escaneie e explore a Galeria Presidencial 3D";
- botão **Compartilhar museu**, que usa o compartilhamento do aparelho e, sem ele, copia o endereço;
- botão **Copiar endereço**;
- download do QR Code em PNG (984 × 984 px) e em SVG.

O QR Code é um arquivo estático em `dist/assets/qr/`. Ele é gerado por um codificador próprio, sem dependências e sem serviço externo:

```bash
node scripts/gen-qrcode.mjs
```

A leitura é conferida com OpenCV em `tests/qr_decode_test.py`: imagem girada, foto inclinada, ruído, baixo contraste, desfoque, dano no centro e tamanho de 120 px.

> O QR Code leva ao site da Vercel. O endereço público é publicado a partir da branch `main`, sincronizada com o GitHub; a última promoção em produção foi verificada em 13/12/2026 e serve a versão atual do repositório.

## 🎮 Controles

### Computador

| Controle | Ação |
|---|---|
| WASD | Caminhar |
| Setas para cima/baixo | Avançar/recuar |
| Setas para esquerda/direita | Girar a câmera |
| Arrastar com o mouse | Olhar ao redor |
| Roda do mouse ou + / − | Aproximar/afastar |
| Espaço / Enter / E | Interagir com o alvo em destaque (busto, porta, banco, totem de quiz ou cantina) |
| C | Alternar câmera |
| Z / X | Girar o busto selecionado |
| Clique no chão na visão elevada | Caminhar até o ponto |
| Clique em busto, placa, totem ou balcão | Interagir diretamente |

Perto de um banco, a interação permite sentar. Caminhar ou interagir novamente permite levantar.

### Celular e tablet

- Joystick virtual para movimento.
- Arrastar na cena para controlar a câmera, ao mesmo tempo que o joystick.
- Pinça para aproximação.
- Botão de interação, que mostra a ação disponível, como "Conhecer presidente", "Iniciar quiz" ou "Ver cardápio da época".
- Botão de troca de câmera.
- Acesso às peças pelos controles de navegação.

### Controle de videogame

Em controles com mapeamento padrão:

| Controle | Ação |
|---|---|
| Analógico esquerdo | Caminhar |
| Analógico direito | Câmera |
| A | Interagir/confirmar |
| B | Voltar/fechar |
| Y | Alternar câmera |
| X ou Start | Ajuda |
| LB / RB | Peça anterior/seguinte |
| LT / RT | Aproximar/afastar |

O suporte depende do navegador e do dispositivo.

## 📱 Telas e responsividade

- **Computador**: lista de salas à esquerda e galeria ao lado.
- **Tablet e celular**: as salas viram uma faixa horizontal, e o menu do topo ganha rolagem própria, sem rolagem lateral da página.
- **Celular deitado**: a galeria ocupa a altura da tela e os controles ficam compactos.
- **Janelas**: ficam sempre dentro da tela, de 320 px até monitores ultrawide, e rolam por dentro. No computador e no tablet, aparecem centralizadas na tela, e não no canvas 3D. No celular em pé, abrem como painel inferior. Todas começam por um cabeçalho fixo com o nome da janela e o × ("Fechar janela", 44 × 44 px), que continua visível durante a rolagem. O fundo da página não rola com uma janela aberta. Só uma janela fica aberta por vez, Esc fecha, e o foco volta ao botão que a abriu (ou à cena, quando a janela foi aberta por um objeto 3D). Detalhes em [`docs/melhorias-interface-2026-12.md`](docs/melhorias-interface-2026-12.md).
- **HUD**: cada atalho mostra ícone e nome por escrito (Salas, Passaporte, Visitas, Diário, Inventário, Ranking, Silenciar, Ajustes, Ajuda, Menu). Quando a barra não cabe numa linha, ou no modo simplificado, os atalhos secundários passam para o painel "Menu do museu"; no celular ficam só Salas, Ajuda e Menu. Os painéis Menu, Salas e Ajuda têm título e botão × de 44 px fixo no topo, fecham com Esc e devolvem o foco ao botão que os abriu. O joystick fica embaixo à esquerda e as ações embaixo à direita.
- **Toque**: os botões têm pelo menos 44 × 44 px, inclusive em telas de 320 px, e as áreas seguras de telas com recorte são respeitadas.
- **Cena**: câmera e renderização se ajustam ao redimensionar, girar o aparelho ou abrir o teclado virtual.
- **TV e telas grandes**: interface maior e foco mais visível. O aumento depende da largura e da altura, então um ultrawide de 2560 × 1080 não recebe a escala de 4K.

## ♿ Acessibilidade

- Acervo, quizzes e cantinas acessíveis sem caminhada.
- Alternativa em texto sem WebGL.
- Navegação por teclado.
- Foco visível.
- Roteiros escritos.
- Controles de áudio.
- Preferência por movimento reduzido.
- Elevador como alternativa à escada, com a mesma informação histórica.
- Salas reconhecíveis por texto e numeral, não só por cor.
- Ajustes de qualidade gráfica.

Esses recursos não equivalem a uma certificação de conformidade. A acessibilidade precisa de avaliação contínua.

## 📁 Organização do projeto

| Caminho | Responsabilidade |
|---|---|
| `dist/index.html` | Entrada e estrutura da interface |
| `dist/museum.js` | Integração da experiência |
| `dist/museum.css`, `dist/style.css` | Estilos e responsividade |
| `dist/catalog.js` | Acervo, salas e roteiros |
| `dist/quiz-bank.js` | Banco de 60 questões, temas e sorteio das partidas |
| `dist/model.js` | Regras do quiz: resposta única, avanço e pontuação |
| `dist/quiz-ui.js` | Interface do quiz |
| `dist/history-data.js` | Moedas, períodos, produtos, cardápios, transições e fontes |
| `dist/wallet.js` | Regras da carteira: recompensas, compras, inventário e formatação exata |
| `dist/wallet-store.js` | Armazenamento da carteira (neste dispositivo ou no servidor) |
| `dist/canteen-ui.js` | Interface da cantina |
| `dist/collectibles.js` | Regras do inventário: itens, posse derivada, segurar, guardar, guarda-volumes |
| `dist/collection-store.js` | Armazenamento do item na mão e do guarda-volumes |
| `dist/inventory-ui.js` | Interface do inventário e do guarda-volumes |
| `dist/held-pose.js`, `dist/held-models.js` | Poses da mão e modelos dos itens seguráveis |
| `dist/model-preview.js` | Prévia 3D girável (inventário e ficha do objeto) |
| `dist/historia.html`, `dist/historia.js`, `dist/presidency-history.js` | Página "História da Presidência do Brasil" |
| `dist/scene.js` | Construção e interação da cena |
| `dist/world.js` | Planta, colisões, escadas, caminhos e alvo selecionado |
| `dist/camera-rig.js` | Modos e limites das câmeras |
| `dist/input.js` | Entradas de movimento e regras das teclas de interação |
| `dist/gamepad.js` | Controle de videogame |
| `dist/avatar.js` | Opções e persistência da aparência |
| `dist/avatar-model.js` | Montagem do personagem 3D |
| `dist/bust-sculpt.js` | Bustos procedurais atuais |
| `dist/bustos-referencias/` | Conceitos visuais 2D (pranchas em WebP) |
| `dist/assets/` | Retratos, prévias, áudios e créditos |
| `dist/account.js` | Integração de contas |
| `dist/progress.js` | Progresso da visita, separado por convidado ou conta |
| `dist/admin.html` | Interface administrativa |
| `server/server.js` | API opcional |
| `tests/` | Testes automatizados |
| `scripts/` | Utilitários de desenvolvimento |
| `docs/` | Documentação complementar, roteiros de narração, dados públicos e capturas de tela |

`dist/content.js` e `dist/app.js` são a primeira versão, com cinco peças, mantida como referência e não usada pelo `index.html`.

## 🧪 Testes

Executar:

```bash
npm test
```

Verificar sintaxe e executar a suíte:

```bash
npm run check
```

Executar os testes de integração do backend:

```bash
node --test tests/backend.integration.test.js
```

Na última execução, em 16/12/2026, `npm run check` passou os **238 testes** (18 deles de integração do backend), e `python -m unittest tests/eleven_alignment_test.py tests/qr_decode_test.py` passou os 5 testes em Python (com OpenCV instalado). A cobertura inclui:
- catálogo, narração, modelos, movimento, câmeras, avatar e backend;
- inventário: itens sem duplicação, segurar e guardar, conservação no guarda-volumes, estado corrigido, posição da mão e animações por modo;
- callbacks da cena fornecidos pelo museu (fichas dos objetos);
- página de história: períodos, 36 presidentes com crédito, trechos com base, busca, filtro e acessibilidade;
- quizzes: estrutura das 60 questões, apoio nas fichas, sorteio, embaralhamento e pontuação;
- interação: teclas, alcance, campos de texto e trava contra acionamento duplo;
- janelas: posição, tamanho em telas grandes, cabeçalho com botão de fechar, rodapé fixo e avisos acima das janelas;
- HUD: painel de ajuda, menu "Mais opções", alvos de toque e retorno do foco;
- QR Code: padrões fixos, SVG e PNG iguais ao codificador e leitura com OpenCV;
- camadas da interface: um modal por vez, um painel por área, ordem do Esc, bloqueio da cena e avisos;
- progresso e isolamento entre contas;
- moedas e cardápios: coerência entre data, moeda, produto e fonte, e preços marcados como ilustrativos;
- carteira: compras, saldo, duplicidade e recompensas, também no servidor;
- rotas livres até bustos, totens, cantinas e portas;
- ranking e contas: pontuação, duplicidade, empates, períodos, privacidade, sessões, bloqueio, permissões de professor e de administrador, LGPD (ver [docs/ranking-e-contas.md](docs/ranking-e-contas.md));
- guias históricos: base de cada fato no acervo ou em documento oficial, aviso de personagem educativa, presidentes e contagens iguais ao acervo, posição livre e rotas preservadas (ver [docs/guias-historicos.md](docs/guias-historicos.md));
- objetos, missões e visitas: evidência literal e fonte oficial de cada fato, vitrines fora das rotas, progresso e pontos únicos das missões, durações e controles das visitas, configurações e medidor de FPS (ver [docs/evolucao-0.16-2026-12.md](docs/evolucao-0.16-2026-12.md)).

A quantidade de testes deve ser consultada na saída da execução atual.

Também houve verificação no navegador por **emulação** (Chromium automatizado, sem GPU, com tela e toque simulados), em computador, celular em pé e deitado, tablet e modo sem WebGL. **Não houve teste em aparelho físico nem em headset.** As capturas estão em `docs/capturas/`.

Testes automatizados não comprovam, isoladamente:
- fidelidade facial;
- qualidade audível das vozes;
- desempenho em aparelhos físicos;
- conforto da câmera;
- compatibilidade com todos os navegadores;
- usabilidade em headset;
- validade histórica dos cardápios (passar nos testes de dados não substitui a revisão documental).

## 📚 Fontes, imagens e licenças

As referências históricas são apresentadas nas fichas, no quiz, nas cantinas e nos módulos de conteúdo.

Consulte:
- `dist/assets/credits.json`.
- `dist/assets/source-audit.json`.
- `dist/public-data.js`.
- `docs/DADOS_PUBLICOS.md`.
- Fontes individuais do catálogo.
- Fontes das cantinas e moedas em `dist/history-data.js`.

Preserve autoria, licença e atribuição de cada recurso. Estar disponível na internet não significa autorização irrestrita de reutilização.

As imagens conceituais de bustos:
- Foram geradas por IA.
- Não são documentos históricos.
- Não são modelos 3D.
- Não são texturas faciais prontas.
- Não possuem semelhança facial validada.

As ilustrações dos produtos das cantinas, os bustos e o personagem são originais, produzidos por código.

A licença de uma biblioteca ou imagem não deve ser interpretada como licença automática de todo o projeto. A-Frame e Three.js são distribuídos sob a licença MIT (`dist/vendor/AFRAME-LICENSE.txt`).

## ⚠️ Limitações atuais

- Bustos estilizados e provisórios.
- Revisão individual de parte dos rostos pendente.
- Narração ElevenLabs ainda não cobre todos os presidentes; a geração está bloqueada pelas permissões da chave (ver docs/interatividade-acervo-2026-12.md).
- Animações de segurar e guardar verificadas com renderização por software; faltam celulares, controle e headset físicos.
- Sem sincronização labial precisa de fonemas.
- Preços das cantinas ilustrativos e fontes dos alimentos com leitura completa pendente.
- Questões do quiz e textos das passagens dependem das fichas e ainda precisam de revisão acadêmica.
- Recuperação por e-mail depende de infraestrutura.
- Administração possui recursos demonstrativos.
- Persistência local não equivale a sincronização entre dispositivos.
- Compatibilidade e desempenho precisam de testes em celulares, tablets e headsets físicos.
- Revisão acadêmica final do conteúdo permanece necessária.

## 🧭 Próximas melhorias

- Revisão documental das fontes das cantinas e busca de preços históricos em anúncios da época.
- Revisão acadêmica das 60 questões e dos textos de transição.
- Melhoria da semelhança e dos materiais dos bustos.
- Conclusão das narrações (17 presidentes, objetos, guias e períodos), após liberar as permissões da chave ElevenLabs.
- Curiosidades verificáveis nas fichas dos objetos e novas fontes (TSE, IBGE, Câmara, Senado, Hemeroteca, FGV CPDOC) na página de história.
- Backend persistente de produção.
- Recuperação de senha por e-mail.
- Avaliação com visitantes e dispositivos físicos.

## 🤝 Contribuição

Antes de contribuir:

1. Leia a documentação e as instruções do repositório.
2. Preserve IDs e associações do acervo, das questões e dos cardápios.
3. Verifique fontes de conteúdos novos; marque valores fictícios como ilustrativos.
4. Não adicione segredos ou dados pessoais.
5. Execute os testes pertinentes.
6. Descreva alterações, validação e limitações no pull request.

---

**Galeria Presidencial 3D**  
História, tecnologia e aprendizagem em uma experiência interativa.
