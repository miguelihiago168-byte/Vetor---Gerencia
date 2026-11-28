# HSE — Etapa 2 web

## Operação

O módulo usa os cadastros, autorização de obra, configuração HSE e estrutura PostgreSQL existentes. A navegação por obra reúne riscos, APRs e modelos, checklists e inspeções, observações, ações e relatórios. As relações com EAP, RDO, ativos e RNC são informativas: não alteram os registros vinculados. Os registros HSE associados também podem ser consultados na atividade da EAP e no RDO. Vínculos com RNC exigem a permissão de consulta de RNC e acesso à mesma obra; edições por usuários sem essa permissão preservam os vínculos existentes.

APRs possuem etapas ordenadas, múltiplos perigos, controles, avaliação inicial e residual prevista pela matriz fixada no documento. É necessário avaliar cada perigo antes do envio à revisão. Modelos criam documentos específicos da obra e não os aprovam. Inspeções fixam a versão e os itens do checklist; respondem conforme, não conforme, não aplicável ou não verificado. Fotos e documentos ficam protegidos no PostgreSQL. Modelos ativos podem ser compartilhados explicitamente no tenant e copiados como rascunho para outra obra; dados estruturados de local, empresa e vínculos de risco são removidos da cópia compartilhada, mas o usuário deve revisar o texto livre antes de compartilhá-la.

Observações são independentes de acidentes e podem registrar providências e necessidade ou decisão de interrupção. A decisão registrada identifica o usuário autorizado e a data; o sistema não libera ou bloqueia automaticamente o trabalho. Uma não conformidade de checklist pode originar observação, que por sua vez pode originar ações.

Todas as ações exigem responsável e prazo. Nesta implementação a verificação por usuário autorizado distinto do executor é exigida para **todas** as ações, independentemente da criticidade; evidência ou justificativa é exigida no envio para verificação. Devoluções e alterações ficam no histórico. Alertas são derivados da situação e não criam notificações duplicadas; um item crítico de inspeção deixa de gerar alerta de tratamento quando há observação vinculada encerrada e ação vinculada concluída com verificação. Isso não representa liberação de atividade.

## Revisões, permissões e documentos

As tabelas operacionais registram versões imutáveis de dados e eventos com usuário e horário. APRs aprovadas, inspeções concluídas e versões de checklist permanecem consultáveis; uma revisão ou retificação cria versão posterior. O PDF pode ser emitido para uma versão anterior, com evidências existentes até aquela versão. Ações são apresentadas no relatório conforme os vínculos existentes na emissão. Documentos não aprovados são identificados; aprovações registradas não constituem assinatura digital qualificada nem substituem Permissão de Trabalho.

O backend combina acesso à obra, tenant e RBAC. Os perfis Gestor Geral, Gestor da Obra e ADM recebem as capacidades de gestão operacional, aprovação de APR e verificação de ação. O responsável HSE designado pode gerenciar os dados da obra, mas aprovação e verificação continuam exigindo suas capacidades específicas. A opção `separar_papeis_hse` exige autor, revisor e aprovador distintos em riscos e APRs. Todas as relações e arquivos são verificados no escopo da obra; os modelos compartilhados são restritos ao tenant.

As APIs autenticadas são organizadas sob `/api/hse/riscos/:projetoId` e `/api/hse/operacional/:projetoId`. A primeira oferece metodologia, listagem, cadastro, edição de rascunho, transições, revisões e evidências de riscos. A segunda oferece `registros`, `registros/:id/transicao`, `registros/:id/revisao`, evidências e PDF por versão, `referencias`, `relacionados/:tipo/:id`, `modelos-compartilhados`, `indicadores` e `relatorios`. Os retornos de listas são paginados com `limit`, `offset` e `X-Has-More`. O PDF e os downloads exigem a mesma autorização da obra.

## Indicadores e relatórios

- Conformidade: itens conformes divididos pelos efetivamente avaliados; não aplicáveis não entram no denominador e não verificados aparecem separadamente. Um resultado de 100% entre avaliados não é apresentado como conformidade integral quando há itens não verificados.
- Plano de inspeção: inspeções planejadas com prazo no período e concluídas até o prazo, dividido pelas planejadas com prazo no período. Extraordinárias são contabilizadas separadamente.
- Encerramento de ações: encerradas no período divididas pelas elegíveis — abertas no início ou criadas durante o período, sem as canceladas. Denominador zero é apresentado como sem dados.

Os cartões de situação são calculados na data final; o painel e os relatórios permitem escolher o período. Relatórios de riscos, APRs, inspeções, observações, ações e pendências podem ser consultados e exportados em CSV, com filtros aplicáveis aos campos de cada registro. Indicadores do período também podem ser exportados. `services/hseOperacionalIndicadores.js` contém a consolidação reutilizável para futura integração ao Relatório Semanal, cujo fluxo e PDF não foram alterados.

