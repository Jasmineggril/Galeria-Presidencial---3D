# Ranking dos Exploradores da História, contas e perfis

Versão 0.14.0 · 12/12/2026

Este documento descreve o sistema de ranking e conquistas, a evolução do cadastro, do login e do perfil, os tipos de perfil (visitante, estudante e professor), a área administrativa e os testes. Também indica o que depende de infraestrutura que ainda não existe na publicação.

## 1. Situação por ambiente

| Ambiente | O que funciona |
|---|---|
| Publicação estática (Vercel, sem backend) | Visita como convidado. Pontuação, nível, medalhas, missões e passaporte **locais e demonstrativos**, salvos só no navegador. O "ranking" mostra apenas a entrada deste dispositivo, com o rótulo de demonstrativo. Cadastro, login e recuperação aparecem como indisponíveis. |
| Com o backend `server/server.js` | Contas, sessões, perfil, ranking real (geral, semanal, mensal e por sala), turmas, área administrativa, exportação e exclusão de dados. Pontos calculados e validados pelo servidor. |

Nenhum participante fictício é exibido como real.

## 2. Pontuação

As regras ficam em `dist/ranking.js`, um módulo puro usado pelo site (convidado) e pelo servidor (conta). O navegador envia somente **ações**; os pontos são calculados a partir delas.

| Atividade | Pontos | ID da recompensa (conta uma vez) |
|---|---|---|
| Conhecer um presidente pela primeira vez (abrir a ficha) | 10 | `meet:<presidente>` |
| Concluir um quiz (cada sala e a revisão geral) | 50 | `quiz:sala-N` / `quiz:geral` |
| Acertar uma questão na primeira tentativa | 20 | `first:<questão>` |
| Explorar todos os presidentes de uma sala | 50 | `explore:sala-N` (derivada) |
| Concluir uma missão histórica: sala explorada e ≥ 80% no quiz da sala | 100 | `mission:sala-N` (derivada) |
| Finalizar a visita às seis salas: entrar nas seis salas e conhecer ao menos um presidente em cada | 200 | `tour:seis-salas` (derivada) |

Máximo possível: **3.010 pontos** (36×10 + 7×50 + 60×20 + 6×150 + 200).

### Níveis

| Nível | A partir de |
|---|---|
| Iniciante da História | 0 |
| Aprendiz da República | 300 |
| Explorador Histórico | 900 |
| Guardião da Memória | 1.700 |
| Mestre da História Brasileira | 2.500 |

### Conquistas (medalhas)

Primeiro encontro, Curiosidade histórica (12 presidentes), Galeria completa (36), Primeiro quiz, Mente afiada (10 acertos na 1ª tentativa), Memória viva (30), Primeira missão, Missões da República (6), Percurso completo e Revisão de mestre (80% na revisão geral).

### Regras de integridade

- Cada recompensa tem um ID estável e só conta uma vez por conta. Recarregar a página, reabrir uma ficha ou refazer um quiz não gera pontos novos.
- As respostas do quiz são enviadas como **texto da alternativa** (a ordem é sorteada) e conferidas contra o banco de questões. O servidor recusa questões de outra sala, questões repetidas, alternativas inexistentes e quantidade errada de questões.
- "Primeira tentativa" é a primeira vez que a conta responde aquela questão. Errar e depois acertar não dá os 20 pontos.
- Missões, exploração e percurso completo são **derivados** pelo servidor. Não podem ser pedidos diretamente.
- Um quiz enviado menos de 15 s depois do anterior é recusado (proteção contra automação).
- `PUT /progress` descarta os campos `score` e `wallet`. A carteira educativa continua igual: este trabalho não altera nenhuma regra de `wallet.js`.
- Ações recusadas ficam registradas no log técnico (`score-rejected`).

### Empates e períodos

- Classificação "1, 1, 3": quem tem a mesma pontuação fica na mesma posição. Dentro do empate, aparece antes quem chegou primeiro àquela pontuação; depois, a ordem alfabética do apelido.
- Semanal: a semana começa na segunda-feira às 00h (horário de Brasília). Mensal: o mês começa no dia 1 às 00h.
- Classificação por sala: soma só as recompensas daquela sala. O percurso completo e a revisão geral não pertencem a nenhuma sala.

### Limite conhecido

O banco de questões é público (fica no código do site). Uma pessoa com conhecimento técnico pode enviar respostas corretas sem estudar. Como tudo conta uma única vez, isso só faz chegar ao máximo mais rápido, sem ultrapassá-lo. "Conhecer um presidente" é declarado pelo navegador e vale no máximo 360 pontos. Para eliminar esse limite, o servidor precisaria guardar as questões e sortear cada sessão de quiz.

