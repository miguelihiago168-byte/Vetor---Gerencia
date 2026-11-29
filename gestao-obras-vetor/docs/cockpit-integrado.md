# Cockpit integrado da obra

O cockpit em `/projeto/:id` reúne planejamento, operação, HSE, qualidade,
suprimentos, recursos e comunicação. Cada usuário vê os módulos aos quais tem
acesso. A visão geral apresenta indicadores e prioridades; as abas apresentam
gráficos, listas e atalhos para os registros de origem.

## Período e interpretação

- A interface abre nos últimos 30 dias e oferece 7, 30, 90 dias ou intervalo
  personalizado de até 366 dias, com datas inclusivas.
- A aba e o intervalo ficam na URL e no retorno dos módulos.
- Produção, registros de RDO, HH, utilização de equipamentos, recebimentos e
  movimentação HSE referem-se ao intervalo indicado.
- Aprovações abertas, RNCs abertas, ações HSE vencidas, entregas pendentes,
  disponibilidade e mensagens não lidas representam a situação atual. Uma
  pendência antiga não desaparece ao selecionar um período recente.
- Avanço físico, cronograma e prazo contratual são atuais. O início contratual
  vem da data cadastrada no projeto; o início da EAP continua disponível como
  dado de planejamento.
- O efetivo tem a data e o estado do RDO de origem. Sua média é por relatório,
  não uma contagem de pessoas distintas. A distribuição por função considera a
  mão de obra direta do último relatório; HH registrados e HH aprovados são
  apresentados separadamente.
- Folhas de verificação contam uma vez, na revisão vigente, por FIQ ou cadeia
  de revisões legadas. O mesmo cálculo atende os indicadores do módulo.
- Materiais usam RIR e estoque unificado. Ferramentas e equipamentos registrados
  no RDO são apresentados separadamente. Quantidades de unidades diferentes não
  são somadas. Perdas históricas são informativas, sem manter alerta crítico.
- Um SPI igual a 1 indica aderência. Sem série de planejamento, o estado é
  “Sem dados”. Atividades concluídas não compõem pendências críticas.
- Prioridades são ordenadas por gravidade e data; a lista inicial mostra oito
  itens e pode ser expandida. Fontes com falha têm nova tentativa independente.

## Integração

`GET /api/dashboard/projeto/:id/cockpit?inicio=YYYY-MM-DD&fim=YYYY-MM-DD`
aceita datas opcionais em conjunto. Sem datas, mantém o padrão anterior de
sete dias. Intervalos inválidos retornam 400. O projeto e o tenant são
verificados antes das consultas e cada bloco depende da permissão do módulo.

Os campos anteriores foram preservados. Foram acrescentados `period`,
`inspections`, `materials`, `stock` e `communication`; execução inclui
`pending`, `approved_totals`, `by_status` e `daily`. Dados indisponíveis são
`null`, com a fonte em `errors`, sem conversão silenciosa para zero.

Detalhes de fotos, agenda e consolidação HSE do período são carregados quando
a aba é aberta. Trocas de usuário, tenant, projeto ou período invalidam as
requisições anteriores. A galeria mantém o limite existente de 120 RDOs por
consulta; listas resumidas oferecem acesso ao módulo completo.

## Verificação

- Frontend: `npm run test:cockpit` e `npm run build`.
- Backend: `npm run test:cockpit`.
- Interface local: `node tests/cockpitBrowser.test.js` no backend; requer
  localhost e Chrome. `TEST_CHROME_PATH` permite indicar outro executável.
- Privacidade e migração: consultar [E-mail pessoal](email-pessoal.md).

O teste de navegador usa os dados existentes em modo de leitura, sessão
temporária em memória e capturas em `output/cockpit-integrado`, na raiz do
repositório. O remetente automático permanece como pendência documentada.
