# Galeria Presidencial — Museu da República

Protótipo educativo em A-Frame 1.7.0 e JavaScript. Versão do pacote: 0.10.0.
UnDF · Projeto Aplicado V — Gestão e Produção · 2026.2
Professora Cíntia da Costa Souza.
Equipe: Jasmine de Sá Araujo, Francisco Daniel Bento dos Santos e Estevão Souza Araújo.

Publicação: https://galeriapresidencial3d.vercel.app (cada envio para `main` é publicado pelo Vercel a partir de `dist/`).

## Executar

Não abra o HTML diretamente com file://. Na pasta do projeto execute:

```sh
python -m http.server 8000 --directory dist
```

Abra http://localhost:8000. Ou use iniciar_windows.bat/iniciar.sh. Não há dependências para visitar o aplicativo. Node.js é necessário somente para os testes (`npm test` ou `npm run check`) e para o backend opcional.

## O que há nesta versão

- **Acervo**: 36 registros únicos de presidentes individuais, incluindo interinos; mandatos repetidos ficam na mesma ficha. Substituições ocasionais em viagens, membros de juntas e eleitos não empossados não são contados como presidentes adicionais.
- **Seis salas conectadas por níveis**: Entrada → Sala 1 → descida → Sala 2 → … → Sala 6. No fundo de cada sala há uma porta com escada real (seis degraus, com colisão) até um patamar, onde a porta da sala seguinte é aberta por interação. Há elevador acessível (transição direta) ao lado da escada, porta de retorno à sala anterior (chega-se ao patamar e sobe-se a escada), menu de acesso direto às seis salas e botão ⌂ de volta à entrada. Só a sala atual é montada; a seguinte é preparada quando o visitante chega à escada. A troca entre salas é apresentada como carregamento ("Descendo para o próximo nível"), sem fingir uma escada contínua entre ambientes que não existem ao mesmo tempo.
- **Identidade de museu**: verde-escuro, pedra creme e latão, luz quente sobre as peças, piso, paredes, portas e sinalização (sala, período, direção, mapa do percurso). Cada era tem detalhes próprios: pilastras (Espada), arcos e friso (Oligárquica), art déco (Vargas), faixa de azulejos geométrica (1946), concreto sóbrio e luz mais fria (Ditadura), painéis de vidro (Nova República).
- **Estações**: cada presidente tem uma composição única — busto 3D como peça principal, pedestal de pedra com faixa de latão, placa com nome e período e anel de destaque ao se aproximar. A fotografia histórica, com créditos, fica na ficha. O conceito 2D gerado por IA fica em uma "área de desenvolvimento" recolhida na ficha, identificado como conceito 2D; não aparece na sala.
- **Bustos v2** (`dist/bust-sculpt.js`): geometria procedural com formato de rosto, mandíbula, nariz, sobrancelha, orelhas, cabelo (penteado lateral, para trás, ondulado, calvície, bob), barba (cheia, em ponta, aparada, cavanhaque), bigodes, óculos e trajes (farda com dragonas e medalhas, colarinho de época com gravata-borboleta, terno, terno moderno, blazer). Bronze com reflexos de ambiente; malhas unidas por material para manter poucas chamadas de desenho. Os perfis vêm de revisão visual grosseira das fotografias públicas: são estilizados e provisórios, sem fidelidade facial garantida. Deodoro e Floriano (Sala 1) foram o piloto com revisão manual mais detalhada; os outros 34 usam o mesmo processo e aguardam revisão individual. Os GLB e prévias anteriores continuam em `dist/assets/busts/` e `dist/assets/studies/`.
- **Personagem do visitante** (`dist/avatar-model.js`): estilo próprio, com cabeça, tronco, braços com cotovelo, pernas com joelho, pés, rosto, cabelo visível, roupas com formas distintas (blazer, camisa, moletom, vestido, casaco longo, macacão, camiseta), calçados, acessórios (óculos, chapéu, boné, cachecol, mochila, fones), animação parada e de caminhada e rotação na direção do movimento. Personalização de nome, tom de pele, penteado e cor, roupa e cor, calçado e acessório, sem restrição por gênero. A prévia 3D e o personagem da sala usam a mesma função de montagem.
- **Três câmeras**: primeira pessoa (avatar oculto), terceira pessoa (sobre o ombro, sem atravessar paredes nem teto) e visão elevada (sala em corte, com clique no chão para caminhar até o ponto, contornando pedestais). A troca mantém a posição, zoom e inclinação são limitados e a câmera é independente do avatar.
- **Narração**: 19 MP3 ElevenLabs (voz Paulo — Eleven v4, dramatização educativa) e síntese do navegador para os demais. Uma narração por vez; para ao fechar a ficha, trocar de presidente ou de sala.
- **Quizzes**: três perguntas por sala e revisão geral com seis.
- **Acesso sem caminhada**: busca, filtro, linha do tempo, fichas, fontes e quiz funcionam fora da sala 3D; há alternativa em texto sem WebGL.
- **Conta e perfil**: tela com abas Convidado, Entrar, Criar conta, Recuperar senha e Perfil, com rótulos, validação, mostrar/ocultar senha, estado de carregamento e mensagens claras. Sem servidor configurado (caso da publicação no Vercel) os formulários aparecem desativados com explicação e a visita segue como convidado. A recuperação só é anunciada quando o servidor declara envio de e-mail (`passwordRecovery: true`); o backend local ainda não envia e-mails e informa isso.