## 3. Cadastro, login e sessões

- Campos: nome, apelido público exclusivo, e-mail, tipo de perfil, senha com confirmação, aceite dos termos de uso e da política de privacidade (obrigatório) e consentimento **separado e opcional** para o ranking público.
- Senha: de 8 a 128 caracteres, com letras e números, e um indicador visual de força. Botão para mostrar ou ocultar senha em todos os campos de senha.
- Apelido: de 3 a 20 caracteres, sem espaços nem e-mail. Lista mínima de termos reservados ou impróprios. A exclusividade não diferencia maiúsculas, acentos nem os separadores `._-`. A disponibilidade é verificada durante a digitação (`GET /auth/nickname`).
- Validação em tempo real depois que o campo é tocado, com `aria-invalid`, mensagens ligadas por `aria-describedby` e anunciadas por `aria-live`. O servidor valida tudo de novo.
- Senhas: hash `scrypt` com sal, só no servidor. Nunca aparecem no navegador nem em logs.
- Sessões: o token aleatório de 256 bits é guardado no servidor **somente como hash SHA-256**. A sessão vale 7 dias (`GP_SESSION_TTL_HOURS`). Sessões expiradas ou revogadas são removidas. Uma resposta 401 encerra a sessão local e pede novo login.
- Tentativas excessivas: limite por IP (`GP_RATE_SIGNUP`, `GP_RATE_SIGNIN`) e bloqueio de 15 minutos por conta após 5 senhas erradas. A mensagem de erro não revela se o e-mail existe, e o tempo de resposta é equalizado.
- Alteração de senha: exige a senha atual e encerra as outras sessões.
- Recuperação de senha: **não há serviço de e-mail configurado**. A interface informa isso e não simula um envio. O pedido fica registrado e a resposta é igual para e-mails existentes e inexistentes.
- Conta suspensa: não entra, e as sessões ativas são encerradas.

## 4. Perfil de explorador

Mostra o apelido, o nome, o tipo de perfil, o avatar, a data de ingresso, o nível, os pontos, a posição (quando a pessoa participa), as salas visitadas, os quizzes, as missões e as medalhas. O passaporte histórico (🏆 no menu e no HUD) acrescenta as posições semanal e mensal, o diário de descobertas e o histórico de pontuação.

Também é possível:
- editar nome, apelido, tipo de perfil e participação no ranking;
- trazer o progresso de convidado para a conta, **com confirmação**, uma única vez. Entram só os presidentes conhecidos e as salas visitadas; respostas de quiz não são trazidas e nada conta em dobro;
- alterar a senha;
- baixar os próprios dados em JSON (sem o hash da senha);
- excluir a conta com todos os dados: progresso, pontuação, carteira, sessões e vínculos com turmas.

## 5. Visitante, estudante e professor

- O tipo de perfil **não** dá nenhum privilégio. O papel (`role`) continua `visitor`.
- Professor: fica com o status `pending` até que um administrador aprove. Só depois pode criar turmas, propor atividades (quiz, missão ou visita, por sala) e ver o progresso dos alunos vinculados: nome, pontos, nível, salas, quizzes e missões. **Nunca vê o e-mail.**
- Estudante: entra em uma turma com um código de 6 caracteres. Se for menor de 18 anos, precisa declarar a autorização do responsável. Pode sair da turma quando quiser.
- O servidor confere em cada rota se a pessoa é dona da turma. Outro professor aprovado não gerencia turma alheia.
- **Pendente (jurídico):** a declaração de autorização é feita por quem usa o site. Para turmas reais com menores, a instituição precisa de um processo formal de consentimento dos responsáveis (LGPD, art. 14).

## 6. Área administrativa (`admin.html`)

- O acesso é verificado no servidor em cada chamada (`role === 'admin'`). Mudar variáveis no navegador não concede acesso.
- Funções: gestão de contas (suspender e reativar), aprovação de professores, moderação de apelidos (ocultar do ranking), controle de permissões (conceder e remover o papel de admin, sem poder alterar o próprio papel), funcionamento do ranking (participantes, recompensas aceitas e recusadas, logins com falha em 24 h), logs técnicos e conteúdo do acervo.
- Logs: tipo de evento, data e ID interno. Sem e-mails, senhas nem tokens. Limite de 1.000 registros.
- O primeiro administrador continua sendo criado pela linha de comando: `node server/server.js --promote email`.

## 7. Rotas novas do backend

