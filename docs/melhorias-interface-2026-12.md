# Melhorias de interface, janelas e interação — 11/12/2026

Este documento registra o trabalho de melhoria de interface. Primeiro medi os problemas reais no navegador, depois corrigi o que apareceu e repeti as mesmas medições. Os itens que já estavam corretos foram verificados e mantidos.

## Como foi medido

Usei um script no navegador (Chromium do app, com viewport emulada) que abre cada uma das 8 janelas e confere:

- se a janela fica dentro da tela;
- se há rolagem horizontal;
- se cada botão, link e campo pode ser alcançado e se fica coberto por outro elemento;
- se os botões medem pelo menos 24 × 24 px;
- se algum conteúdo vaza pela lateral;
- se o foco entra na janela e volta ao botão de origem ao fechar;
- se o fundo fica travado;
- se o × (ou outro botão de fechar) continua visível depois de rolar até o fim;
- se sobra mais de uma janela aberta.

As 8 janelas testadas foram:

- ficha do presidente;
- quiz da sala;
- quiz geral;
- cantina;
- avatar;
- conta;
- "Sobre";
- "Fontes".

Resoluções testadas:

| Tipo | Larguras × alturas |
| --- | --- |
| Celular | 320 × 568, 375 × 667, 430 × 932 |
| Celular deitado | 667 × 375 |
| Tablet | 768 × 1024, 1024 × 768 |
| Computador | 1366 × 768, 1440 × 900, 1920 × 1080 |
| Ultrawide | 2560 × 1080 |

Não testei 390 × 844 separadamente: fica entre 375 e 430, que passaram.

## Problemas encontrados e corrigidos

| # | Problema medido | Onde | Correção |
| --- | --- | --- | --- |
| 1 | Em telas ≥ 1600 px, a janela recebe `zoom:1.15`, mas a altura máxima não descontava o zoom. A cantina e as fontes ficavam com 1093 px numa tela de 1080, passando da borda. | `museum.css` | A altura e a largura máximas são divididas por `--dz`, o mesmo fator do zoom. |
| 2 | Ultrawide 2560 × 1080 recebia o zoom de 1.6 (pensado para 4K) só pela largura, e até o quiz precisava de rolagem. | `museum.css` | As faixas de zoom passam a exigir também altura mínima (860 px e 1300 px). |
| 3 | Navegando com Tab na cantina, no quiz e nas fontes, o item focado ficava escondido atrás do rodapé fixo (WCAG 2.4.11). Houve 11 casos na cantina. | `museum.css` | `scroll-padding-block-end` nas janelas com rodapé fixo. |
| 4 | Em janelas longas, o × sumia ao rolar até o fim. Isso acontecia na ficha, no avatar e na conta no celular, e em "Fontes" em todos os tamanhos. | `museum.css`, `index.html` | No celular (em pé ou deitado), o × fica fixo no topo da janela. A janela de informações ganhou um rodapé fixo com "Fechar". |
| 5 | Com uma janela aberta, a página de fundo ainda rolava. | `museum.css` | `html:has(dialog[open]){overflow:hidden}` com `scrollbar-gutter:stable`, para nada pular de lugar. |
| 6 | Avisos como "Crédito educativo" e "Aparência padrão restaurada" apareciam atrás da janela aberta. | `index.html`, `museum.js` | O aviso agora é um `popover`, então entra na camada superior por cima da janela. Conferido por captura de tela. |
| 7 | Tecla E e clique no objeto 3D quase juntos executavam duas ações: sentar e levantar, por exemplo. A trava valia só para a tecla. | `scene.js`, `input.js` | Uma trava única (`createInteractionLock`, 300 ms) vale para clique, toque, tecla e controle. Antes, a sequência "levantar + clique no banco" voltava a sentar; agora executa uma ação só. |
| 8 | Bancos e portas não davam nenhum sinal visual quando estavam ao alcance. Só bustos, totem e cantina ganhavam o anel. | `scene.js` | O banco ganha brilho e a porta ganha um véu dourado, tanto por proximidade quanto ao passar o mouse. |
| 9 | "Guardar"/"Segurar" no inventário da cantina tinham 23 px de altura no computador. | `museum.css` | Altura mínima de 32 px. |
| 10 | Ao reabrir uma janela, ela podia voltar rolada até o meio. | `museum.js` | A janela volta ao topo sempre que abre. |
| 11 | No celular, o teclado virtual podia cobrir o campo em foco. | `index.html`, `museum.js` | `interactive-widget=resizes-content` na viewport. Ao focar um campo, a janela o traz para o centro. |

## Melhorias de experiência

- **Celular em pé**: as janelas abrem como painel inferior, com cantos arredondados, alça visual e altura limitada à tela, respeitando as áreas seguras.
- **Computador e tablet**: as janelas ficam centralizadas na tela, e não no canvas 3D.
- **Animação de abertura**: 180 ms, desligada quando a pessoa pede menos movimento.
- **Estados de botão**: pressionado e desabilitado ficam visíveis do mesmo jeito no mouse, no teclado e no toque.
- **Textos longos**: nomes, fontes e endereços quebram dentro das janelas em vez de vazar.

## O que já estava correto e foi mantido

- As janelas são `<dialog>` modais: ficam acima do canvas 3D, e nenhum objeto 3D pode cobri-las.
- Abrir uma janela fecha a anterior, e só uma fica aberta por vez.
- O foco entra na janela e volta ao botão de origem ao fechar.
- Esc fecha a janela, e o botão "voltar" do controle remoto também.
- O movimento já tinha aceleração suave, deslizamento em paredes e suavização de câmera. Testei andar, chegar perto de busto e banco, interagir e trocar os três modos de câmera: tudo continuou funcionando, sem erros no console.

## O que não foi alterado

Dados históricos, as 60 questões, as regras de pontuação, a carteira, as compras e as recompensas.

## Testes

- `npm run check` e `npm test`: **112 testes aprovados** (103 anteriores e 9 novos, em `tests/ui-layout.test.js`).
- `python -m unittest tests/eleven_alignment_test.py`: aprovado.
- Medição automática no navegador nas 10 resoluções acima: nenhuma janela fora da tela, nenhum controle coberto ou inalcançável e nenhuma rolagem horizontal. O fechar ficou sempre visível, o foco voltou ao botão de origem e nunca sobrou janela aberta.

## Limitações

- O teste foi feito por **emulação**. Não houve teste em celular, tablet ou headset físicos, nem em Safari ou Firefox.
- O teclado virtual real não pôde ser aberto na emulação. A correção segue o comportamento documentado do Chrome; o iOS ignora `interactive-widget`, e lá vale apenas o reposicionamento do campo.
- Abaixo de 361 px, os três botões pequenos da cena continuam com 30 × 44 px, por falta de espaço (ver auditoria B04).
- Não há gesto de arrastar o painel para baixo para fechar. O fechamento é pelo ×, pelo rodapé, pelo toque fora da janela ou pelo voltar do sistema.
- Não é uma certificação WCAG 2.2 AA. Os critérios citados foram verificados só nos pontos descritos aqui.