Os dados dos rascunhos de risco não foram versionados a cada edição. Se uma consulta histórica não conseguir reconstruir o rascunho conhecido naquela data, o painel e o relatório informam a indisponibilidade e podem usar uma revisão aprovada anterior. Dados inexistentes não são tratados como ausência de risco.

## Banco, implantação e reversão

As migrations incrementais são `000040_hse_riscos`, `000041_hse_operacional`, `000042_hse_risco_evidencias`, `000043_hse_modelos_compartilhados`, `000044_hse_risco_eap` e `000045_hse_risco_em_revisao`. Elas criam inventário, versões, eventos, evidências, modelos e relações, com índices e RLS por tenant. A migration de vínculos cria índice de escopo da EAP e preserva um snapshot da atividade quando o vínculo perde a atividade original. A inicialização não executa migrations automaticamente.

Antes de implantar, fazer backup do PostgreSQL e ensaiar as migrations em homologação, incluindo os documentos armazenados no banco. Para reversão sem perda, restaurar o backup anterior e reverter a aplicação em conjunto; excluir as novas tabelas eliminaria seus registros e histórico. O localhost de desenvolvimento usa essas migrations aplicadas.

## Entrega técnica

- Novos arquivos de backend: `routes/hse_riscos.js`, `routes/hse_operacional.js`, `services/hseRiscos.js`, `services/hseOperacional.js`, `services/hseOperacionalIndicadores.js` e migrations `000040` a `000045`.
- Novos arquivos web: `pages/HSERiscos.jsx`, `pages/HSEOperacional.jsx`, `pages/HSEOperacional.css`, `pages/HSEOperacionalDashboard.jsx`, `pages/HSERelatorios.jsx` e `components/HSEVinculos.jsx`.
- Arquivos existentes alterados para integração: `backend/middleware/rbac.js`, `backend/routes/hse_fundacao.js`, `backend/server.js`, `frontend/src/pages/HSE.jsx`, `HSE.css`, `HSEFundacao.jsx`, `RDODetalhes.jsx`, `components/SidebarLinks.jsx`, `components/eap/EapEditor.jsx` e `EapTable.jsx`.
- Testes novos: `hseRiscos.test.js`, `hseRiscosRoute.test.js`, `hseOperacional.test.js` e `hseOperacionalRoute.test.js`. Os testes existentes `hseFundacaoRoute.test.js`, `hseBootstrapDatabase.test.js` e `hseFullStackWorker.test.js` foram ampliados.
- Os modelos persistentes incluem metodologia, risco, revisão, histórico, evidência e vínculo EAP; registro operacional, versão, evento, evidência e relação; e modelo compartilhado por tenant. Ações usam registros próprios preparados para integração futura, pois o fluxo existente de Qualidade está incorporado à RNC e não oferece serviço genérico independente.
- Tabelas de riscos: `hse_metodologias_risco`, `hse_riscos`, `hse_risco_revisoes`, `hse_risco_historico`, `hse_risco_evidencias` e `hse_risco_eap_links`. Tabelas operacionais: `hse_operacionais`, `hse_operacional_versoes`, `hse_operacional_eventos`, `hse_operacional_evidencias`, `hse_operacional_relacoes` e `hse_modelos_compartilhados`. Revisões e relações carregam o escopo de tenant e obra; as relações operacionais registram a versão de origem.
- Capacidades acrescentadas: `hse.risks.manage`, `hse.risks.approve`, `hse.apr.manage`, `hse.apr.approve`, `hse.inspections.manage`, `hse.observations.create`, `hse.actions.manage` e `hse.actions.verify`. A consulta utiliza a permissão HSE e o acesso à obra existentes.
- Os cenários executados cobrem matriz configurável, alterações de critérios, aprovação e revisão, segregação de funções, anexos, validação de escopo, permissão e preservação de vínculo com RNC, RLS, APR com múltiplas páginas, inspeção, verificação de ações, compartilhamento entre obras e isolamento entre empresas. Também foram executadas regressões existentes de HSE, EAP, RDO, Relatório Semanal, folhas de verificação, cockpit e RLS.
- A interface foi exercitada contra API autenticada e PostgreSQL descartável: criação de APR, revisão, inspeção e conclusão, além de layouts em larguras de desktop e navegador estreito. O build de produção passou; o Vite ainda informa o aviso de bundle superior a 500 kB.

## Limites

Não foram adicionados aplicativo móvel ou operação offline. A Etapa 2 não implementa PT completa, gestão completa de EPI/EPC, treinamentos e DDS, investigação de acidentes, saúde ocupacional ampliada, gestão ambiental detalhada ou assinatura qualificada. As avaliações e verificações são registros de decisões humanas; não substituem os procedimentos e competências da organização.
