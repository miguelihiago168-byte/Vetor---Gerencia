# Fundação HSE por obra

## Operação

A área HSE de uma obra reúne visão geral, vínculos, planejamento e configurações. O cadastro existente de usuários e mão de obra continua sendo a fonte das pessoas; os vínculos HSE registram mobilização, empresa, função e atividades em cada obra. Alterações de perfil e desmobilizações produzem versões, preservando o histórico disponível.

As configurações incluem segmento, país, responsáveis, validadores, profissionais autorizados para saúde ocupacional, riscos preliminares, metas e parâmetros de alerta e horas. Modelos de requisitos são sugestões para revisão: não afirmam obrigatoriedade legal ou contratual. Requisitos podem ser aplicados por função e tipo de atividade. Uma atividade não informada deixa a aplicabilidade como não avaliada, salvo decisão explícita de não aplicação.

Evidências podem ser referências HTTPS ou arquivos PDF, PNG e JPEG de até 10 MB. Os arquivos ficam no PostgreSQL, não na rota genérica de uploads. O download verifica autenticação, tenant, obra e capacidade HSE; as substituições geram novos registros. Exames, diagnósticos e prontuários não devem ser anexados. O registro mínimo de aptidão aceita somente situação e validade e exige designação separada por obra.

O acesso segue o RBAC e a autorização de obra existentes. Um responsável HSE ou validador designado pode acumular essa atribuição com outro perfil; acesso exclusivo à saúde não concede acesso ao dashboard ou aos documentos gerais. Designações não dispensam o vínculo do usuário com a obra quando o perfil existente exige esse vínculo. A desmobilização e as alterações de requisitos, avaliações, configurações e planejamento são rastreáveis.

## Indicadores e histórico

- A conformidade é calculada na data final: regulares divididos por avaliados. Sem requisitos ou avaliação suficiente não há regularidade presumida. Requisitos alterados precisam de nova avaliação; conformidade documental não concede autorização operacional.
- O efetivo planejado vem das previsões HSE, o mobilizado dos vínculos explícitos e o presente dos RDOs aprovados. Média, pico e pessoas únicas são distintos. A divisão por planejamento zero é não aplicável.
- As horas usam horários individuais válidos de RDOs aprovados, deduplicados por identidade e dia. As categorias configuradas na data final são aplicadas ao período consultado e ao período anterior equivalente; a jornada de referência não substitui os apontamentos reais.
- Vencimentos e pendências são calculados a partir das versões disponíveis. Os alertas são derivados na consulta e deixam de aparecer quando a condição é resolvida. Dados ausentes ou conflitantes são apresentados como insuficientes.
- Os registros do RDO que não identificam inequivocamente a pessoa não são associados por nome. Novos apontamentos mantêm o identificador ao selecionar um cadastro sem ambiguidade. Dados antigos sem vínculo ou horários confiáveis podem permanecer sem indicador.
- A desativação de previsões passa a registrar data e responsável. Para revisões anteriores à migration, cuja data de desativação não foi registrada, o planejamento histórico afetado é apresentado como indisponível até o marco da migration, sem reconstrução presumida.
- O dashboard aceita até 366 dias por consulta. A data de referência usa `APP_TIME_ZONE` ou `America/Sao_Paulo` por padrão.

`services/hseConsolidacaoPeriodo.js` disponibiliza `consultarIndicadores`, `consultarConformidade` e `consolidarHsePeriodo` com consultas injetadas, permitindo seu uso futuro em um snapshot do Relatório Semanal. A rota autenticada `/api/hse/fundacao/:projetoId/resumo-periodo` expõe a consolidação para usuários autorizados. O PDF atual não foi alterado.

As atividades HSE permanecem independentes da EAP nesta etapa; uma associação futura deverá preservar o escopo de tenant e obra. A integração futura com ações corretivas pode reutilizar o mecanismo existente após definição dos fluxos HSE, sem gerar RNC automaticamente. Inspeções futuras podem referenciar os ativos existentes sem alterar seu cadastro.

## Migration, implantação e reversão

A migration incremental `000039_hse_fundacao` cria as tabelas versionadas, anexos e aptidões, suas chaves compostas, índices e políticas RLS por tenant. Também acrescenta data e autor de desativação às previsões. O bootstrap de banco vazio foi corrigido para criar `ativo` como inteiro nas tabelas de tenant, compatível com os dados e consultas existentes.

Antes da implantação, fazer backup do PostgreSQL e ensaiar as migrations no ambiente de homologação. Os documentos HSE estão no banco e precisam fazer parte do backup. Para reversão sem perda, restaurar o backup anterior e reverter a aplicação em conjunto; remover as tabelas eliminaria documentos e histórico. A migration não é aplicada automaticamente na inicialização da aplicação.

## Verificação

Os testes cobrem regras de conformidade, planejamento histórico e horas, identidade no RDO, arquivos, acesso por obra e perfil, RLS e fluxos existentes. `tests/hseBootstrapDatabase.test.js` cria banco e papel exclusivos e descartáveis, executa o bootstrap e todas as migrations, testa o fluxo autenticado e remove ambos ao final. Com `HSE_VISUAL_URL` apontando para o frontend de teste, valida também a interface conectada à API real em desktop e celular.
