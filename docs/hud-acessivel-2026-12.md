# HUD acessível e auditoria (dezembro de 2026)

## O que mudou no HUD

- **Rótulos visíveis**: cada botão mostra ícone e nome por escrito. O nome visível passou a ser o nome acessível (sem `aria-label` diferente do texto), o que atende ao critério WCAG 2.5.3 (rótulo no nome) e ajuda quem usa comando de voz.
- **Fechar no topo**: os painéis "Menu do museu" e "Ir para outra sala" ganharam título e botão × de 44 × 44 px fixo no topo (continua visível quando a lista rola). O painel de Ajuda já tinha. Os três fecham também com Esc e devolvem o foco ao botão que os abriu.
- **Botão Menu (☰)** sempre visível, com o nome "Menu". Concentra modo gráfico, voltar à entrada, tela cheia, RV e os atalhos que não cabem na barra.
- **Layout automático**: com HUD completo, se a barra quebraria em duas linhas, os atalhos secundários passam para o Menu. No modo simplificado, e no celular (até 700 px), ficam só os modos de câmera, Salas, Ajuda e Menu, e o Passaporte também vai para o Menu, para que a barra caiba numa linha e não cubra a legenda da sala.
- **Silenciar** informa o estado com `aria-pressed`.

## Auditoria automática (axe-core 4, 15/12/2026)

Páginas: entrada, museu (barra, Menu aberto e Salas abertas, em 1366 px e 412 px) e `historia.html`.

| Problema encontrado no site publicado | Ocorrências | Correção |
| --- | --- | --- |
| Botões "Conhecer e ouvir sua história" com nome acessível diferente do texto | 36 | nome do presidente acrescentado como texto oculto, depois do texto visível |
| Botões das salas com `aria-label` diferente do texto | 6 | `aria-label` removido; o texto visível (número, título, anos, selo do quiz) é o nome |
| Contraste: selo "SALA 0X" dos cartões, números e anos da lista de salas, marcadores 01–06 da legenda, rótulos "Transição" da página de história | 49 | cores escurecidas ou clareadas até a razão mínima de 4,5:1 |

Depois das correções a auditoria não encontrou violações, e o console não registrou erros em nenhuma largura testada.

## Outras verificações

- Todos os arquivos referenciados pelas páginas respondem com 200. O site publicado envia HSTS, `X-Content-Type-Options`, `Referrer-Policy` e `Permissions-Policy`.
- Continua pendente: narrações gravadas pela ElevenLabs. A chave disponível não tem as permissões de leitura de usuário, leitura de vozes e Text to Speech, e o ID de voz não está no repositório. O site usa a voz do navegador e informa isso no cartão.

## Segunda auditoria completa (15/12/2026, depois da publicação do HUD)

Percurso automatizado no site publicado, no computador (1366 px) e no celular (Pixel 7): entrada, museu, cada atalho do HUD (Passaporte, Visitas, Diário, Inventário, Ranking, Ajustes), Cantina, Guia, Objetos, Quiz e `historia.html`. Cada janela foi aberta, verificada com axe-core e fechada com Esc.

Sem problemas: 157 requisições sem erro, nenhum erro de JavaScript, × visível no topo de todas as janelas, nenhuma rolagem horizontal, `historia.html` sem violações. Primeira pintura em ~0,7 s (computador) e ~0,2 s (celular), ~3 MB transferidos na entrada do museu.

| Problema | Onde | Correção |
| --- | --- | --- |
| A oferta automática "O aparelho está com pouco desempenho" abria por cima e fechava a janela que o visitante estava lendo (por exemplo, Ajustes) | Modo Automático em aparelho lento | a oferta espera a janela fechar e só então aparece |
| No celular, fechar uma janela aberta pelo Menu deixava o foco perdido, porque o botão de origem estava escondido dentro do Menu fechado | Passaporte, Visitas, Diário, Inventário, Ranking, Ajustes | o foco volta para o botão Menu |
| Abas do inventário com nome acessível diferente do texto visível | Inventário | ícone oculto para leitores de tela; contagem lida como "3 itens" |
| Prévia 3D marcada como imagem, mas com botões de girar dentro | Objetos e Inventário | a área passou a ser um grupo com nome |
| Botão de câmera do celular ("3ª") com nome que não começava pelo texto visível | Celular | nome passa a começar pelo texto mostrado |
| Contraste 4,2:1 nos avisos de rodapé | Ajustes e Objetos | cor escurecida para mais de 4,5:1 |

Depois das correções a auditoria local não encontrou violações em nenhuma das janelas, nas duas larguras.