## Controles

**Computador**: WASD caminham; ↑/↓ andam; ←/→ giram a câmera; arraste com o mouse para olhar; roda do mouse ou +/− aproximam; **E** interage com a peça ou porta mais próxima (Enter também, com foco na sala); **C** troca a câmera; Z/X giram o busto selecionado. Na visão elevada, clique no chão para caminhar. Clique em um busto ou placa abre a ficha diretamente. Perto de um banco, **E** faz o personagem sentar (de frente para os bustos daquele lado); andar ou **E** de novo levanta. Na visão elevada, clicar no banco leva o personagem até ele.

**Na ficha**: o busto 3D aparece acima dos botões Girar e Frente e gira na hora (também arrastando ou com ←/→ quando o busto tem foco); se a peça está na sala atual, o busto da sala gira junto.

**Celular/tablet**: joystick virtual à esquerda; arraste em qualquer outro ponto da sala para girar a câmera (dois dedos ao mesmo tempo funcionam: um no joystick, outro na tela); pinça aproxima; botão **E** grande à direita, junto ao polegar, e botão de câmera ao lado. As setas ← → no alto levam direto à peça anterior/seguinte.

**Controle de video game** (Gamepad API, mapeamento padrão — Xbox, PlayStation e similares conectados ao computador, console com navegador ou TV): analógico esquerdo caminha, direito gira a câmera; **A** interage; **B** volta/fecha; **Y** troca a câmera; **X** ou Start mostram os controles; LB/RB vão à peça anterior/seguinte; LT/RT aproximam/afastam; Select alterna a tela cheia. Em fichas e menus, direcional ou analógico move o foco e A confirma.

**Controle remoto de TV**: setas andam e giram, OK (Enter) interage com a sala em foco; nas janelas, setas movem o foco entre os botões e Voltar fecha.

**Telas**: em tablets e celulares as salas viram uma faixa horizontal e a galeria ocupa a largura toda; com o celular deitado, a galeria ocupa a tela inteira com controles compactos; em TVs e telas grandes (a partir de 1600 px) a interface fica maior e o foco mais visível; áreas seguras de aparelhos com recorte são respeitadas.

Os controles pausam ao abrir fichas, conta, personalização e menus; não movem o personagem ao digitar; são limpos ao perder foco ou cancelar o toque; e não rolam a página. Em WebXR, use controles com raio ou seleção por olhar.

## Acessibilidade e desempenho

Acervo completo sem caminhada; texto sem WebGL; foco visível e navegação por teclado; placas de alto contraste; `prefers-reduced-motion` reduz transições, balanço da caminhada e animação da porta; elevador como rota alternativa à escada; qualidade gráfica Alta/Baixa (densidade de pixels e luzes extras), com Baixa por padrão em telas de toque; carregamento por sala com descarte de texturas, materiais e bustos de salas distantes.

## Arquivos

