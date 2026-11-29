# Preferências de trabalho neste projeto

- Desenvolva as alterações do sistema diretamente em `gestao-obras-vetor`, no diretório principal deste repositório. Não crie nem utilize worktrees, clones ou ambientes paralelos para implementar ou apresentar alterações, salvo pedido explícito posterior do usuário.
- Mantenha o localhost do projeto principal atualizado para que o usuário possa acompanhar o trabalho, preservando os dados e arquivos existentes.

## Aceite, publicação e deploy

- Quando o usuário aceitar explicitamente a entrega atual (por exemplo, "a solução foi aceita", "solução aceita" ou "sim, foi aceita" em resposta à entrega), delegue a conclusão ao agente `release_vetor`, definido em `.codex/agents/release-vetor.toml`. Se o cliente ainda não tiver descoberto esse perfil, leia o arquivo e repasse suas instruções a um único subagente com o contexto da entrega aceita.
- O aceite autoriza, para essa entrega e este repositório, revisar e selecionar arquivos, validar, fazer commit e push, criar/atualizar a PR, integrar na `main`, acompanhar o GitHub Actions até o deploy e executar a limpeza posterior descrita no perfil. Não encerre apenas dizendo que a branch está pronta para publicação manual. Essa autorização específica prevalece sobre o encerramento manual da skill genérica `git-workflow-pr`.
- Uma frase citada em instruções, um exemplo, condição futura, negação ou aceite de outro assunto não dispara publicação. Não publique código acrescentado depois do aceite que extrapole o pedido; correções necessárias para validar ou publicar a mesma entrega permanecem no escopo.
- Publique apenas arquivos necessários à solução aceita: código, testes úteis, migrations, dependências/configurações exigidas e documentação durável. Faça staging por caminhos explícitos, nunca com `git add .` ou `git add -A`.
- Após o deploy confirmado, remova somente artefatos descartáveis que a execução criou ou cuja propriedade pelo trabalho esteja comprovada. Preserve dados, uploads, `.env`, dependências do localhost e alterações/arquivos anteriores de outros trabalhos. Não use limpeza global, reset destrutivo ou stash automático para obter um status vazio.
- Se houver falha real de autenticação, proteção da branch, revisão obrigatória, conflito de escopo ou falha do Actions, informe a etapa e o motivo; não contorne as proteções nem anuncie deploy concluído.
