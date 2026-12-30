import React, { useState } from 'react';
import { TINTA, useAoAparecer, useTemporizadores } from './movimento';

// Antes, depois e a posição de cada cartão quando os controles estão soltos.
const CARTOES = [
  ['Medição_final_v7.xlsx', 'Qual é a versão certa?', 'Avanço em uma só curva', 'Previsto e realizado calculados dos próprios registros.', '-5deg', -14, 12],
  ['Fotos no grupo da obra', 'Somem no meio da conversa.', 'Evidência ligada à atividade', 'Cada foto fica no RDO, na FIQ ou na RNC que ela comprova.', '3deg', 10, -14],
  ['Caderno do almoxarife', 'Só ele entende a letra.', 'Saldo de cada material', 'Entradas, saídas e disponibilidade com histórico.', '-3deg', 18, 20],
  ['Cotação perdida no e-mail', 'Quem aprovou esse preço?', 'Compra do pedido à entrega', 'Solicitação, cotação, pedido e recebimento em sequência.', '4deg', -10, 8],
  ['Checklist em papel', 'Molhou na terça.', 'Qualidade com histórico', 'Inspeções e tratativas disponíveis durante toda a obra.', '-4deg', 6, -10],
  ['Relatório de sexta à noite', 'Três horas copiando e colando.', 'Relatório que já nasce pronto', 'Diário e semanal, montados com o que o campo registrou.', '5deg', 14, 14]
];

export default function Resultados() {
  const [tidy, setTidy] = useState(true);
  const { depois } = useTemporizadores();
  useAoAparecer('resultados', () => setTidy(false), () => depois(() => setTidy(true), 900));

  const messy = !tidy, messyO = tidy ? 0 : 1, tidyO = tidy ? 1 : 0;
  const goMessy = () => setTidy(false), goTidy = () => setTidy(true);
  const mBg = tidy ? 'transparent' : '#ffffff', mFg = tidy ? '#ffffff' : TINTA, tBg = tidy ? '#ffffff' : 'transparent', tFg = tidy ? TINTA : '#ffffff';
  const cards = CARTOES.map((c, i) => ({ a: c[0], as: c[1], b: c[2], bs: c[3], dl: i * 70, tr: tidy ? 'none' : `translate(${c[5]}px, ${c[6]}px) rotate(${c[4]})` }));

  return (
    <section id="resultados" style={{ background: '#00c4e7', padding: 'clamp(64px, 8vw, 112px) 0', overflow: 'clip' }}>
      <div className="v-w">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '24px 48px', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 40 }}>
          <h2 className="v-h2" style={{ flex: '1 1 420px', minWidth: 0, maxWidth: 680 }}>Menos incerteza. Mais controle para avançar.</h2>
          <div role="group" aria-label="Comparar" style={{ display: 'flex', padding: 5, borderRadius: 10, background: '#052766' }}>
            <button type="button" aria-pressed={messy} onClick={goMessy} style={{ minHeight: 46, padding: '0 18px', border: 0, borderRadius: 7, font: '600 15px Sora, sans-serif', cursor: 'pointer', background: mBg, color: mFg, transition: 'background-color .25s, color .25s' }}>Controles soltos</button>
            <button type="button" aria-pressed={tidy} onClick={goTidy} style={{ minHeight: 46, padding: '0 18px', border: 0, borderRadius: 7, font: '600 15px Sora, sans-serif', cursor: 'pointer', background: tBg, color: tFg, transition: 'background-color .25s, color .25s' }}>Com a Vetor</button>
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(290px, 100%), 1fr))', gap: 16 }}>
          {cards.map((c, chave) => (
            <article key={chave} style={{ display: 'grid', minHeight: 'clamp(142px, 13vw, 176px)', borderRadius: 12, background: '#ffffff', transform: c.tr, boxShadow: '0 10px 24px rgba(5, 39, 102, .16)', transition: `transform .8s cubic-bezier(.3, 1.2, .4, 1) ${c.dl}ms` }}>
              <div aria-hidden={tidy} style={{ gridArea: '1 / 1', padding: 22, opacity: messyO, transition: `opacity .35s ${c.dl}ms`, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
                <strong style={{ fontSize: 19, lineHeight: 1.3, fontWeight: 600, overflowWrap: 'anywhere' }}>{c.a}</strong>
                <span style={{ color: '#34557f', fontSize: 15 }}>{c.as}</span>
              </div>
              <div aria-hidden={messy} style={{ gridArea: '1 / 1', padding: 22, opacity: tidyO, transition: `opacity .35s ${c.dl}ms`, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
                <strong style={{ fontSize: 21, lineHeight: 1.25, letterSpacing: '-0.02em' }}>{c.b}</strong>
                <span style={{ color: '#34557f', fontSize: 15 }}>{c.bs}</span>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
