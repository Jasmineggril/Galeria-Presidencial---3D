# Personagens narradores e camadas da interface — dezembro de 2026

## 1. Gerenciador central de interfaces (`dist/ui-layers.js`)

O museu agora registra cada superfície da interface num gerenciador único. Ele é um módulo puro, testado em Node.

| Superfície | Tipo | Área | Bloqueia a cena |
|---|---|---|---|
| As 6 janelas `<dialog>` (ficha, quiz, cantina, informações, personagem, conta) | modal | — | sim |
| Menu "Mais opções" | menu | — | não |
| Painel de ajuda | painel | `scene` | não |
| Conversa com o personagem | painel | `scene` | sim; também fecha quando um modal abre |

Regras de convivência:
- Fica aberto um único modal por vez. Abrir um modal recolhe o menu e a conversa; a ajuda continua por baixo, inerte.
- Cada área comporta um painel: ajuda e conversa não ficam abertas juntas.
- Abrir um painel recolhe o menu.

Teclado, foco e controles:
- **Esc** fecha só a superfície do topo, na ordem modal > menu > painel mais recente, e o foco volta a quem a abriu:
  - menu: ao botão ⋯;
  - ajuda: ao botão ?;
  - conversa: à cena.
- **Teclas da cena:** `scene.js` consulta o gerenciador (`setInputGate`). Com uma janela ou a conversa aberta, E, Espaço, Enter, WASD e C não chegam à cena. Uma tecla pressionada num botão do painel aciona só aquele botão.
- **Controle de video game:** respeita o mesmo bloqueio. Com a conversa aberta, o direcional move o foco no painel e o botão B fecha o topo.

Camadas e avisos:
- **Camadas:** os valores de z-index estão em variáveis `--z-*` no `museum.css`, iguais às de `LAYERS`. São eles: legenda 7, rótulo 8, HUD 9, barra 10, painéis 11, menu 12, véu de transição 20 e dock de áudio 30. As janelas e o aviso ficam na camada superior do navegador.
- **Avisos:**
  - Passam por uma fila única: o mais novo substitui o anterior na hora, e a mesma frase não se repete em menos de 4 s.
  - No celular, com a conversa aberta, o aviso sobe para o topo, para não ficar sobre o painel.

## 2. Personagens narradores ("memórias" de cada época)

> **Substituídos na versão 0.15.0.** Os seis personagens desta seção (Benedito, Rosa, Celina, Raimundo, Lúcia e Iara) e os arquivos `npcs.js`, `npc-model.js` e `npc-ui.js` foram retirados. No lugar deles entraram os guias históricos translúcidos descritos em [`guias-historicos.md`](guias-historicos.md). O texto abaixo fica como registro da versão anterior.

Há um personagem por sala. Todos são **fictícios**, criados pelo museu: não são pessoas reais e não citam falas de presidentes nem de figuras históricas.

| Sala | Personagem | Ponto de vista | Indica |
|---|---|---|---|
| 1 · 1889–1894 | Benedito, tipógrafo de jornal (Rio, 1891) | trabalhadores da imprensa e população negra livre depois da Abolição | busto de Deodoro |
| 2 · 1894–1930 | Rosa, operária têxtil (São Paulo, 1917) | operárias, operários e famílias imigrantes | busto de Venceslau Brás |
| 3 · 1930–1946 | Celina, professora e eleitora (Rio, 1933) | mulheres que conquistaram o voto | busto de Getúlio Vargas |
| 4 · 1946–1964 | Raimundo, candango (Brasília, 1960) | migrantes das grandes obras | busto de Juscelino Kubitschek |
| 5 · 1964–1985 | Lúcia, revisora de jornal (Rio, 1968) | imprensa, estudantes e sociedade civil | busto de Costa e Silva |
| 6 · 1985– | Iara, professora e mesária (1989) | cidadania da Constituição de 1988 | busto de José Sarney |

### Modelo 3D (`dist/npc-model.js`)
- O personagem é montado com peças simples do Three.js, sem arquivos para baixar nem texturas externas. Tem de 22 a 24 malhas e cerca de 3,6 mil triângulos.
- As roupas são da época (colete e avental, saia longa, chapéu cloche, capacete de obra, jaqueta), e cada um leva o objeto da sua profissão.
- **Aparência de memória:** é a opção padrão e pode ser desligada no painel; a escolha fica salva no navegador. Os materiais ficam translúcidos e azulados, com halo, brilho no chão e flutuação lenta. Desligada, o personagem aparece sólido, com as cores normais.
- **Animações:** o personagem flutua, a cabeça acompanha o visitante e o braço gesticula enquanto ele fala. Ao falar da sala, ele aponta para o busto recomendado.
- **Movimento reduzido:** com `prefers-reduced-motion`, não há flutuação nem gesto.

### Posição, colisão e alcance (`dist/world.js`)
- O personagem fica junto à parede esquerda (x −6,5; z −2,7), entre as fileiras de bustos e voltado para o corredor. Tem colisão com raio de 0,42 m.
- Testado em todas as salas:
  - fica a mais de 4 m de qualquer porta, escada ou elevador;
  - fica fora da passadeira central;
  - deixa livre o caminho da entrada até todos os bustos e portas;
  - pode ser contornado pelos dois lados.
- A conversa aparece a até 1,5 m da borda do personagem e não aparece a partir do patamar da escada.

