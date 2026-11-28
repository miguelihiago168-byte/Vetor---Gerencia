## Resumo

A Etapa 2 acrescenta à fundação HSE o acompanhamento preventivo de riscos, APRs, inspeções, observações e ações por obra, com histórico e acesso por tenant.

## O que foi feito

- Inventário com matrizes versionadas, controles e avaliações inicial, prevista e verificada.
- APRs, modelos compartilháveis, checklists, inspeções com evidências, observações e ações com verificação independente.
- Alertas, indicadores, relatórios CSV, PDFs e vínculos informativos com EAP, RDO, ativos e RNC, respeitando as permissões existentes.
- Migrations incrementais `000040` a `000045`, proteção RLS e permissões específicas no backend.

## Validação

- Testes de regras e rotas dos novos fluxos e da fundação HSE.
- Bootstrap e fluxo autenticado com PostgreSQL descartável, isolamento entre tenants, verificações de evidências e exercícios de APR e inspeção no navegador.
- Regressões existentes de EAP, RDO, Relatório Semanal, folhas de verificação, cockpit e RLS.
- Build do frontend e conferência visual da interface e do PDF de APR.

## Riscos e pendências

- A verificação independente é exigida para todas as ações, inclusive as de criticidade normal.
- Consultas históricas de rascunhos de risco podem indicar dados indisponíveis quando não é possível reconstruir a edição anterior.
- Funcionalidades da etapa futura e aplicativo móvel permanecem fora do escopo; ver `hse-etapa-2.md`.
- O build passa com aviso do Vite sobre bundle superior a 500 kB.

## Evidências visuais

Interface e PDF verificados localmente com dados descartáveis.
