# Interatividade, inventário, narração e expansão histórica (0.17.0 · dezembro de 2026)

Este documento registra o que foi corrigido e implementado nesta etapa, como funciona, como foi verificado e o que ficou pendente. O texto separa o que foi **verificado no navegador**, o que foi **verificado só por testes automatizados** e o que **não foi verificado**.

## 1. Bugs corrigidos

### 1.1 Fichas dos objetos históricos não abriam na sala 3D

- **Sintoma:** ao se aproximar de uma vitrine, o aviso "Selecionado" aparecia, mas Espaço, Enter, E, o botão de interação, o toque e o clique na peça não abriam nada. A ficha só abria pelo botão "Objetos desta sala", fora da cena.
- **Causa:** `scene.js` chama `callbacks.object?.(id)` quando o visitante interage com uma vitrine, mas `museum.js` nunca passou a função `object` para `initializeScene`. O operador `?.` engolia a chamada sem erro, por isso nada aparecia no console.
- **Solução:** `museum.js` agora fornece `object: id => objectUI.show(id)` (e, em realidade virtual, um aviso para sair do modo RV, porque a ficha é uma janela HTML).
- **Prevenção:** `tests/scene-callbacks.test.js` compara cada `callbacks.X` usado em `scene.js` com as funções passadas em `initializeScene`. Um callback esquecido passa a quebrar o teste.
- **Verificação no navegador:** 12 objetos × 6 formas de interagir (Espaço, Enter, E, botão do HUD, toque, clique na peça 3D) = 72 de 72 aberturas corretas, sem erros no console. O controle de videogame usa a mesma função `interact()` dessas teclas, mas não foi testado com um controle físico.

### 1.2 Outros ajustes encontrados durante a verificação

- O guarda-volumes ficou parcialmente escondido atrás do totem de orientação da entrada; foi movido para `x = -5,5`.
- O compartimento que abre na animação passou a ser o **02**, que fica diante da mão direita do visitante parado no ponto de uso (antes abria o 01, ao lado).
- O diagnóstico `heldItemDebug()` informava o destino padrão (bolso/mochila) mesmo quando a animação ia para o guarda-volumes; agora informa o destino real.
- A nota de rodapé do inventário usava a cor clara pensada para o fundo escuro da cantina, com contraste insuficiente; ganhou cor própria.
- Os créditos de algumas fotografias traziam marcação bruta do Wikidata ("date QS:P,…") e datas em inglês ("circa", "between"); a página de história mostra a data limpa e em português.

## 2. Inventário Histórico Interativo

Capturas: `docs/capturas/acervo-1-inventario.jpg`, `acervo-7-inventario-celular-2d.jpg`.

### 2.1 Arquitetura

| Módulo | Papel |
|---|---|
| `dist/collectibles.js` | Regras puras (sem DOM): catálogo de 74 itens, posse derivada, estado, filtros, segurar, guardar, depositar e retirar. Testável em Node. |
| `dist/collection-store.js` | Persistência: guarda só o item na mão e o conteúdo do guarda-volumes dentro do progresso da visita (`gp.visitor.progress.v1`, por convidado ou por conta). |
| `dist/inventory-ui.js` | Janela do inventário e modo guarda-volumes. |
| `dist/model-preview.js` | Prévia 3D girável compartilhada pelo inventário e pela ficha do objeto. |
| `dist/held-models.js` | Modelos genéricos dos itens seguráveis (xícara, copo, garrafa, folha, livro, moeda, medalha etc.). |

**Decisão principal: a posse é derivada, não copiada.** O inventário não mantém uma segunda lista de itens. Ele lê o que já existe e já é validado:

- **Alimentos e bebidas:** `wallet.inventory` (compras da cantina). A quantidade é a da carteira; a carteira continua com as regras de antes (saldo por sala, moeda própria, `requestId` contra compra duplicada).
- **Documentos e objetos (reproduções digitais):** um por objeto examinado (`score.objects`). O original continua na vitrine; o visitante recebe uma reprodução, e a ficha deixa isso explícito.
- **Moedas históricas:** uma ficha por moeda (réis, cruzeiro de 1942, cruzeiro novo, real), ganha na primeira compra com ela.
- **Lembranças:** ingresso (primeira sala visitada) e cartões dos seis guias (`score.guides`).
- **Conquistas e medalhas:** medalhas dos quizzes de sala, insígnias das missões e conquistas do passaporte (`ACHIEVEMENTS`).

Como cada item é calculado a partir de registros idempotentes (o placar não registra a mesma descoberta duas vezes; a carteira não repete um pedido), **não há como ganhar o mesmo item duas vezes** repetindo a ação. O estado próprio do inventário é mínimo: `{held, locker}`. Ao carregar, `reconcile()` corrige estados impossíveis (item que não existe mais, guarda-volumes com mais unidades do que o visitante tem, item na mão que foi depositado).

