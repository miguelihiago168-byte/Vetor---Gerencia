import React, { useState } from 'react';
import { TINTA } from './movimento';
import { MODULOS, compra, desvios, dias, estoque, gantt, insp, itens, pend, rnc } from './modulosDados';

export default function Modulos({ aoPedirDemonstracao }) {
  const [aberto, setAberto] = useState('painel');
  const [, nome, q, d] = MODULOS.find(([id]) => id === aberto);
  const mod = { q, d }, is = { [aberto]: true }, askMod = () => aoPedirDemonstracao(nome);
  const mods = MODULOS.map(([id, t]) => ({ t, on: id === aberto, bg: id === aberto ? TINTA : 'transparent', fg: id === aberto ? '#ffffff' : TINTA, pick: () => setAberto(id) }));

  return (
    <section id="modulos" style={{ padding: 'clamp(64px, 8vw, 112px) 0' }}>
      <div className="v-w">
        <h2 className="v-h2">Ferramentas para cada frente da obra.</h2>
        <p style={{ margin: '14px 0 34px', maxWidth: 620, color: '#34557f' }}>Use os módulos de forma integrada ou comece pelo que a sua operação precisa agora. Os números das telas são de exemplo.</p>
        <div className="v-mods">
          <div className="v-list" role="group" aria-label="Módulos">
            {mods.map((m, chave) => (
              <button key={chave} type="button" aria-pressed={m.on} onClick={m.pick} style={{ minHeight: 52, padding: '0 18px', border: 0, borderRadius: 8, textAlign: 'left', font: '600 16px Sora, sans-serif', cursor: 'pointer', background: m.bg, color: m.fg, transition: 'background-color .2s, color .2s' }}>{m.t}</button>
            ))}
          </div>
          <div style={{ minWidth: 0, minHeight: 560, display: 'flex', flexDirection: 'column', background: '#eaf6fc', borderRadius: 14, padding: 'clamp(18px, 3vw, 36px)', boxSizing: 'border-box' }}>
            <h3 style={{ margin: 0, fontSize: 'clamp(22px, 2.4vw, 28px)', lineHeight: 1.2, letterSpacing: '-0.03em' }}>{mod.q}</h3>
            <p style={{ margin: '10px 0 22px', maxWidth: 640, color: '#34557f' }}>{mod.d}</p>
            <div style={{ flex: 1, minWidth: 0, background: '#ffffff', borderRadius: 10, padding: 'clamp(14px, 2vw, 24px)', boxShadow: '0 14px 34px rgba(5, 39, 102, .1)' }}>
              {is.painel && (
                <div className="v-in" style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
                  <div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0 16px', fontWeight: 600 }}>
                      <span>Avanço físico</span>
                      <span>42% de 50% previstos</span>
                    </div>
                    <div style={{ position: 'relative', height: 22, marginTop: 8, background: '#dcedf7', borderRadius: 4 }}>
                      <div className="v-g" style={{ width: '42%', height: '100%', background: '#0051a3', borderRadius: 4 }} />
                      <span style={{ position: 'absolute', left: '50%', top: -5, bottom: -5, width: 3, background: '#00a9d0' }} />
                    </div>
                  </div>
                  <div>
                    <strong style={{ fontWeight: 600 }}>O que trava a obra hoje</strong>
                    {pend.map((p, chave) => (
                      <div key={chave} style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '2px 16px', padding: '12px 0', borderTop: '1px solid #d3e5f1', fontSize: 15 }}>
                        <span style={{ flex: '1 1 220px', minWidth: 0 }}>{p.t}<span style={{ display: 'block', fontSize: 13, color: '#34557f' }}>{p.m}</span></span>
                        <b style={{ color: p.c }}>{p.d}</b>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {is.plan && (
                <div className="v-in" style={{ overflowX: 'auto' }}>
                  <div style={{ minWidth: 520, position: 'relative' }}>
                    {gantt.map((g, chave) => (
                      <div key={chave} style={{ display: 'grid', gridTemplateColumns: '180px minmax(0, 1fr)', alignItems: 'center', minHeight: 42, borderBottom: '1px solid #e4f0f8', fontSize: 14 }}>
                        <span style={{ fontWeight: g.fw, paddingLeft: `${g.in}px` }}>{g.t}</span>
                        <div style={{ position: 'relative', height: 18 }}>
                          <div className="v-g" style={{ position: 'absolute', left: `${g.s}%`, width: `${g.w}%`, height: '100%', borderRadius: 3, background: g.bg }}>
                            <div style={{ width: `${g.p}%`, height: '100%', borderRadius: 3, background: g.fg }} />
                          </div>
                        </div>
                      </div>
                    ))}
                    <span style={{ position: 'absolute', top: 0, bottom: 0, left: 'calc(180px + (100% - 180px) * .5)', width: 2, background: '#00a9d0' }} />
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 22px', marginTop: 14, fontSize: 14 }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><i style={{ width: 22, height: 10, borderRadius: 2, background: '#052766' }} />Caminho crítico</span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><i style={{ width: 22, height: 10, borderRadius: 2, background: '#6da4d3' }} />Com folga</span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><i style={{ width: 2, height: 16, background: '#00a9d0' }} />Semana 20, hoje</span>
                  </div>
                </div>
              )}
              {is.rdo && (
                <div className="v-in">
                  <strong style={{ fontWeight: 600 }}>Semana 20, pessoas em campo</strong>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 8, alignItems: 'end', height: 190, margin: '14px 0 18px' }}>
                    {dias.map((d, chave) => (
                      <div key={chave} style={{ display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', height: '100%', textAlign: 'center', fontSize: 13, lineHeight: 1.35 }}>
                        <b style={{ fontSize: 16 }}>{d.n}</b>
                        <div className="v-t" style={{ height: `${d.h}px`, margin: '4px 0', borderRadius: '4px 4px 0 0', background: d.c }} />
                        <span>{d.d}</span>
                        <span style={{ color: '#34557f' }}>{d.w}</span>
                      </div>
                    ))}
                  </div>
                  <div style={{ borderTop: '1px solid #d3e5f1', paddingTop: 14, fontSize: 15, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <span><b>Executado:</b> 38 m³ de concreto, 186 m² de fôrma, 2.340 kg de aço</span>
                    <span><b>Ocorrência:</b> chuva na quarta, concretagem adiada para quinta</span>
                    <span><b>Evidências:</b> 27 fotos ligadas às atividades</span>
                  </div>
                </div>
              )}
              {is.qual && (
                <div className="v-in">
                  <strong style={{ fontWeight: 600 }}>RNC 031, segregação no concreto do pilar P14</strong>
                  <ol style={{ listStyle: 'none', margin: '18px 0 22px', padding: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(110px, 100%), 1fr))', gap: 10 }}>
                    {rnc.map((r, chave) => (
                      <li key={chave} style={{ fontSize: 14, fontWeight: r.fw, color: r.c }}><i className="v-g" style={{ display: 'block', height: 8, borderRadius: 4, background: r.bg, marginBottom: 8 }} />{r.t}</li>
                    ))}
                  </ol>
                  {insp.map((p, chave) => (
                    <div key={chave} style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '2px 16px', padding: '12px 0', borderTop: '1px solid #d3e5f1', fontSize: 15 }}>
                      <span style={{ flex: '1 1 220px', minWidth: 0 }}>{p.t}<span style={{ display: 'block', fontSize: 13, color: '#34557f' }}>{p.m}</span></span>
                      <b style={{ color: p.c }}>{p.d}</b>
                    </div>
                  ))}
                </div>
              )}
              {is.sup && (
                <div className="v-in">
                  <strong style={{ fontWeight: 600 }}>REQ-20260914-0031, aço para o 5º pavimento</strong>
                  <ol style={{ listStyle: 'none', margin: '18px 0 14px', padding: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(110px, 100%), 1fr))', gap: 10 }}>
                    {compra.map((r, chave) => (
                      <li key={chave} style={{ fontSize: 14, fontWeight: r.fw, color: r.c }}><i className="v-g" style={{ display: 'block', height: 8, borderRadius: 4, background: r.bg, marginBottom: 8 }} />{r.t}</li>
                    ))}
                  </ol>
                  <div style={{ overflowX: 'auto' }}>
                    <table className="v-tb" style={{ minWidth: 480 }}>
                      <thead>
                        <tr>
                          <th scope="col" style={{ width: '31%' }}>Cotação</th>
                          <th scope="col" style={{ width: '23%' }}>Fornecedor A</th>
                          <th scope="col" style={{ width: '23%' }}>Fornecedor B</th>
                          <th scope="col" style={{ width: '23%' }}>Fornecedor C</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <th scope="row" style={{ fontWeight: 400 }}>CA-50 10 mm, kg</th>
                          <td>R$ 7,42</td>
                          <td style={{ background: '#d5f4fb', fontWeight: 700 }}>R$ 7,18</td>
                          <td>R$ 7,55</td>
                        </tr>
                        <tr>
                          <th scope="row" style={{ fontWeight: 400 }}>CA-60 5 mm, kg</th>
                          <td>R$ 8,10</td>
                          <td style={{ background: '#d5f4fb', fontWeight: 700 }}>R$ 7,96</td>
                          <td>R$ 7,99</td>
                        </tr>
                        <tr>
                          <th scope="row" style={{ fontWeight: 400 }}>Entrega</th>
                          <td>12 dias</td>
                          <td style={{ background: '#d5f4fb', fontWeight: 700 }}>7 dias</td>
                          <td>5 dias</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
              {is.alm && (
                <div className="v-in">
                  <strong style={{ fontWeight: 600 }}>Saldo por material e estoque mínimo</strong>
                  {estoque.map((e, chave) => (
                    <div key={chave} style={{ padding: '13px 0', borderBottom: '1px solid #e4f0f8', fontSize: 15 }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0 16px' }}>
                        <span>{e.t}</span>
                        <b style={{ color: e.c }}>{e.v}</b>
                      </div>
                      <div style={{ position: 'relative', height: 10, marginTop: 8, borderRadius: 3, background: '#dcedf7' }}>
                        <div className="v-g" style={{ width: `${e.p}%`, height: '100%', borderRadius: 3, background: e.bg }} />
                        <span style={{ position: 'absolute', left: `${e.min}%`, top: -4, bottom: -4, width: 2, background: '#052766' }} />
                      </div>
                    </div>
                  ))}
                  <p style={{ margin: '14px 0 0', fontSize: 14, color: '#34557f' }}>O traço escuro marca o mínimo de cada material.</p>
                </div>
              )}
              {is.hse && (
                <div className="v-in">
                  <strong style={{ fontWeight: 600 }}>Inspeção de segurança, 3º pavimento</strong>
                  <div style={{ margin: '4px 0 14px', fontSize: 14, color: '#34557f' }}>18 de 20 itens conformes</div>
                  <div aria-hidden="true" style={{ display: 'grid', gridTemplateColumns: 'repeat(10, minmax(0, 1fr))', gap: 6, marginBottom: 18 }}>
                    {itens.map((i, chave) => (
                      <i key={chave} className="v-in" style={{ height: 22, borderRadius: 4, background: i.c }} />
                    ))}
                  </div>
                  {desvios.map((p, chave) => (
                    <div key={chave} style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '2px 16px', padding: '12px 0', borderTop: '1px solid #d3e5f1', fontSize: 15 }}>
                      <span style={{ flex: '1 1 220px', minWidth: 0 }}>{p.t}<span style={{ display: 'block', fontSize: 13, color: '#34557f' }}>{p.m}</span></span>
                      <b style={{ color: p.c }}>{p.d}</b>
                    </div>
                  ))}
                </div>
              )}
              {is.adm && (
                <div className="v-in" style={{ overflowX: 'auto' }}>
                  <table className="v-tb" style={{ minWidth: 480 }}>
                    <thead>
                      <tr>
                        <th scope="col" style={{ width: '32%' }}>Perfil</th>
                        <th scope="col" style={{ width: '17%' }}>RDO</th>
                        <th scope="col" style={{ width: '17%' }}>Compras</th>
                        <th scope="col" style={{ width: '17%' }}>Qualidade</th>
                        <th scope="col" style={{ width: '17%' }}>Painel</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <th scope="row" style={{ fontWeight: 600 }}>Gestor da obra</th>
                        <td>Aprova</td>
                        <td>Aprova</td>
                        <td>Aprova</td>
                        <td>Vê</td>
                      </tr>
                      <tr>
                        <th scope="row" style={{ fontWeight: 600 }}>Encarregado</th>
                        <td>Preenche</td>
                        <td>Solicita</td>
                        <td>Registra</td>
                        <td>
                          <br />
                        </td>
                      </tr>
                      <tr>
                        <th scope="row" style={{ fontWeight: 600 }}>Comprador</th>
                        <td>Vê</td>
                        <td>Cota e compra</td>
                        <td>
                          <br />
                        </td>
                        <td>Vê</td>
                      </tr>
                      <tr>
                        <th scope="row" style={{ fontWeight: 600 }}>Almoxarife</th>
                        <td>Vê</td>
                        <td>Recebe</td>
                        <td>Preenche RIR</td>
                        <td>
                          <br />
                        </td>
                      </tr>
                      <tr>
                        <th scope="row" style={{ fontWeight: 600 }}>Cliente</th>
                        <td>Vê</td>
                        <td>
                          <br />
                        </td>
                        <td>
                          <br />
                        </td>
                        <td>Vê</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            <div style={{ marginTop: 22 }}>
              <a className="v-b v-p" href="#contato" onClick={askMod}>Ver este módulo na demonstração</a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
