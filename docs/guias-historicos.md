# Guias históricos translúcidos das seis salas

Versão 0.15.0 · 12/12/2026

Cada sala tem um guia: um personagem 3D translúcido que recebe o visitante, apresenta o período, indica presidentes e objetos, propõe perguntas e sugere um percurso. O guia complementa as fichas, o quiz e a cantina. Ele não os substitui e não dá pontos.

## Princípio: perfil social, não pessoa histórica

Os seis guias representam **perfis sociais documentáveis** da época. Nenhum deles é uma pessoa histórica identificada, e nenhum tem nome próprio inventado. O painel mostra sempre este aviso:

> Personagem educativa historicamente contextualizada. Representa um perfil social da época, não uma pessoa histórica real. As falas são dramatização; os fatos citados indicam a ficha do acervo ou o documento oficial em que se apoiam.

| Sala | Período | Guia | Por que esse perfil |
|---|---|---|---|
| 01 | República da Espada (1889–1894) | Tipógrafo da imprensa carioca | A imprensa da capital noticiou e debateu o novo regime. |
| 02 | República Oligárquica (1894–1930) | Professora primária normalista | A Constituição de 1891 excluía analfabetos do voto, o que ligava escola e participação política. |
| 03 | Era Vargas e transição (1930–1946) | Operária da indústria têxtil | Industrialização e legislação trabalhista (CLT) marcam o período. |
| 04 | República de 1946 (1946–1964) | Candango, trabalhador da construção de Brasília | A ficha de JK cita os milhares de trabalhadores chamados candangos. |
| 05 | Ditadura militar (1964–1985) | Jornalista de redação | A censura se ampliou após o AI-5 (ficha de Costa e Silva). |
| 06 | Nova República (1985–atualidade) | Mesária da Justiça Eleitoral | O voto direto retomado em 1989 é uma marca do período. |

## Como o conteúdo é classificado

Cada trecho de resposta tem um rótulo visível:

| Rótulo | Significado | Exige base? |
|---|---|---|
| **Fato documentado** | Afirmação verificável | Sim: trecho literal de uma ficha do acervo ou documento oficial |
| **Simplificação pedagógica** | Síntese de fatos documentados em linguagem acessível | Sim |
| **Dramatização educativa** | Fala criada para a visita (apresentação do personagem, convite) | Não: nunca se apresenta como fonte |
| **Ambientação do museu** | Elementos da sala (bustos estilizados, cantina, decoração) | Não: identificada como criação do museu |

Os guias não citam presidentes em primeira pessoa e não atribuem falas a pessoas reais.

### Coerência com o acervo

As bases do tipo `{panel, evidence}` apontam um **trecho literal** da narração da ficha em `dist/catalog.js`. Os testes conferem que esse trecho existe. Assim, um guia não afirma nada sobre um presidente que a ficha não sustente. Hoje são mais de 80 trechos conferidos.

As respostas *Quais presidentes posso conhecer aqui?* e *O que devo observar nesta sala?* são geradas a partir dos dados do acervo (`catalog.js`) e da cantina (`history-data.js`). Por isso não divergem dos nomes, das datas, das contagens e das moedas.

## Fontes oficiais

Todas as páginas abaixo foram abertas em 12/12/2026, e título, data e assunto foram conferidos. O portal da Comissão Nacional da Verdade é a exceção: foi aberto como referência institucional, sem conferência trecho a trecho.

| Documento | Usado para |
|---|---|
| Decreto nº 1, de 15/11/1889 | Proclamação provisória da República Federativa; províncias passam a estados |
| Decreto nº 119-A, de 07/01/1890 | Separação entre Estado e Igreja; liberdade de culto |
| Lei nº 3.353, de 13/05/1888 (Lei Áurea) | Abolição sem medidas de apoio às pessoas libertadas (dois artigos) |
| Constituição de 1891 | Federalismo, presidencialismo; exclusão de analfabetos, mendigos, praças de pré e religiosos do alistamento |
| Decreto nº 21.076, de 24/02/1932 (Código Eleitoral) | Justiça Eleitoral, voto secreto, voto sem distinção de sexo |
| Constituições de 1934, 1937 e 1946 | Datas e marcos institucionais; manutenção da exclusão de analfabetos em 1946 |
| Decreto-Lei nº 5.452, de 01/05/1943 (CLT) | Consolidação das leis trabalhistas |
| Lei nº 2.004, de 03/10/1953 | Criação da Petrobras |
| AI-1, AI-2 e AI-5 | Eleição indireta, extinção dos partidos, fechamento do Congresso e suspensão de garantias |
| Lei nº 6.683, de 28/08/1979 | Lei da Anistia |
| Comissão Nacional da Verdade (portal) | Investigação das graves violações de direitos humanos |
| Emenda Constitucional nº 26, de 27/11/1985 | Convocação da Assembleia Nacional Constituinte |
| Constituição de 1988 | Voto facultativo para analfabetos, maiores de 70 e jovens de 16 e 17 anos; racismo como crime inafiançável |
| Leis nº 7.716/1989, 8.069/1990 e 8.080/1990 | Crimes de racismo, ECA, SUS |
| Lei nº 9.069/1995 e Banco Central (reformas monetárias) | Plano Real; troca do mil-réis pelo cruzeiro em 1942 |

Além disso, cada resposta lista as **fichas do acervo** citadas, com link para a biografia oficial (Biblioteca da Presidência / gov.br) e um botão para abrir a ficha no museu.

## Modelo 3D