### 2.2 Interface

- Abas por categoria com contagem, incluindo **Itens equipados**.
- Grade com ícones, quantidade e selos (✋ na mão, 🔒 no guarda-volumes); filtro por sala/período e busca por nome.
- Detalhe com prévia 3D girável (arrastar ou botões ↺ ↻; sem giro automático com movimento reduzido), período, quantidade (com você / no guarda-volumes), estado, origem, data de obtenção, contexto e fontes.
- Ações reais: **Examinar** (abre a ficha do objeto para as reproduções), **Segurar**, **Guardar**, e no guarda-volumes **Deixar no guarda-volumes** e **Retirar**.
- Abre pelo botão 🎒 do HUD, por "🎒 Inventário" na descrição da sala (também no modo 2D) e pela cantina.
- Botão de fechar no canto superior direito, foco no título ao abrir, `role="status"` para o resultado das ações.
- No modo 2D e sem WebGL, a prévia vira um ícone e o item na mão aparece num indicador de texto ao lado dos botões da sala.

## 3. Animações: segurar, guardar e guarda-volumes

Capturas: `acervo-2-segurando-reproducao.jpg`, `acervo-3-itens-na-mao-frente.jpg`, `acervo-4-guarda-volumes-deposito.jpg`, `acervo-5-primeira-pessoa-segurando.jpg`.

### 3.1 Como funciona

- `dist/held-pose.js` (puro, testável) define as **pegadas** por formato (`cup`, `flat`, `book`, `coin`): ângulos de ombro, cotovelo e abertura do braço e o ajuste do item na mão. Também define os destinos de guardar (bolso, mochila, guarda-volumes) e as poses intermediárias.
- `dist/avatar-model.js` ganhou um grupo `hand` no antebraço direito e um grupo `level` que compensa a rotação do braço, para que o item fique na vertical. A pose de segurar é misturada à caminhada; durante guardar/tirar, a animação controla o braço direito.
- **Guardar:** a mão vai até o destino; o item some exatamente quando a mão chega (`HIDE_AT = 0,5` da animação); o braço volta ao repouso. Se o personagem usa mochila (acessório escolhido na personalização), o destino é a mochila; senão, o bolso.
- **Segurar:** o inverso, terminando na pegada do formato.
- **Primeira pessoa:** o avatar fica oculto, então uma cópia do item aparece presa à câmera, no canto inferior direito.
- **Guarda-volumes (Sala 01, entrada):** armário com seis compartimentos numerados, placa e marca no chão. Aproximar-se mostra "Guarda-volumes do museu" no aviso de seleção; interagir vira o visitante para o armário, abre o compartimento 02 e abre o inventário em modo guarda-volumes. Depositar um item que está na mão faz o braço levá-lo até o compartimento.
- **Modos:** Completo 3D, 0,9 s; Leve 3D, 0,45 s; movimento reduzido, sem animação (o item aparece ou some na hora). Modo 2D: sem cena, só o indicador de texto.

### 3.2 O que foi verificado

- **Matemática da mão:** o teste compara a posição da mão calculada em `held-pose.js` com o que o Three.js produz na cena (diferença de 4 a 8 cm entre o centro da mão e o centro do item, coerente com o item apoiado na palma).
- **Sem atravessar o corpo:** para todos os formatos, a parte de trás do item fica de 13 a 26 cm à frente do tronco (teste automatizado).
- **Visual, no navegador (renderização por software):** item na mão de frente para xícara, folha, livro, garrafa e medalha; quadros da animação de guardar para a mochila e para o bolso; braço esticado até o compartimento 02 aberto no guarda-volumes (cena pausada no pico do movimento); livro visível em primeira pessoa.
- **Fluxo completo:** comprar café → inventário → segurar (diálogo fecha, item aparece, indicador "✋") → guardar (animação, indicador some) → guarda-volumes por E → depositar (destino "no guarda-volumes", quantidades 1 = 0 com você + 1 guardado) → retirar (1 com você, 0 guardado) → recarregar a página (item na mão restaurado).
- **Leve 3D:** animação de 0,45 s. **Movimento reduzido:** sem animação, item visível imediatamente.

### 3.3 Limites conhecidos

- A pose é única por formato; não há ajuste fino por tamanho de personagem além do que a montagem do avatar já faz.
- Em primeira pessoa o item é grande no quadro (fica perto da câmera de propósito, para ser visto); não há animação de guardar em primeira pessoa, só o desaparecimento no momento certo.
- Não foi testado em headset de realidade virtual. Em RV, a ficha e o inventário pedem para sair do modo RV.

