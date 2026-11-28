const assert=require('node:assert/strict');
const {consolidar}=require('../services/hseIndicadores');
const base={inicio:'2026-11-21',fim:'2026-11-21',previsoes:[{inicio:'2026-11-01',fim:'2026-11-30',quantidade:0}],vinculos:[],rdos:[]};
assert.equal(consolidar(base).serie[0].planejado,0);
assert.equal(consolidar(base).horas,null);
const pessoa={usuario_id:4,funcao:'Eletricista',tipo:'Indireta',entrada:'08:00',saida:'17:00',saida_almoco:'12:00',retorno_almoco:'13:00'};
const rdo={data_relatorio:'2026-11-21',status:'Aprovado',mao_obra_detalhada:[pessoa,pessoa]};
assert.equal(consolidar({...base,rdos:[rdo]}).horas,8);
assert.equal(consolidar({...base,rdos:[rdo]}).serie[0].presente,1);
assert.equal(consolidar({...base,rdos:[rdo],categoriasHh:['Direta']}).horas,0);
assert.equal(consolidar({...base,rdos:[{...rdo,mao_obra_detalhada:[{...pessoa,tipo:null}]}]}).horas,null);
assert.equal(consolidar({...base,rdos:[rdo],identidadesPermitidas:new Set(['u:99'])}).serie[0].presente,null);
assert.equal(consolidar({...base,rdos:[rdo],empresa:'Vetor',vinculos:[{origem:'usuario',pessoa_id:4,inicio:'2026-11-01',funcao:'Eletricista',empresa:'Vetor'}]}).horas,8);
assert.equal(consolidar({...base,rdos:[{...rdo,mao_obra_detalhada:[pessoa,{...pessoa,funcao:'Montador'}]}],funcao:'Eletricista'}).serie[0].presente,null);
assert.equal(consolidar({...base,rdos:[{...rdo,mao_obra_detalhada:[{...pessoa,usuario_id:null}]}]}).horas,null);
assert.equal(consolidar({...base,rdos:[{...rdo,status:'Rascunho'}]}).horas,null);
assert.equal(consolidar({...base,vinculos:[{origem:'usuario',pessoa_id:1,inicio:'2026-01-01',registrado_dia:'2026-11-20',encerramentos:[{dia:'2026-11-21',fim:'2026-11-20'}]}]}).serie[0].mobilizado,null);
const historico={...base,inicio:'2026-11-20',fim:'2026-11-21',previsoes:[
  {inicio:'2026-11-01',fim:'2026-11-30',quantidade:4,criado_dia:'2026-11-01',desativado_dia:'2026-11-21'},
  {inicio:'2026-11-01',fim:'2026-11-30',quantidade:6,criado_dia:'2026-11-21',desativado_dia:null}
]};
assert.deepEqual(consolidar(historico).serie.map(d=>d.planejado),[4,6]);
assert.equal(consolidar({...base,previsoes:[{...base.previsoes[0],desativacao_desconhecida:true}]}).serie[0].planejado,null);
console.log('Indicadores HSE verificados.');