### Conversa (`dist/npc-ui.js` e `#npc-panel`)
- **Como abrir:** E, Espaço ou Enter perto do personagem, o botão "Conversar" (toque) ou um clique nele. Na visão elevada, o clique leva o visitante até ele.
- **Perguntas:** "Quem é você?", "O que aconteceu nesta época?" e "O que posso conhecer nesta sala?". A terceira resposta é montada com o acervo real da sala: bustos, quiz, cantina com a data da época e passagens.
- **Outros botões:**
  - "Mostre-me o caminho": o visitante caminha até o busto indicado, que se acende, e o personagem aponta para ele;
  - "Pergunta rápida": uma questão com explicação, sem pontos e sem carteira;
  - "Pular fala" e "Encerrar conversa";
  - × no topo e Esc.
- **Voz:**
  - Usa narração gravada quando o manifesto de áudio tiver a chave `npc-<id>-<tópico>`, com legendas sincronizadas pelas marcações de tempo.
  - Sem gravação, usa a síntese de voz do navegador, com o trecho falado destacado no texto.
  - A voz pode ser desligada; a escolha fica salva.
- **Texto:** o texto completo fica sempre visível e é anunciado uma vez para leitores de tela (`aria-live="polite"`).
- **Layout:**
  - no computador e no tablet, painel à direita da cena; o personagem, na parede esquerda, continua visível;
  - no celular, painel inferior com 65% da altura da cena.
- **Movimento:** a conversa pausa o movimento e esconde o joystick, a legenda e o aviso de interação.
- **Personagens são opcionais:** nada na visita depende deles.

### Fontes
As oito leis citadas foram abertas no site do Planalto em 11/12/2026 e conferidas nos artigos usados:
- Constituição de 1891, art. 70;
- Código Eleitoral de 1932, art. 2;
- CLT de 1943;
- Constituição de 1946, art. 134;
- AI-5, arts. 2 e 10;
- Lei da Anistia de 1979;
- Constituição de 1988, arts. 14 e 231;
- Lei Áurea.

O painel também lista as biografias do acervo (Biblioteca da Presidência) dos presidentes citados.

## 3. Evidências

Testes automáticos executados em 11/12/2026:

| Comando | Resultado |
|---|---|
| `npm run check` | 140 testes, 140 passaram (inclui verificação de sintaxe dos 4 módulos novos) |
| `npm test` | 140 testes, 140 passaram |
| `python -m unittest tests/eleven_alignment_test.py tests/qr_decode_test.py` | 5 testes, OK |

Novos arquivos de teste:
- `tests/ui-layers.test.js`, com 10 testes:
  - um modal por vez, um painel por área e a ordem do Esc;
  - bloqueio da cena;
  - 50 ciclos de abrir e fechar;
  - avisos;
  - camadas iguais às do CSS;
  - uso pelo museu e pela cena.
- `tests/npcs.test.js`, com 11 testes:
  - conteúdo dos personagens;
  - ausência de citações;
  - fontes;
  - posição, colisão, caminhos e alcance;
  - modelo;
  - painel acessível.

Testes no navegador embutido, com viewport emulado:
- **Seis salas:** cada personagem carrega e a conversa abre.
- **Interação:**
  - a tecla E real abre a conversa;
  - o Esc real fecha e devolve o foco à cena;
  - com o foco no painel, o E não aciona a cena e o Espaço aciona o botão uma única vez.
- **Convivência:**
  - a ajuda fecha a conversa e vice-versa;
  - o quiz fecha a conversa e fica como único modal;
  - "Mostre-me o caminho" levou o visitante de (−5,2; −2,6) até a frente do busto de Deodoro, em (−3,0; −0,1).
- **Larguras:** em 320, 375, 390, 768, 1024 e 1366 px, o painel fica dentro da cena, sem sobrepor a barra, com o × de 44 px livre e todos os botões com 44 px ou mais. Redimensionado de 1024 para 375 e para 1366 px com o painel aberto, continuou correto.
- **Janelas existentes:** 24 ciclos de abrir e fechar pelas 6 janelas, sempre com uma única aberta. Trocar diretamente do quiz para a cantina deixou só a cantina.
- **Movimento reduzido:** 60 quadros sem variação de altura nem do braço, contra 58 variações no modo normal.
- **Desempenho:** o personagem soma 26 chamadas de desenho (de 118 para 144) e cerca de 3,6 mil triângulos (de 40,7 mil para 44,3 mil). Cada quadro completo da cena levou cerca de 2 ms nesta máquina.
- **Erro encontrado e corrigido:** os sprites do personagem (halo e nome) quebravam o raio do mouse do A-Frame a cada quadro. Eles foram retirados do raio, e um teste cobre isso.

## 4. Limitações
- Não houve teste em aparelho físico. O painel do navegador estava oculto, então a cena foi avançada quadro a quadro pelos testes e as animações não foram vistas em tempo real.
- Não há gravações de voz dos personagens. A voz é a síntese do navegador, que depende das vozes em português instaladas. O suporte a narração gravada está pronto, mas sem arquivos.
- Em realidade virtual, a interação toca a apresentação por voz e mostra um aviso, mas não abre o painel completo.
- O personagem acrescenta 26 chamadas de desenho. Em aparelhos muito fracos, juntar as peças numa única malha reduziria esse custo.
- A primeira deputada federal (Carlota Pereira de Queirós, 1933) é citada sem link de fonte própria no painel.
