import React,{useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import api from '../services/api';

const destinos={risco:'riscos',apr:'apr',modelo_apr:'apr',inspecao:'inspecoes',checklist:'inspecoes',observacao:'acoes',acao:'acoes',dds:'dds',pt:'pt',epi:'equipamentos',epc:'equipamentos',incidente:'incidentes',ambiental:'ambiente',residuo:'ambiente'};
export default function HSEVinculos({projetoId,tipo,id}){
  const [rows,setRows]=useState([]);
  useEffect(()=>{let ativo=true;setRows([]);if(projetoId && id)api.get(`/hse/operacional/${projetoId}/relacionados/${tipo}/${id}`).then(r=>{if(ativo)setRows(r.data);}).catch(()=>{});return()=>{ativo=false;};},[projetoId,tipo,id]);
  if(!rows.length)return null;
  return <section className="hse-related"><h3>Registros HSE relacionados</h3><p>Informações complementares; não alteram este registro.</p><ul>{rows.map(r=><li key={`${r.tipo}-${r.id}`}><Link to={`/projeto/${projetoId}/hse?aba=${destinos[r.tipo]}&registro=${r.id}`}>{r.codigo} · {r.dados.titulo || r.dados.atividade}</Link> · {(r.estado_efetivo || r.estado).replaceAll('_',' ')} {r.tipo==='pt' && <span>· Consulte a PT atual antes da execução.</span>}{r.tipo==='observacao' && ['necessidade_identificada','decidida'].includes(r.dados.interrupcao) && <strong className="hse-risk-high"> · Restrição de segurança: {r.dados.interrupcao==='decidida'?'interrupção decidida':'necessidade de interrupção identificada'}</strong>}</li>)}</ul></section>;
}
