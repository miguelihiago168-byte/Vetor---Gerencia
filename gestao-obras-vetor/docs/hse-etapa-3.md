# HSE — consolidação da versão web

## Resultado e operação

A navegação do HSE usa a barra lateral da Vetor e mantém a seção selecionada na URL. O painel reúne os indicadores no mesmo período. As configurações foram agrupadas e as tabelas extensas de mão de obra podem ser abertas sob demanda.

A biblioteca oferece dez sugestões editáveis de inspeção, com seis verificações cada: frente de obra, altura, escavação, eletricidade, máquinas, içamento, trabalho a quente, ferramentas portáteis, meio ambiente e montagem eletromecânica/solar. A criação gera um rascunho real, que deve ser revisado e ativado. Referências: [Fundacentro — recomendações técnicas](https://www.gov.br/fundacentro/pt-br/centrais-de-conteudo/biblioteca/recomendacoes-tecnicas-de-procedimentos-rtps) e [SUDECAP — Plano de Segurança em Obras](https://prefeitura.pbh.gov.br/sudecap/plano-seguranca-obras-pso). As sugestões não substituem a análise dos riscos e procedimentos da obra.

Foram acrescentados DDS com participantes e reconhecimento individual, PT vinculada à versão aprovada da APR, treinamentos usando requisitos e documentos existentes, entrega e confirmação de EPI, verificações de EPC, incidentes e acidentes, ocorrências ambientais e resíduos. Os registros usam o histórico e as evidências HSE existentes; ações relacionadas reutilizam o plano de ação HSE. A seção opcional do Relatório Semanal usa dados registrados e autorizados no período e preserva o relatório original quando desabilitada.

## Ativação e autorização

Em HSE > Configurações, habilite por obra as funcionalidades necessárias: DDS, PT, treinamentos, equipamentos, incidentes, ambiente e inclusão no Relatório Semanal. Elas começam desabilitadas; desativar uma funcionalidade preserva seus dados. Configure também responsáveis, validadores e pessoas autorizadas a consultar incidentes. A autorização de acesso ao projeto continua necessária.

O backend utiliza as permissões `hse.dds.manage`, `hse.permits.manage`, `hse.permits.approve`, `hse.training.manage`, `hse.ppe.manage`, `hse.incidents.view`, `hse.incidents.manage`, `hse.environment.manage` e `hse.reports.view`. Incidentes exigem autorização explícita na obra; as políticas de linha no PostgreSQL restringem registro, versões, eventos, evidências e pessoas ao usuário autorizado. Relatórios semanais e PDFs omitem os indicadores de incidentes para quem não pode consultá-los, preservando o conteúdo salvo quando outra pessoa edita o relatório.

## Dados, migrações e integrações

As migrações incrementais `000046_hse_dds` a `000051_hse_incidentes_rls` foram aplicadas ao banco local. Elas acrescentam `hse_dds_participantes`, `hse_dds_reconhecimentos`, `hse_pt_apr_links`, `hse_equipamentos_vinculos`, `hse_epi_recebimentos` e `hse_ocorrencia_pessoas`; adicionam campos de treinamento e restrição operacional às tabelas existentes e políticas restritivas de acesso aos incidentes. Não há exclusão de tabelas ou dados.

O módulo reutiliza projetos, vínculos de colaboradores, requisitos, documentos, APR, inspeções, ações e histórico HSE. RDO e EAP permanecem fontes e referências: uma PT não altera aprovação, avanço, datas ou dependências. Os equipamentos podem referenciar insumos ou ativos existentes sem movimentar estoque. Qualidade mantém suas não conformidades separadas das ocorrências HSE.

Os principais arquivos estão em `backend/routes/hse*.js`, `backend/services/hse*.js`, `backend/routes/relatorio_semanal.js`, `backend/services/relatorioSemanalPdf.js`, `backend/scripts/migrations/000039*` a `000051*`, `frontend/src/pages/HSE*`, `frontend/src/pages/hseModelosInspecao.js`, `frontend/src/components/SidebarLinks.jsx` e `frontend/src/pages/RelatorioSemanal.jsx`. As etapas anteriores e seus testes e documentos permanecem no repositório. A relação completa de arquivos pode ser consultada com `git status --short` e `git diff`.

## Limites operacionais

- A exclusão definitiva de uma obra com metodologias, riscos ou registros operacionais HSE vinculados é bloqueada por integridade referencial (`409 PROJECT_DELETE_DEPENDENCY`). A remoção desse histórico exige uma política específica de retenção e autorização; os dados vinculados são preservados.
- O reconhecimento de DDS e de EPI é individual e depende de usuário vinculado; não é assinatura digital qualificada. Uma pessoa sem acesso pode participar sem confirmação eletrônica presumida.
- A devolução ou substituição encerra a quantidade integral de uma entrega de EPI; registre uma nova entrega separadamente. Não há movimentação automática de estoque.
- A PT expirada ou suspensa não autoriza execução. A versão digital não substitui verificações presenciais e autorizações formais. PDFs históricos são identificados como não vigentes.
- A saúde registra apenas aptidão, validade e categorias operacionais controladas; não é prontuário. Não inclua diagnósticos ou informações clínicas nos textos livres. Ações HSE podem ser visualizadas por pessoas que não veem o incidente: não inclua nelas nomes ou dados sensíveis.
- Indicadores indisponíveis ou sem autorização não são tratados como zero. Contagens representam registros no período, não prova de ausência de eventos. Quando não há histórico suficiente para reconstruir riscos, o relatório informa a limitação.
- O escopo entregue é web; não há aplicativo móvel separado nem modo offline.

## Validação e implantação

Foram executados testes de serviços e rotas HSE, integrações e regressões de RDO, EAP, curva S, qualidade, estoque e Relatório Semanal; testes PostgreSQL com isolamento de tenant e usuários; e fluxo autenticado completo em banco isolado com interface e PDFs. PDFs de DDS, PT e relatório semanal foram inspecionados visualmente. O build web passou com aviso de tamanho de bundle do Vite. As verificações exercitam cenários representativos e não substituem homologação operacional de cada obra.

Para outro ambiente, faça backup e valide as migrações e permissões em homologação antes de aplicá-las. Habilite as funções por obra após configurar os responsáveis. Para reversão, primeiro desative as flags e preserve banco e arquivos; não remova as políticas de proteção de incidentes enquanto houver dados sensíveis. Uma versão antiga do código pode não compreender tipos novos e relatórios antigos podem não aplicar as restrições de apresentação atuais; avalie o acesso antes de qualquer rollback de código.
