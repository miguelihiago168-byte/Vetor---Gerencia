const { calcularHorasLiquidasColaborador } = require('./rdoWorkforceHoursService');
const { normalizar } = require('./hseConformidade');
const parse = value => { try { const data=typeof value==='string' ? JSON.parse(value) : value; return Array.isArray(data) ? data : null; } catch { return null; } };
const identity = person => person.usuario_id ? `u:${person.usuario_id}` : person.mao_obra_direta_id ? `m:${person.mao_obra_direta_id}` : null;
const dias = (inicio,fim) => {
  const result=[];
  for(let d=Date.parse(`${inicio}T00:00:00Z`);d<=Date.parse(`${fim}T00:00:00Z`);d+=86400000) result.push(new Date(d).toISOString().slice(0,10));
  return result;
};
function consolidar({inicio,fim,previsoes,vinculos,rdos,empresa='',funcao='',identidadesPermitidas=null,categoriasHh=['Direta','Indireta','Terceiros']}) {
  const match = p => (!empresa || normalizar(p.empresa)===normalizar(empresa)) && (!funcao || normalizar(p.funcao)===normalizar(funcao));
  const categorias=new Set(categoriasHh.map(normalizar));
  const idsPorDia=[];
  const serie=dias(inicio,fim).map(data=>{
    const plans=previsoes.filter(p=>p.inicio<=data && p.fim>=data && (!p.criado_dia || p.criado_dia<=data) && (!p.desativado_dia || p.desativado_dia>data) && !p.desativacao_desconhecida && match(p));
    const historicoPlanoIncerto=previsoes.some(p=>p.desativacao_desconhecida && (!p.marco_dia || data<p.marco_dia) && p.inicio<=data && p.fim>=data && (!p.criado_dia || p.criado_dia<=data) && match(p));
    const vinculados=vinculos.map(v=>{
      const perfil=(v.perfis || []).filter(p=>p.dia<=data).at(-1);
      return perfil ? {...v,...perfil} : v;
    }).filter(v=>{
      const evento=(v.encerramentos || []).filter(e=>e.dia<=data).at(-1);
      const fim=evento?.fim || v.fim;
      return v.inicio<=data && (!fim || fim>=data) && (!v.registrado_dia || v.registrado_dia<=data);
    });
    const active=vinculados.filter(match);
    const dayRdos=rdos.filter(r=>r.data_relatorio===data);
    let completo=dayRdos.length>0 && dayRdos.every(r=>r.status==='Aprovado' && parse(r.mao_obra_detalhada)!==null);
    let horasCompletas=completo;
    const people=new Map();
    const personScopes=new Map();
    for (const rdo of dayRdos.filter(r=>r.status==='Aprovado')) for (const raw of parse(rdo.mao_obra_detalhada) || []) {
      const personId=identity(raw);
      const correspondentes=personId ? vinculados.filter(v=>`${v.origem==='usuario' ? 'u':'m'}:${v.pessoa_id}`===personId) : [];
      const vinculo=correspondentes.length===1 ? correspondentes[0] : null;
      const p={...raw,empresa:raw.empresa || vinculo?.empresa || '',funcao:raw.funcao || vinculo?.funcao || ''};
      const originalId=identity(p),personScope=`${normalizar(p.funcao)}|${normalizar(p.empresa)}`;
      if (originalId && personScopes.has(originalId) && personScopes.get(originalId)!==personScope) { completo=false;horasCompletas=false; }
      if (originalId && !personScopes.has(originalId)) personScopes.set(originalId,personScope);
      if ((empresa && !p.empresa) || (funcao && !p.funcao)) { completo=false; horasCompletas=false; continue; }
      if (!match(p)) continue;
      const id=identity(p);
      if (!id || (identidadesPermitidas && !identidadesPermitidas.has(id))) { completo=false; horasCompletas=false; continue; }
      const hours=calcularHorasLiquidasColaborador(p,rdo);
      const categoria=normalizar(p.tipo || p.classificacao);
      const old=people.get(id);
      const horario=[p.entrada,p.saida_final || p.saida,p.saida_almoco || rdo.intervalo_almoco_inicio,p.retorno_almoco || rdo.intervalo_almoco_fim].join('|');
      if (!['direta','indireta','terceiros'].includes(categoria) || (categorias.has(categoria) && !hours) || (old && (old.horario!==horario || old.categoria!==categoria))) horasCompletas=false;
      if (!old) people.set(id,{horas:categorias.has(categoria) ? hours : 0,horario,categoria});
    }
    idsPorDia.push({mobilizados:active.map(v=>`${v.origem}:${v.pessoa_id}`),presentes:completo ? [...people.keys()] : null});
    return {data,planejado:!historicoPlanoIncerto && plans.length ? plans.reduce((s,p)=>s+Number(p.quantidade),0) : null,planejamento_incompleto:historicoPlanoIncerto,
      mobilizado:active.length ? new Set(active.map(v=>`${v.origem}:${v.pessoa_id}`)).size : null,
      presente:completo ? people.size : null,horas:completo && horasCompletas ? [...people.values()].reduce((s,p)=>s+p.horas,0) : null,
      rdo:dayRdos.length ? (completo ? 'completo':'incompleto') : 'ausente'};
  });
  const measured=serie.filter(d=>d.horas!==null);
  const agregado=campo=>{
    const valores=serie.map(d=>d[campo]);
    if (valores.some(v=>v===null)) return {media:null,pico:null};
    return {media:Math.round(valores.reduce((s,v)=>s+v,0)/valores.length*100)/100,pico:Math.max(...valores)};
  };
  const semanas=new Map();
  for(const dia of serie) {
    const date=new Date(`${dia.data}T00:00:00Z`); const offset=(date.getUTCDay()+6)%7; date.setUTCDate(date.getUTCDate()-offset);
    const key=date.toISOString().slice(0,10); if(!semanas.has(key)) semanas.set(key,[]); semanas.get(key).push(dia);
  }
  const semanal=[...semanas].map(([data,rows])=>({data,...Object.fromEntries(['planejado','mobilizado','presente'].map(k=>[k,rows.some(r=>r[k]===null) ? null : Math.round(rows.reduce((s,r)=>s+r[k],0)/rows.length*100)/100]))}));
  return {serie,semanal,planejado:agregado('planejado'),mobilizado:agregado('mobilizado'),presente:agregado('presente'),
    mobilizados_unicos:serie.every(d=>d.mobilizado!==null) ? new Set(idsPorDia.flatMap(d=>d.mobilizados)).size : null,
    presentes_unicos:idsPorDia.every(d=>d.presentes!==null) ? new Set(idsPorDia.flatMap(d=>d.presentes)).size : null,
    horas:measured.length===serie.length ? Math.round(measured.reduce((s,d)=>s+d.horas,0)*100)/100 : null,
    dias_com_dados:measured.length,dias_no_periodo:serie.length};
}
module.exports={consolidar};