## 4. Ficha do objeto ampliada

Captura: `acervo-6-ficha-objeto-3d.jpg`.

A ficha já tinha nome, sala, tipo, data, trechos rotulados (fato documentado, simplificação pedagógica, nota do museu), pergunta para pensar, fontes e fichas relacionadas. Agora também tem:

- **Peça em 3D para girar** (a mesma geometria da vitrine, sem pedestal nem redoma). Omitida no modo 2D e sem WebGL.
- **Por que importa:** uma leitura do museu para cada um dos 12 objetos, rotulada como "Leitura do museu". **Não traz fatos novos**: só relaciona os fatos que a própria ficha já cita, com as mesmas fontes.
- **Narração:** Ouvir, Pausar/Continuar, Recomeçar e Parar, com legenda e aviso de que é a voz sintética do navegador. Para ao fechar a ficha, respeita volume e silêncio das configurações e interrompe as outras narrações.
- **Registro:** mostra que a descoberta entrou no diário (com "Abrir diário") e que a reprodução entrou no inventário (com "Ver no inventário"). O registro é automático ao abrir a ficha; por isso não há um botão "adicionar ao diário" que repetiria o que já aconteceu.

**Curiosidades:** o pedido previa "curiosidades verificáveis". Nenhuma foi adicionada: as fontes oficiais que o projeto já leu sustentam os fatos da ficha, e criar curiosidades exigiria fontes novas e revisão. Fica como pendência (seção 8).

## 5. Narrações com ElevenLabs — pendente, bloqueado

- A chave foi cadastrada pelo formulário seguro do ambiente (nunca em arquivo, frontend, GitHub ou conversa) e é injetada pelo proxy só nas chamadas a `api.elevenlabs.io`.
- **A chave não tem as permissões necessárias.** As chamadas respondem `401 missing_permissions` para `user_read` (créditos e limites do plano), `voices_read` (lista de vozes) e `text_to_speech` (geração). Última verificação: 15/12/2026.
- Sem `user_read`, não é possível conferir créditos antes de gerar, como o pedido exige. Por isso **nenhum áudio novo foi gerado** e nenhum áudio inexistente aparece como disponível.
- O identificador da voz usada nas 19 gravações atuais não está no repositório (o script lê `ELEVENLABS_VOICE_ID` do ambiente).

**Volume pendente (caracteres a sintetizar):**

| Conteúdo | Caracteres |
|---|---|
| Narrações dos 17 presidentes sem gravação (Deodoro, Floriano, Prudente, Campos Sales, Rodrigues Alves, Afonso Pena, Nilo Peçanha, Hermes da Fonseca, Venceslau Brás, Delfim Moreira, Epitácio Pessoa, Artur Bernardes, Washington Luís, Getúlio Vargas, José Linhares, Eurico Gaspar Dutra, Café Filho) | 9.069 |
| Fichas dos 12 objetos | 4.744 |
| Saudações dos 6 guias | 2.011 |
| Resumos dos 6 períodos da página de história | 10.658 |

**Como concluir:** criar uma chave com as permissões Text to Speech, Voices (leitura) e User (leitura), atualizar o segredo no ambiente e informar o ID da voz. O script deve gerar os arquivos em `dist/assets/audio/`, registrar no `manifest.json` a versão do roteiro de cada um e só então o museu passa a oferecê-los. Até lá, **todas as narrações continuam disponíveis em texto e pela síntese do navegador**, sempre identificada como voz sintética.

## 6. Página "História da Presidência do Brasil"

Capturas: `acervo-8-historia-presidencia.jpg`, `acervo-9-historia-celular.jpg`. Endereço: `/historia.html`, com link no menu principal do museu.