| Rota | Descrição |
|---|---|
| `GET /auth/nickname?value=` | Disponibilidade do apelido |
| `POST /auth/password` | Alterar senha |
| `PUT /me` · `DELETE /me` · `GET /me/export` | Editar perfil, excluir conta, exportar dados |
| `POST /score/actions` | Enviar ações educativas (até 20 por chamada) |
| `GET /score/me` | Passaporte e posições |
| `POST /score/import` | Migração do convidado (uma vez) |
| `GET /ranking?period=all\|week\|month&room=1..6` | Classificação pública (até 50 entradas e a posição própria) |
| `GET/POST /classes`, `POST /classes/join`, `POST /classes/:id/leave`, `POST /classes/:id/activities`, `DELETE /classes/:id[/members/:userId]` | Turmas |
| `GET /admin/users`, `POST /admin/users/:id`, `GET /admin/ranking`, `GET /admin/logs` | Administração |

## 8. Arquivos

| Arquivo | Papel |
|---|---|
| `dist/ranking.js` | Regras puras de pontuação, níveis, conquistas, missões e empates |
| `dist/score-store.js` | Pontuação local (convidado) ou pelo servidor (conta), com fila sem rede |
| `dist/explorer-ui.js` | Cadastro, login, perfil, turmas, passaporte e ranking |
| `dist/forms.js` | Validação compartilhada entre site e servidor (senha, apelido, força) |
| `dist/account.js` | Cliente da API (`api()`), perfil, senha, exportação e exclusão |
| `dist/admin.js` | Painel administrativo verificado no servidor |
| `server/server.js` | Rotas, sessões com hash, bloqueios, ranking, turmas e logs |

## 9. Testes

Executado em 12/12/2026 com `npm run check`: **127 testes, 127 aprovados, 0 falhas.** Eram 96 antes deste trabalho; 31 são novos.

| Arquivo | O que cobre |
|---|---|
| `tests/ranking.test.js` (13) | Tabela de pontos, duplicidade e recarregamento, primeira tentativa, quiz inválido, sessões reais embaralhadas, anti-automação, missões e percurso derivados, níveis, empates, janelas semanal e mensal, pontos por sala, normalização contra injeção, validação de formulários |
| `tests/score-store.test.js` (6) | Persistência do convidado, ranking demonstrativo sem participantes fictícios, isolamento entre contas no mesmo navegador, fila sem rede, detecção do progresso para migração, conversão do quiz em ação |
| `tests/accounts-ranking.integration.test.js` (12) | Cadastro inválido, apelido e e-mail duplicados, token só como hash, sessão expirada, logout, bloqueio por tentativas, alteração de senha, pontos ignorados do cliente, privacidade do ranking (sem nome nem e-mail; só optantes), períodos e sala, isolamento entre contas, migração única, permissões de professor e de turma, autorização para menores, moderação, suspensão, logs sem dados sensíveis, exportação e exclusão (LGPD) |
| Testes anteriores | Continuam passando. O cadastro dos testes antigos recebe apelido e aceite padrão (`tests/backend.integration.test.js`), e a mensagem de senha mínima passou de 6 para 8 caracteres (`tests/avatar-busts.test.js`). |

Verificação manual no navegador embutido (Chromium, com o backend local):
- Convidado: ganho de pontos ao abrir uma ficha (junto com o crédito da carteira, que não mudou), passaporte e aviso de pontuação local.
- Conta: validação em tempo real, indicador de força, cadastro, senha ausente do `localStorage`, pedido de confirmação para migração, ranking real com o próprio visitante destacado, saída da conta, quiz completo pontuando.
- Celular (375×812): ranking e cadastro sem sobreposição, com o botão de fechar no canto superior direito. Um diálogo aberto por vez. Nenhum erro no console.

Não testado: leitores de tela reais (NVDA, VoiceOver), aparelhos físicos, headset de RV e uma auditoria WCAG 2.2 AA formal. A interface usa rótulos, `aria-*`, foco visível, navegação por setas nas abas e alvos de 44 px, mas isso não substitui a auditoria.

## 10. O que ainda depende de infraestrutura

- **Backend hospedado** com armazenamento persistente e HTTPS. Sem ele, a publicação continua só com o modo convidado e a pontuação demonstrativa.
- **Provedor de e-mail** para recuperação de senha e confirmação de e-mail.
- **Banco de dados** de verdade (o arquivo JSON com trava serve a um único processo). Para várias instâncias, o limite de tentativas também precisa sair da memória.
- **Cookies `HttpOnly`**: hoje o token fica no `localStorage` (Bearer). Com o backend no mesmo domínio do site, o ideal é uma sessão por cookie `HttpOnly; Secure; SameSite`, junto com uma CSP.
- **Processo formal** de consentimento dos responsáveis por menores e revisão jurídica dos termos e da política de privacidade.
- **Moderação** de apelidos além da lista mínima de termos.