- O modelo é construído por código em `dist/guide-model.js`, a partir da descrição `look` de cada guia em `dist/guides.js`.
- Cada guia tem roupas da época e um objeto de trabalho:
  - tipógrafo: componedor;
  - professora: livro;
  - operária: carretel;
  - candango: planta da obra;
  - jornalista: bloco de anotações;
  - mesária: prancheta.
- **Efeito de memória**: materiais semitransparentes (opacidade 0,7) com leve brilho próprio, uma aura vertical suave e um anel de luz no piso. Em qualidade alta há também 18 partículas.
- **Animação**:
  - respiração e flutuação leve;
  - a cabeça acompanha o visitante a até 6 m;
  - a mão levanta num gesto quando o guia responde.
- **Movimento reduzido**: com a preferência do sistema ativa, a figura fica parada. Só a cabeça se orienta, sem interpolação.
- **Desempenho medido no navegador** (Chromium, 12/12/2026): de 5.600 a 6.700 triângulos e de 36 a 49 malhas por guia. Só o guia da sala atual é montado, e os recursos são liberados ao trocar de sala.

### Posição na sala

O guia fica em `x = 2,9; z = 2,4` (`GUIDE` em `dist/world.js`), voltado para a entrada:
- à direita do caminho de chegada;
- fora da passadeira central;
- a mais de 2,5 m de qualquer porta, escada ou elevador;
- longe do totem do quiz e dos pontos de vista dos bustos.

O guia é um obstáculo de colisão. Os testes confirmam que, em todas as salas, continua havendo caminho da entrada e do elevador até todos os bustos, portas, quiz e o próprio guia.

## Interação e acessibilidade

- **Na cena 3D**:
  - aproximar-se mostra o aviso "Conversar com o guia", e Espaço, Enter, E ou o botão de toque abrem o painel;
  - na visão elevada, um clique no guia faz o visitante caminhar até ele e abre o painel.
- **Sem 3D ou pelo teclado**: o botão **Guia desta sala**, nas ações da sala, abre o mesmo painel.
- **Painel** (`<dialog>` modal):
  - botão de fechar no canto superior direito;
  - foco inicial no título, e Esc fecha o painel;
  - ao fechar, o foco volta à cena ou ao botão de origem;
  - as seis perguntas são botões com `aria-pressed`, e a resposta fica numa região `aria-live`.
- **Narração e legenda**:
  - a narração usa a síntese de voz do navegador (pt-BR), com pausar, continuar e parar;
  - a legenda mostra a frase em andamento e pode ser desligada;
  - narrar automaticamente é opcional e vem desligado;
  - sem síntese de voz, o botão avisa que a narração está indisponível e o texto continua completo;
  - fechar o painel interrompe a fala.
- **Responsividade**: no celular, as perguntas ficam em uma coluna. O painel foi testado a 375 × 812 e a 1280 × 800.
- **Realidade virtual**: o guia aparece na cena, mas o painel é HTML. Em RV, um aviso pede para sair do modo imersivo.

## Validação realizada

- `npm run check`: **143 testes, 0 falhas** (16 novos em `tests/guides.test.js`). Os testes novos cobrem:
  - seis guias, um por sala;
  - as seis opções de diálogo em todas as salas;
  - base obrigatória para fatos e simplificações;
  - trechos do acervo existentes literalmente;
  - fontes cadastradas;
  - aviso de personagem educativa;
  - nenhuma fala em primeira pessoa de presidente;
  - lista de presidentes igual ao acervo;
  - contagens ("onze presidentes", "cinco generais") conferidas;
  - missão igual à do passaporte, sem promessa de pontos;
  - ambientação identificada;
  - peças do modelo;
  - posição livre, rotas preservadas e interação por proximidade.
- **No navegador**, em `localhost`:
  - o guia aparece na sala 01;
  - o clique na visão elevada leva o visitante até ele e abre o painel;
  - o painel lista fatos com rótulos e fontes;
  - a narração fala e mostra a legenda, e fechar interrompe a fala e devolve o foco à cena;
  - as seis salas montam o guia correto;
  - a visualização lado a lado dos seis figurinos confere roupas e objetos;
  - o layout no celular ficou correto;
  - não houve erros no console.

## Limites e pendências

- **Revisão por especialista**: o conteúdo foi escrito com base no acervo e nos documentos listados, mas não passou por revisão de historiador. Recomenda-se essa revisão antes de uso escolar formal.
- **Figurinos**: são aproximações coerentes com cada época (cortes, peças e cores comuns), modeladas de forma simplificada. Não foram conferidos contra fontes iconográficas específicas, como fotografias de acervo. Essa conferência é a próxima etapa sugerida.
- **Perfis sociais**: a escolha de cada perfil é pedagógica. Ela não afirma que esse grupo foi o mais importante do período. As falas sobre o próprio perfil estão marcadas como dramatização.
- **Temas fora das fichas**: a Semana de Arte Moderna, a Revolução Constitucionalista de 1932, a FEB e os ataques de 8 de janeiro de 2023 não aparecem nos guias. Hoje não estão nas fichas e não receberam fonte própria. Para incluí-los, cadastre a fonte em `GUIDE_SOURCES` e use um trecho com base.
- **Portal da CNV**: foi conferido como página institucional, sem leitura trecho a trecho do relatório.
- **Voz**: a voz depende do navegador e do sistema. A qualidade e o sotaque variam, e não há gravações profissionais.
- **Legislação recente**: os links do Planalto mostram textos compilados. Alguns diplomas citados foram revogados depois (por exemplo, a Lei nº 2.004/1953), o que não altera o fato histórico citado.