- **Estrutura:** seis períodos (as seis salas), cada um com "O que aconteceu", "O que mudou" e "Como interpretar"; objetos do período com a leitura do museu; os presidentes do período em cartões (retrato, autoria e licença da foto, forma de acesso ao cargo, civil ou militar, link para a ficha no museu e para a biografia na Biblioteca da Presidência ou no Arquivo Nacional); a transição para o período seguinte; governos coletivos e eleitos não empossados; referências.
- **Origem do texto:** a página **não tem texto histórico novo**. Ela monta, em ordem, o que o museu já revisou: descrições das salas, falas factuais dos guias com a base de cada trecho, transições entre períodos, objetos e fontes oficiais. Cada trecho mostra o tipo — "fato documentado" (sempre com base: documento oficial ou ficha) ou "simplificação pedagógica". As falas em primeira pessoa dos bustos (dramatizações) ficam fora.
- **Navegação:** linha do tempo com âncoras, busca por presidente sem acento (Getúlio Vargas aparece nos períodos 03 e 04), filtro por período, "Visitar a Sala N" (`index.html?sala=N`) e "Ficha no museu" (`index.html?ficha=id`).
- **Narração:** "Ouvir resumo do período" pela voz do navegador, com legenda e aviso de voz sintética.
- **Acessibilidade e desempenho:** página comum, sem A-Frame nem WebGL; idioma, rótulos, link para pular, `role="status"` na busca, alvos de toque de 44 px, rolagem sem animação com movimento reduzido, fotos com `loading="lazy"`.
- **Verificado no navegador com WebGL desligado:** seis períodos, 38 cartões (36 presidentes, Vargas e Mazzilli em dois períodos), nenhuma imagem quebrada, busca, filtro, narração, links para sala e ficha, sem rolagem horizontal no celular e sem erros no console.

**Fontes:** a página usa as fontes já lidas pelo projeto (legislação no portal do Planalto, biografias da Biblioteca da Presidência e do Arquivo Nacional, Banco Central, Comissão Nacional da Verdade). Fontes como TSE, IBGE, Câmara, Senado, Hemeroteca e FGV CPDOC, citadas no pedido, **não foram acrescentadas** porque não houve leitura nova delas nesta etapa; incluir referências não lidas seria apresentar como fonte algo que não sustentou o texto.

## 7. Testes

Executados em 15/12/2026:

| Comando | Resultado |
|---|---|
| `npm test` | 233 aprovados, 0 falhas |
| `npm run check` (inclui `node --check` dos novos módulos) | 233 aprovados, 0 falhas |
| `node --test tests/backend.integration.test.js` | 18 aprovados, 0 falhas |

Novos testes:

- `tests/scene-callbacks.test.js` — todo callback usado pela cena é fornecido pelo museu.
- `tests/inventory.test.js` — catálogo do inventário; nada sem conquista; reprodução única mesmo examinando de novo; alimentos com a quantidade da carteira e uma ficha por moeda; segurar e guardar (um item por vez, só seguráveis); conservação no guarda-volumes (depositar e retirar não criam nem perdem itens; depositar a última unidade tira o item da mão); correção de estado adulterado; filtros; mão à frente do corpo e sem atravessar o tronco; poses de guardar e tirar; duração por modo; guarda-volumes só na Sala 01, alcançável e sem bloquear a passagem; estrutura da ficha ampliada.
- `tests/history-page.test.js` — seis períodos em ordem; 36 presidentes com retrato, crédito e biografia; só fatos com base e simplificações rotuladas, sem dramatizações; referências com link; busca sem acento e filtro; narração lê o texto mostrado; página sem motor 3D, acessível e ligada ao menu.

Verificações no navegador (Chromium com renderização por software) descritas nas seções 1 a 6. **Não verificado:** controle de videogame físico, headset de RV, celulares e tablets físicos, leitores de tela reais (a estrutura foi conferida, a experiência com NVDA/VoiceOver não).

## 8. Pendências

1. Narrações ElevenLabs (seção 5), bloqueadas pelas permissões da chave.
2. Narração por voz gravada de cantinas, moedas, missões, transições e visitas guiadas (hoje em texto e síntese do navegador).
3. Curiosidades verificáveis nas fichas dos objetos, com fontes novas lidas e revisadas.
4. Leitura e inclusão de TSE, IBGE, Câmara, Senado, Hemeroteca e FGV CPDOC na página de história.
5. Testes com dispositivos físicos, controle de videogame, headset e leitores de tela.
6. Revisão acadêmica do texto "Por que importa" dos objetos.

## 9. Autoavaliação crítica

- **O que ficou sólido:** a correção das fichas tem causa clara e teste que impede a regressão; o inventário não duplica recompensas porque deriva de registros que já eram idempotentes; as quantidades do guarda-volumes são conservadas e testadas; as animações foram conferidas visualmente, não só pelos números.
- **O que é mais frágil:** as poses foram ajustadas à mão para o avatar padrão; personagens com proporções muito diferentes podem precisar de ajuste. A verificação visual usou renderização por software, não uma placa de vídeo real nem um celular.
- **Escolhas conservadoras:** não gerar áudio sem conferir créditos; não criar curiosidades nem citar fontes não lidas; não oferecer um botão "adicionar ao diário" que só repetiria um registro automático. Isso deixa partes do pedido em aberto, mas evita apresentar como pronto o que não está.
- **Escopo:** a página de história reaproveita o conteúdo revisado do museu. É mais curta do que uma história completa da Presidência, mas cada frase tem origem conhecida.