- `dist/index.html`, `museum.css`, `museum.js`: interface, conta, personalização, controles e integração.
- `dist/scene.js`: sala ativa, estações, portas, escada, elevador, avatar, câmeras e painéis XR.
- `dist/world.js`: planta das salas, áreas caminháveis, degraus, colisão, busca de caminho e interação por proximidade (puro, testado).
- `dist/camera-rig.js`: os três modos de câmera e a colisão da câmera (puro, testado).
- `dist/input.js`: teclado, joystick, pausa e suavização do movimento (puro, testado).
- `dist/avatar.js` e `dist/avatar-model.js`: dados, persistência e modelo 3D do personagem.
- `dist/bust-sculpt.js`: bustos v2 e perfis por presidente. `dist/busts.js` e `catalog-busts.js` permanecem para os GLB anteriores.
- `dist/forms.js`: validação dos formulários de conta.
- `dist/gamepad.js`: leitura do controle de video game, zona morta, repetição e navegação por foco (puro, testado).
- `dist/catalog.js`: 36 biografias, roteiros, fontes, salas, casos especiais e quizzes (corte histórico 02/11/2026).
- `dist/assets/`: retratos com créditos, GLB anteriores, prévias, áudios e manifesto.
- `docs/capturas/`: imagens reais da implementação, renderizadas no navegador.
- `tests/`: quiz, catálogo, modelos, narração, backend, planta/colisão/escada/caminhos, câmeras/entrada, personagem/bustos/formulários.

`content.js` e `app.js` são a versão inicial de cinco peças, preservada como referência.

## Testes e verificação

`npm run check` verifica a sintaxe e executa 57 testes (34 anteriores e 23 novos, incluindo bancos em todas as salas e controle de video game). Os novos cobrem: estações sem sobreposição e corredor livre; portas de cada sala; escada fechada bloqueando e aberta descendo degrau a degrau sem cair; colisão com paredes e pedestais; caminho contornando pedestal e respeitando porta fechada; interação por proximidade; chegadas seguras; ciclo e limites das câmeras; terceira pessoa sem atravessar parede/teto; movimento relativo à câmera; teclado, joystick, pausa e limpeza; não mover ao digitar; aceleração; peças do personagem; persistência do convidado; 36 perfis de busto distintos; validação dos formulários.

Verificação no navegador integrado (desktop emulado e celular emulado 375×812; **não houve teste em aparelho físico nem headset**): entrar como convidado; personalizar e confirmar a mesma aparência na sala; caminhar nos três modos; contornar o pedestal de Floriano pela visão elevada; abrir a ficha, reproduzir, pausar, continuar e parar o MP3 ElevenLabs de Lula; fechar a ficha e retomar a caminhada; abrir a porta, descer a escada até o patamar e entrar na Sala 2; voltar ao patamar da Sala 1 e subir; elevador da Sala 2 para a Sala 3; porta final da Sala 6; recarregar e recuperar aparência e progresso; joystick por toque emulado; memória estável em dois ciclos pelas seis salas. Parte da verificação rodou com o laço de animação acionado manualmente porque o painel do navegador estava em segundo plano.

## Limitações

- Bustos estilizados e provisórios; 34 de 36 aguardam revisão individual com comparação às fotografias.
- Sem sincronização labial de fonemas; 17 presidentes usam a voz do navegador.
- Conforto, legibilidade e FPS ainda precisam de teste em celulares, tablets e headsets reais.
- O backend local grava em arquivo e não serve para o Vercel; contas na publicação exigem um provedor com banco de dados. O envio de e-mail de recuperação não está implementado.
- Revisão acadêmica final dos roteiros pendente.

## Créditos

Esculturas, personagem e ilustração vetorial originais, produzidos por código, sem modelos ou texturas externas. Não são digitalizações nem retratos oficiais. As 36 fotografias têm licença individual (domínio público, CC BY ou CC BY-SA) conforme `dist/assets/credits.json`. A-Frame/Three.js: licença MIT distribuída com a biblioteca. Fontes históricas no catálogo; dados públicos em `dist/DADOS_PUBLICOS.md` e `dist/public-data.js`.

## Narrações ElevenLabs e piloto do Lula

19 gravações finais estão em `dist/assets/audio/` e no manifesto; os outros 17 roteiros estão em `scripts/narracoes-pendentes.json`. Sem marcações temporais exportadas, o roteiro aparece completo em vez de legendas sincronizadas. O gerador `scripts/prepare-lula-audio.py` roda somente localmente e recebe credenciais do ambiente. `lula-piloto.html` traz o personagem animado do Lula (piscar, cabeça e boca guiadas pela amplitude do áudio), que representa Lula, não a pessoa visitante.

## Backend opcional

```sh
GP_ADMIN_EMAILS=admin@exemplo.org npm run backend
```

Depois abra o museu com `?backend=http://localhost:8787`. Com o backend, cadastro, login, perfil e sincronização de progresso e aparência funcionam localmente. Área administrativa demonstrativa em `dist/admin.html`; esquema em `docs/backend-schema.sql` e variáveis em `docs/env.example`.
