# Roteiro de fala — Galeria Presidencial 3D

Notas do apresentador de cada slide, na ordem da apresentação.

## Slide 1 — Galeria Presidencial 3D

Abertura (30 s). Apresentar a equipe e dizer em uma frase o que é o projeto: um museu virtual em 3D, que roda no navegador, para percorrer a história da República brasileira sala por sala. A imagem é a Sala 01, República da Espada, em terceira pessoa.

## Slide 2 — A República costuma virar uma lista de nomes e datas

Explicar o ponto de partida: na escola, a sucessão de presidentes vira lista para decorar. Nosso público são estudantes do ensino médio e do início da graduação, além de professores. O objetivo é transformar essa lista em um percurso: seis salas, uma por período, com os 36 presidentes e atividades, tudo no navegador, sem hardware caro, como a disciplina exigiu.

## Slide 3 — Por que realidade virtual: o tempo vira espaço

Aqui respondemos à pergunta “por que isso precisa ser RV?”. A espacialidade tem função: o percurso físico entre as salas representa a passagem do tempo, e cada transição é explicada no caminho. Usamos os três conceitos da Aula 1. Sejam honestos: a interação é forte, a presença é parcial e a imersão é baixa, porque a experiência roda em tela comum; segundo a Aula 2, monitor, mouse e teclado são o grau baixo de imersão. Descartamos a RA porque ela precisa de câmera e marcador, e o tema pede ambientes inteiros.

## Slide 4 — O visitante passou de espectador a protagonista

Este é o coração da linha de pensamento. Começamos com um museu contemplativo: olhar bustos e ler fichas, que pouco difere de um site comum. Cada estágio acrescentou uma forma de agir. A mudança decisiva não foi visual, foi de papel: o visitante deixou de assistir e passou a construir a própria jornada. Base teórica: aprendizagem ativa (Bonwell e Eison), aprendizagem experiencial (Kolb) e gamificação (Deterding e colegas).

## Slide 5 — Cada sala repete o mesmo ciclo

Mostrar que as funcionalidades formam um sistema, não peças soltas. O ciclo explorar, examinar, aprender, responder, coletar e avançar se repete nas seis salas, e termina quando o visitante conclui o percurso das 36 fichas. Contar o exemplo da Sala 01 em voz alta: ele mostra uma única descoberta passando por objeto, narração, guia, inventário, quiz e cantina.

## Slide 6 — Cada funcionalidade responde a um objetivo educativo

Mostrar que cada recurso tem um porquê. Ponto honesto: as cantinas usam preços ilustrativos, sinalizados na própria tela, e a narração gravada cobre 19 dos 36 presidentes; os outros 17 usam a voz do navegador. Ranking e passaporte existem, mas o ranking público depende de servidor.

## Slide 7 — A sala em terceira pessoa

Neste ponto, abrir o site ao vivo se a internet ajudar; o print é o plano B. Mostrar: entrar no museu, andar com WASD, aproximar de um busto e ver o aviso SELECIONADO, trocar a câmera com C. Lembrar que só um alvo é escolhido por vez, pela distância e pela direção do olhar.

## Slide 8 — Fichas, guias e objetos sempre com fonte

Mostrar o compromisso com o rigor: toda ficha traz crédito e fonte; o guia é um personagem educativo (aqui, o tipógrafo da Sala 01) e cada fala é rotulada como fato documentado, simplificação ou dramatização; os objetos se apresentam como recriações. Isso evita apresentar como fato o que não está comprovado.

## Slide 9 — Quiz, cantina e inventário fecham o ciclo

O quiz sorteia 5 das 10 questões da sala, sem cronômetro; a resposta confirmada não muda e aparece a explicação com a fonte. Acertar dá créditos para a cantina da época, que mostra a moeda vigente na data de referência (na Sala 01, réis, em 1891). O que se compra e o que se descobre vai para o inventário. Comprar ou acertar nunca é obrigatório para trocar de sala.

## Slide 10 — O mesmo museu no celular

Mostrar que o museu não depende de hardware caro: funciona no celular, com joystick virtual, e tem um modo 2D acessível para aparelhos sem WebGL. As capturas foram feitas em emulação de 390 por 844 pixels; não testamos em aparelho físico, e isso deve ser dito.

## Slide 11 — As regras ficam separadas da cena 3D

A pergunta que a professora pode fazer é: o que vocês usaram da biblioteca e por quê? Resposta: A-Frame para a cena 3D e o WebXR, componentes e eventos para a interação com bustos, portas e objetos, áudio para a narração e controles para teclado, toque e videogame. A decisão mais importante foi deixar as regras (quiz, carteira, inventário) separadas da cena; por isso conseguimos testá-las automaticamente, sem navegador.

## Slide 12 — Muito testado no código, pouco testado com pessoas

Ser transparente com os números. 234 testes automatizados, com um que falha no Node 22 (o README diz Node 18 ou mais) e precisa ser corrigido. A auditoria de QA de 11/12 teve 60 casos: 48 testados, 43 aprovados, e os bugs foram corrigidos no mesmo dia. Nas 11 resoluções não há rolagem horizontal. Mas o zero é o mais importante: não registramos nenhuma sessão com usuários reais, que o Marco 3 pedia.

## Slide 13 — Três problemas no HUD em telas pequenas

Mostrar que a verificação achou problemas reais e que sabemos corrigi-los. Em celulares de 320 a 390 pixels e no tablet em pé, os botões de ajuda e de mais opções ficam por cima do nome da sala. No celular deitado, o texto do botão circular quebra em “Interagi” e “r”. Os dois são ajustes de CSS no HUD. Todas as janelas ficaram dentro da tela, com o botão de fechar de 44 pixels ou mais.

## Slide 14 — Versão 0.17.0: o percurso completo funciona

Mostrar a evolução real do repositório, do protótipo de 05/11 à versão 0.17.0 de 15/12. Hoje o percurso completo funciona: seis salas, 36 fichas, 60 questões, 12 objetos, seis guias e seis missões. Ainda faltam teste com usuários, teste em aparelhos físicos, revisão acadêmica e as narrações de 17 presidentes.

## Slide 15 — O que a autoavaliação mostrou

Este slide mostra maturidade. Não esconder: o escopo cresceu muito além do pedido, não registramos teste com pessoas, a imersão é baixa e o trabalho ficou concentrado perto das entregas, com uso de assistente de IA. A autoavaliação completa, com rubrica e notas, está no documento entregue.

## Slide 16 — Um projeto menor, testado com pessoas, vale mais do que um projeto grande testado só por máquinas.

Fechar a parte crítica com a lição central. Gestão de escopo pesa tanto quanto código. Testes automáticos provam que o código faz o que pretendíamos, não que o estudante aprende. Na realidade virtual, imersão e presença precisam ser objetivos medidos. E manter avisos honestos (preço ilustrativo, busto estilizado, recriação) foi uma prática que deu certo.

## Slide 17 — Próximo passo: validar, não acrescentar

Deixar claro que o próximo passo não é colocar mais conteúdo. A ordem de prioridade que adotamos é: precisão histórica, funcionamento, acessibilidade, desempenho, experiência, gamificação e só então realismo visual.

## Slide 18 — Perguntas?

Encerrar convidando a turma a escanear o QR Code e visitar o museu no celular. Perguntas prováveis: por que RV e não um site comum; o que vocês usaram do A-Frame; como garantiram a precisão histórica; como foi o uso de IA; o que fariam diferente.
