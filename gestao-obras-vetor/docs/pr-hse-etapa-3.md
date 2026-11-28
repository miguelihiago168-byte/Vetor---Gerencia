## Resumo

Consolida o HSE web na identidade e navegação da Vetor e acrescenta controles operacionais por obra, preservando os fluxos existentes.

## O que foi feito

- Unifica a navegação, organiza o painel e as configurações e oferece modelos editáveis e curtos de inspeção por frente de serviço.
- Implementa DDS, PT, treinamentos, EPI/EPC, incidentes, meio ambiente e resíduos, reutilizando pessoas, requisitos, documentos e ações existentes.
- Integra indicadores autorizados ao dashboard e opcionalmente ao Relatório Semanal. Acrescenta permissões, ativação por obra e RLS para incidentes.

## Validação

- Testes de serviços, rotas, permissões, RLS e regressão dos módulos relacionados; bootstrap e fluxo autenticado em PostgreSQL isolado.
- Build do frontend e inspeção visual de PDFs de DDS, PT e Relatório Semanal.
- Migrações locais aplicadas; status sem pendências.

## Riscos e pendências

- Revisar modelos de inspeção e autorizações conforme cada obra; ativar as funções desejadas na configuração.
- A confirmação eletrônica não é assinatura qualificada; devolução/substituição de EPI encerra a entrega integral e não movimenta estoque.
- O build informa aviso de tamanho de bundle do Vite. Consulte `docs/hse-etapa-3.md` para limites, implantação e rollback.

## Evidências visuais

Fluxos e PDFs inspecionados localmente; screenshots não incluídas na PR.
