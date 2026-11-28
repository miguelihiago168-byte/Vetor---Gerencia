# HSE — auditoria de consolidação

Auditoria realizada sobre a implementação existente antes das alterações da Etapa 3. O trabalho é no repositório principal e não substitui estruturas existentes.

| Área | Situação encontrada | Base existente ou dependência |
| --- | --- | --- |
| Configuração, vínculos de pessoas e requisitos | Funcional; visualização concentrava muitos formulários | `hse_fundacao`, tabelas `hse_vinculos`, `hse_requisitos`, versões e avaliações |
| Aptidão ocupacional | Funcional no escopo básico | Situação, validade e categoria operacional restrita a profissionais autorizados; sem campo para diagnóstico |
| Riscos, APR, inspeções, observações e ações | Funcional | Rotas `hse_riscos` e `hse_operacional`, versões, evidências e histórico |
| Modelos de inspeção | Parcial | Cadastro e compartilhamento existentes; não havia biblioteca inicial por frente de serviço |
| Navegação | Duplicada e inconsistente | Menu na página e barra lateral; alterações internas não atualizavam sempre a URL |
| Dashboard | Parcial e visualmente fragmentado | Indicadores de pessoas e operacionais em painéis com períodos independentes |
| EAP e RDO | Funcional | Vínculos informativos, sem modificação do avanço ou aprovação |
| Treinamentos | Funcional após implementação; ativação por obra | Utiliza a mesma avaliação, versão do requisito e certificado existentes; registra instituição e data de realização |
| DDS | Funcional após implementação; ativação por obra | Registros operacionais versionados, vínculos existentes, anexos, reconhecimento individual e PDF; migration `000046_hse_dds` |
| PT | Funcional após implementação; ativação por obra | APR aprovada com vínculo à versão, fluxo e prazo, verificações, histórico e PDF; migration `000047_hse_permissoes_trabalho` |
| EPI/EPC | Funcional após implementação; ativação por obra | Entregas e verificações usam pessoas da obra e referências opcionais aos catálogos existentes; migration `000049_hse_epi_epc` |
| Incidentes e acidentes | Funcional após implementação; ativação e autorização por obra | Ocorrência separada, pessoas vinculadas, evidências, ações e verificação; migration `000050_hse_ocorrencias_ambiente` |
| Ocorrências ambientais e resíduos | Funcional após implementação; ativação por obra | Registros próprios versionados, classificação adaptável, evidências e ações existentes |
| Relatório Semanal | Parcial | Serviços de consolidação HSE existentes; seção integrada não implementada |
| Documentos, PDF e alertas | Funcional no escopo existente | Documentos HSE em PostgreSQL, PDFs de APR e inspeção, alertas calculados |
| Isolamento e permissões | Funcional no escopo existente | RBAC, acesso à obra e RLS por tenant; permissões novas da Etapa 3 ainda necessárias |

## Dependências e riscos

Priorizar a navegação e os checklists sem alterar dados existentes. Para novas funcionalidades, definir o modelo de dados e permissões específicos, relacionamentos de obra, histórico, anexos e flags antes de expor fluxos. Reutilizar participantes e requisitos existentes, ações HSE e mecanismos atuais de documentos, PDF e autenticação. Evitar modificar cálculos da EAP, fluxo do RDO ou transações de estoque. Validar novas migrações e cada integração em banco isolado antes de aplicá-las localmente.

As sugestões de inspeção são curtas e editáveis; devem ser revistas em função dos riscos da atividade e dos procedimentos da obra. Fontes consultadas: [Fundacentro — recomendações técnicas](https://www.gov.br/fundacentro/pt-br/centrais-de-conteudo/biblioteca/recomendacoes-tecnicas-de-procedimentos-rtps) e [SUDECAP — Plano de Segurança em Obras](https://prefeitura.pbh.gov.br/sudecap/plano-seguranca-obras-pso).

O DDS pode ser habilitado em Configurações da obra. A participação é vinculada a uma pessoa já mobilizada na data; a confirmação é registrada apenas pelo próprio participante quando ele possui usuário e acesso HSE à obra. Pessoas sem acesso podem constar como participantes, sem reconhecimento eletrônico atribuído a elas. Cada edição cria uma nova versão, que exige novo reconhecimento quando aplicável. A desativação preserva os dados. O painel apresenta a quantidade no período e há exportação em PDF e CSV.

As permissões de trabalho também são habilitadas por obra. A emissão fixa a versão da APR aprovada, exige verificações prévias confirmadas para aprovação e registra decisões no histórico existente. A autorização tem estados e período próprios; depois do término, a situação é apresentada como expirada e a execução não pode ser iniciada. Suspensão não é autorização para continuar. A versão digital não substitui verificações presenciais e autorizações formalmente exigidas. O horário de entrada usa o fuso do navegador; o PDF informa o fuso usado na impressão.

Treinamentos são habilitados por obra e usam requisitos classificados como treinamento, capacitação ou habilitação. O registro utiliza a avaliação e o documento do requisito, incluindo instituição e data de realização; a validação segue os responsáveis já configurados. A migration `000048_hse_treinamentos_saude` acrescenta campos à avaliação existente e uma categoria controlada de restrição operacional à aptidão, mantendo o acesso de saúde restrito. Campos clínicos e texto livre de diagnóstico não são aceitos.

EPI e EPC são habilitados por obra. Entregas de EPI utilizam o vínculo existente do colaborador e podem referenciar insumos e ativos autorizados; a confirmação eletrônica é individual e não é presumida para pessoas sem usuário. A devolução ou substituição encerra a quantidade integral daquela entrega; uma nova entrega deve ser registrada separadamente. Verificações de EPC mantêm versões, podem receber evidências e geram alerta quando a condição está inadequada. Esses registros não movimentam estoque nem substituem os fluxos de ativos.

Incidentes e acidentes exigem ativação e seleção explícita das pessoas autorizadas na configuração. Os dados detalhados, pessoas envolvidas e evidências ficam restritos; os totais de incidentes também são restritos a pessoas autorizadas. Não há campo de diagnóstico ou histórico clínico. Ocorrências ambientais e resíduos usam cadastros próprios, com classificação ambiental livre para adaptação à obra. O encerramento de ocorrências bloqueia ações vinculadas ainda abertas; incidentes também exigem verificador autorizado.

## Situação após a consolidação

A tabela inicial registra a auditoria anterior às mudanças. O dashboard agora reúne os indicadores em um único período, os modelos iniciais de inspeção estão disponíveis para revisão e o Relatório Semanal tem seção HSE opcional e protegida por permissão. A migration `000051_hse_incidentes_rls` acrescenta proteção por usuário e obra no banco para dados de incidentes. As flags são desabilitadas por padrão e os testes de migração e do fluxo autenticado foram executados em banco isolado. Detalhes, limitações e implantação estão em [hse-etapa-3.md](hse-etapa-3.md).
