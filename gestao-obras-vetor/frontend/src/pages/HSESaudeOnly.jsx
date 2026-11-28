import React, {useEffect,useState} from 'react';
import Navbar from '../components/Navbar';
import api from '../services/api';
import './HSE.css';

export default function HSESaudeOnly({projetoId}) {
  const base=`/hse/fundacao/${projetoId}/saude`;
  const [links,setLinks]=useState([]),[items,setItems]=useState([]),[form,setForm]=useState({vinculo_id:'',situacao:'apto',validade:'',restricao_operacional:''});
  const [error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true);
  const load=async()=>{const [v,a]=await Promise.all([api.get(`${base}/vinculos`),api.get(`${base}/aptidoes`)]);setLinks(v.data);setItems(a.data);};
  useEffect(()=>{let live=true;load().catch(()=>{if(live)setError('Não foi possível carregar as aptidões.');}).finally(()=>{if(live)setLoading(false);});return()=>{live=false;};},[base]);
  const save=async e=>{e.preventDefault();setBusy(true);setError('');setNotice('');try{await api.post(`${base}/aptidoes`,form);await load();setForm({vinculo_id:'',situacao:'apto',validade:'',restricao_operacional:''});setNotice('Aptidão registrada.');}catch(err){setError(err.response?.data?.erro || 'Não foi possível registrar a aptidão.');}finally{setBusy(false);}};
  return <><Navbar/><main className="hse-page"><header className="hse-header"><div><p>HSE</p><h1>Aptidão ocupacional</h1><span>Acesso restrito para a obra selecionada.</span></div></header>
    {error && <div className="hse-message hse-message-error" role="alert">{error}</div>}{notice && <div className="hse-message hse-message-success" role="status">{notice}</div>}
    {loading ? <p role="status">Carregando…</p> : <section className="hse-card"><h2>Registro de aptidão</h2><p className="hse-hint">Registre apenas situação e validade. Não inclua diagnósticos, exames ou prontuários.</p>
      <form onSubmit={save}><div className="hse-form-grid"><label>Colaborador<select required value={form.vinculo_id} onChange={e=>setForm({...form,vinculo_id:e.target.value})}><option value="">Selecione</option>{links.map(v=><option key={v.id} value={v.id}>{v.nome}</option>)}</select></label><label>Situação<select value={form.situacao} onChange={e=>setForm({...form,situacao:e.target.value,restricao_operacional:''})}><option value="apto">Apto</option><option value="restrito">Restrito</option><option value="inapto">Inapto</option><option value="nao_avaliado">Não avaliado</option></select></label><label>Validade<input type="date" value={form.validade} onChange={e=>setForm({...form,validade:e.target.value})}/></label>{form.situacao==='restrito' && <label>Restrição operacional<select value={form.restricao_operacional} onChange={e=>setForm({...form,restricao_operacional:e.target.value})}><option value="">Não informada</option><option value="altura">Trabalho em altura</option><option value="espaco_confinado">Espaço confinado</option><option value="operacao_equipamentos">Operação de equipamentos</option><option value="esforco_fisico">Esforço físico</option><option value="outra">Outra restrição operacional</option></select></label>}</div><div className="hse-form-actions"><button className="hse-button hse-button-primary" disabled={busy}>Registrar aptidão</button></div></form>
      <div className="hse-table-wrap"><table className="hse-table"><thead><tr><th>Colaborador</th><th>Situação</th><th>Validade</th><th>Restrição operacional</th><th>Verificado por</th></tr></thead><tbody>{items.map(a=><tr key={a.id}><td>{links.find(v=>String(v.id)===String(a.vinculo_id))?.nome || 'Vínculo não disponível'}</td><td>{a.situacao}</td><td>{a.validade || '—'}</td><td>{a.restricao_operacional?.replaceAll('_',' ') || '—'}</td><td>{a.verificado_por_nome || '—'}</td></tr>)}{!items.length && <tr><td colSpan="5">Nenhuma aptidão registrada.</td></tr>}</tbody></table></div>
    </section>}
  </main></>;
}
