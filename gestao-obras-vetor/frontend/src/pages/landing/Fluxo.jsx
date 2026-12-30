import React, { useState } from 'react';
import { TINTA, movimentoReduzido, useAoAparecer, useTemporizadores } from './movimento';

// Origem no RDO, módulo de destino e valor antes e depois do envio.
const ETAPAS = [
  ['Atividade executada', 'Laje do 4º pavimento, 38 m³', 'Planejamento', 'EAP 2.4.2, laje do 4º pavimento', '0%', '100%'],
  ['Material usado', 'Tela soldada Q138, 24 painéis', 'Almoxarifado', 'Saldo de tela soldada', '96', '72'],
  ['Foto com ocorrência', 'Segregação no pilar P14', 'Qualidade', 'RNC 031, com responsável definido', 'Sem registro', 'Aberta'],
  ['Mão de obra', '14 pessoas, 112 horas', 'Produção', 'Produtividade do concreto', 'Sem dado', '2,9 Hh/m³']
];

export default function Fluxo() {
  const [sent, setSent] = useState(5);
  const { cancelar, depois } = useTemporizadores();

  const enviar = (espera) => {
    cancelar();
    if (movimentoReduzido()) { setSent(5); return; }
    setSent(0);
    [1, 2, 3, 4, 5].forEach((n) => depois(() => setSent(n), espera + n * 520));
  };
  useAoAparecer('solucoes', () => setSent(0), () => enviar(500));

  const flow = ETAPAS.map((f, i) => { const on = sent > i; return { k: f[0], a: f[1], m: f[2], b: f[3], v: on ? f[5] : f[4], on: on ? 1 : 0, rad: i === 3 ? '0 0 0 12px' : '0', bg: on ? '#00c4e7' : '#143a7c', fg: on ? TINTA : '#c9def2' }; });
  const sendRdo = () => enviar(0), rdoBtn = sent > 4 ? 'Enviar de novo' : sent > 0 ? 'Enviando' : 'Enviar RDO';
  const total = sent > 4 ? 44 : 42, totalMsg = sent > 4 ? 'Subiu 2 pontos sem ninguém redigitar nada.' : 'Esperando o RDO de hoje.';

  return (
    <section id="solucoes" style={{ background: '#052766', color: '#ffffff', padding: 'clamp(64px, 8vw, 112px) 0' }}>
      <div className="v-w">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '20px 56px', alignItems: 'flex-end', marginBottom: 44 }}>
          <h2 className="v-h2" style={{ flex: '1.3 1 420px', minWidth: 0 }}>Um registro no campo atualiza a obra inteira.</h2>
          <p style={{ flex: '1 1 320px', minWidth: 0, margin: 0, color: '#c9def2' }}>Da operação em campo à visão gerencial: a equipe preenche o RDO uma vez, e cada informação segue sozinha para a área que depende dela.</p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px 24px', background: '#ffffff', color: '#052766', borderRadius: '12px 12px 0 0', padding: '16px 20px' }}>
          <div>
            <strong style={{ fontSize: 18 }}>RDO nº 118</strong>
            <span style={{ display: 'block', fontSize: 14, color: '#34557f' }}>Preenchido no celular, com dados de exemplo</span>
          </div>
          <button className="v-b v-p" type="button" onClick={sendRdo} style={{ minHeight: 46 }}>{rdoBtn}</button>
        </div>
        <div>
          {flow.map((f, chave) => (
            <div key={chave} className="v-row">
              <div className="v-src" style={{ background: '#ffffff', color: '#052766', padding: '18px 20px', borderTop: '1px solid #d3e5f1', borderRadius: f.rad, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                <span style={{ fontSize: 13, color: '#34557f' }}>{f.k}</span>
                <strong style={{ fontSize: 17, lineHeight: 1.35, fontWeight: 600 }}>{f.a}</strong>
              </div>
              <div className="v-wire" aria-hidden="true" style={{ position: 'relative', alignSelf: 'center', height: 2, background: '#2c4f8f' }}>
                <i style={{ position: 'absolute', inset: 0, background: '#00c4e7', transformOrigin: 'left', transform: `scale(${f.on})`, transition: 'transform .5s ease-in' }} />
              </div>
              <div className="v-dst" style={{ padding: '10px 0', display: 'flex' }}>
                <div className="v-t" style={{ flex: 1, minWidth: 0, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '6px 20px', padding: '14px 20px', borderRadius: 12, background: f.bg, color: f.fg, transition: 'background-color .35s, color .35s' }}>
                  <span style={{ flex: '1 1 180px', minWidth: 0 }}>
                    <span style={{ display: 'block', fontSize: 13 }}>{f.m}</span>
                    <strong style={{ fontSize: 16, lineHeight: 1.35, fontWeight: 600 }}>{f.b}</strong>
                  </span>
                  <strong style={{ fontSize: 19, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums' }}>{f.v}</strong>
                </div>
              </div>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '8px 28px', marginTop: 40, paddingTop: 26, borderTop: '1px solid #2c4f8f' }}>
          <strong style={{ fontSize: 'clamp(56px, 9vw, 112px)', lineHeight: 1, letterSpacing: '-0.06em', fontVariantNumeric: 'tabular-nums', color: '#00c4e7' }}>{total}%</strong>
          <p style={{ flex: '1 1 300px', minWidth: 0, maxWidth: 520, margin: 0, fontSize: 18, color: '#ffffff' }}>de avanço físico na Curva S. {totalMsg}</p>
        </div>
      </div>
    </section>
  );
}
