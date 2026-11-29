# E-mail pessoal por conta de usuário

A caixa de e-mail pertence ao usuário que a configurou, dentro do tenant
ativo. O tipo de perfil não concede acesso à caixa de outra pessoa: ADM,
gestores e usuários do mesmo perfil têm ambientes separados.

## Isolamento

- `email_accounts` contém a configuração pessoal, com unicidade por
  `(tenant_id, owner_user_id)`. Senhas continuam cifradas e não são retornadas.
- Configuração, teste SMTP, envio, histórico, recebidos, modelos, leitura,
  favoritos, exclusão e arquivos usam a identidade autenticada no servidor.
  Um identificador de proprietário enviado pelo cliente não concede acesso.
- O banco aplica RLS por proprietário, adicional ao isolamento por tenant.
  As rotas também filtram explicitamente o usuário, inclusive no localhost
  quando a conexão de desenvolvimento tem privilégios elevados.
- Arquivos novos têm registro de proprietário em `email_private_files`.
  Conhecer o caminho de um arquivo de outra pessoa não permite acessá-lo.
- A sincronização IMAP distingue conta, servidor/login/pasta, UIDVALIDITY e
  UID. Uma mudança de geração não apaga os recebidos anteriores nem afeta
  outras caixas.
- A tela de e-mail reinicia seu estado ao mudar de usuário ou tenant.
- O cockpit consulta `GET /api/email/summary?inicio=...&fim=...`, com totais de
  não lidos e importantes atuais, enviados e falhas do período. A consulta
  agrega todos os registros autorizados, sem depender das páginas carregadas
  na caixa. Abrir o cockpit não dispara sincronização IMAP ou envio SMTP.

## Migração e preservação

Aplicar `npm run migrate` no backend antes de iniciar a versão atualizada.
As migrations `000052_email_pessoal` e `000053_email_legado_interno` são
transacionais e acrescentam as tabelas, colunas, índices e políticas de isolamento.

A configuração legada não é copiada nem atribuída automaticamente a uma conta
pessoal. O criador registrado pode ser diferente de quem configurou a caixa
posteriormente; ele não comprova a propriedade das credenciais atuais. A
configuração permanece preservada em `email_config`, sem dono pessoal confirmado.
Histórico enviado e modelos mantêm seus
respectivos autores. Recebidos antigos não possuem identificação confiável de
caixa: permanecem no banco, sem proprietário, fora das listas e contagens
pessoais. Arquivos legados sem proprietário também não são redistribuídos.
Qualquer atribuição futura requer confirmação explícita do dono e revisão dos
registros. Não há redistribuição por cargo, perfil ou privilégios de ADM.

A configuração legada `email_config` foi preservada para o caminho interno
de mensagens automáticas. Alterar uma configuração pessoal não a modifica.
Rascunhos locais usam chaves de usuário e tenant. Rascunhos antigos com chave
compartilhada permanecem preservados no navegador, sem atribuição automática.

## Ponto a olhar: remetente de mensagens automáticas

**Decisão pendente, solicitada pelo usuário:** definir a conta técnica ou o
remetente autorizado de recuperação de senha e demais avisos automáticos.
O usuário ainda não escolheu esse comportamento. Esta entrega preserva o
transporte legado nesses fluxos e não escolhe uma caixa pessoal como novo
remetente automático.

Uma próxima etapa deve definir credenciais, responsáveis, autorização de uso,
tratamento de falhas e transição do legado, incluindo verificação da entrega
de recuperação de senha em produção.

## Testes

No backend, com banco local migrado e dois usuários ativos no mesmo tenant:

```powershell
$env:RUN_DATABASE_TESTS = '1'
npm run test:email-personal-db
```

O teste exige uma conexão de manutenção capaz de preparar fixtures e assumir
o papel `gestao_app`. Todas as alterações são revertidas por `ROLLBACK`;
SMTP e IMAP são simulados. São verificados usuários do mesmo perfil, isolamento
por tenant, IDs diretos, arquivos, configurações, modelos, resumo, transporte
pessoal e preservação de gerações IMAP. Os arquivos temporários criados pelo
teste são removidos ao terminar.

A regressão de migração executa `000052_email_pessoal` em um schema efêmero,
dentro de um `SAVEPOINT` na mesma transação. A fixture reproduz A como criador
e B alterando as credenciais depois, verifica que nenhuma conta pessoal é
criada e que o legado permanece intacto e sem atribuição. O schema é revertido
antes dos demais testes; as migrations e contas pessoais do schema público
não são reaplicadas nem alteradas por essa verificação.
