import assert from 'node:assert/strict';
import { buildActivityView, projectDeadline,buildProcurementView,buildAttentionPoints,buildDomainStatus,validPeriod,periodFromSearch,rdoStatusTone } from './cockpitTransforms.js';

const activities = buildActivityView({
  atividades: [
    { id: 1, percentual_executado: 80 },
    { id: 2, pai_id: 1, percentual_executado: 100, status: 'Concluída' },
    { id: 3, pai_id: 1, percentual_executado: 100, status: 'Concluída' }
  ]
});

assert.equal(activities.total, 2);
assert.equal(activities.counts.completed, 2);

const deadline = projectDeadline(
  { prazo_termino: '2026-08-21' },
  new Date('2026-08-22T12:00:00-03:00'),
  activities.counts.completed === activities.total
);

assert.equal(deadline.completed, true);
assert.equal(deadline.overdue, false);
const today=new Date('2026-11-28T12:00:00-03:00');
const view=buildActivityView({atividades:[
  {id:1,no_caminho_critico:true,percentual_executado:100,data_fim:'2026-10-01'},
  {id:2,no_caminho_critico:true,percentual_executado:20,data_fim:'2026-11-01'},
  {id:3,no_caminho_critico:true,percentual_executado:90,status:'Concluída',data_fim:'2026-11-01'},
  {id:4,no_caminho_critico:true,percentual_executado:0,data_fim:'2026-12-01'}
]},today);
assert.equal(view.counts.critical,2,'concluídas não são pendências críticas');
assert.deepEqual(view.overdue.map(row=>row.id),[2]);
const procurement=buildProcurementView([{id:'cot_recebidas',count:3,requisicoes:[{id:1}]},{id:'liberado',count:2,requisicoes:[{id:2}]},{id:'comprado',count:4}]);
assert.equal(procurement.authorized,2);
assert.equal(procurement.received_quotations,3);
assert.equal(rdoStatusTone('Em aprovação do gestor'),'attention');
assert.equal(rdoStatusTone('Aprovado'),'ok');
assert.equal(rdoStatusTone('Reprovado'),'critical');
assert.equal(validPeriod('2026-01-01','2027-01-01'),true);
assert.equal(validPeriod('2026-01-01','2027-01-02'),false);
assert.equal(validPeriod('2026-02-30','2026-03-01'),false);
assert.equal(periodFromSearch(new URLSearchParams(),today).from,'2026-10-30');
const state=buildDomainStatus({cockpit:{permissions:{assets:true,rdo:true},execution:{recent:[],latest_rdo_date:'2026-11-20',days_since_latest:0,pending:{awaiting_analysis:2}}},assets:{total_perdas:9},curve:{serie:[{}],indicadores:{spi:1}}});
assert.equal(state.find(row=>row.name==='Planejamento').state,'normal');
assert.equal(state.find(row=>row.name==='Ativos').state,'normal','perdas históricas não mantêm alerta aberto');
assert.equal(state.find(row=>row.name==='RDO').state,'attention','pendência antiga permanece visível sem RDO no período');
assert.equal(buildDomainStatus({cockpit:{},curve:{serie:[],indicadores:{spi:1}}})[0].state,'nodata');
const priorities=buildAttentionPoints({cockpit:{execution:{pending:{awaiting_analysis:5}}},activities:{critical:[{nome:'Caminho crítico',data_fim:'2027-01-01'}]},hse:{alertas:[{id:1,codigo:'HSE-1',criticidade:'critica',motivo:'Desvio crítico'}]},assets:{total_perdas:10}});
assert.equal(priorities[0].source,'HSE','gravidade deve prevalecer sobre a ordem dos módulos');
assert.ok(priorities.some(row=>row.source==='RDO'));
assert.ok(!priorities.some(row=>row.source==='Ativos'));
const deduplicated=buildAttentionPoints({cockpit:{},activities:{critical:[{id:1,nome:'Atividade'}],overdue:[{id:1,nome:'Atividade',no_caminho_critico:true}]}});
assert.equal(deduplicated.length,1);
assert.equal(deduplicated[0].priority,'critical');
console.log('cockpit transforms tests passed');
