import React, { useLayoutEffect, useRef, useState } from 'react';
import { obterMaquete, previsto, realizado } from './maquete';
import { ALERTA, TINTA, movimentoReduzido } from './movimento';

const altura = (valor) => (100 - valor * 0.96).toFixed(1);
const linha = (curva, ate) => { let d = ''; for (let i = 0; i <= ate; i++) d += (i ? 'L' : 'M') + i * 10 + ' ' + altura(curva(i)); return d; };
const volta = (ate) => { let d = ''; for (let i = ate; i >= 0; i--) d += 'L' + i * 10 + ' ' + altura(realizado(i)); return d; };

const recado = (w, desvio) => (w < 6 ? 'Fundações no prazo.' : w < 12 ? 'Estrutura no ritmo previsto.' : w < 16 ? 'O aço atrasou, e o desvio já aparece na curva.' : w < 22 ? `${desvio} pontos abaixo do previsto. Causa registrada no RDO: aço entregue com atraso.` : w < 27 ? 'Frente extra na armação. A obra recupera o prazo.' : w < 33 ? 'De volta ao previsto, com a fachada em andamento.' : w < 40 ? 'Cobertura pronta. Agora é paisagismo e limpeza final.' : 'Obra entregue na semana prevista.');

const ETAPAS = [['Fundações', 4], ['Estrutura', 20], ['Fachada', 27], ['Entrega', 40]];

export default function Obra() {
  const g = obterMaquete();
  const [week, setSemana] = useState(20);
  const [playing, setPlaying] = useState(false);
  const quadro = useRef(0);

  const parar = () => { cancelAnimationFrame(quadro.current); setPlaying(false); };
  const animar = (de, ate, ms, filme) => {
    cancelAnimationFrame(quadro.current);
    if (movimentoReduzido()) { setSemana(ate); setPlaying(false); return; }
    const inicio = performance.now(); let ultima = de;
    const passo = (agora) => {
      const k = Math.min(1, Math.max(0, (agora - inicio) / ms)), w = Math.round(de + (ate - de) * (filme ? k : 1 - (1 - k) ** 2));
      if (w !== ultima) { ultima = w; setSemana(w); }
      if (k < 1) quadro.current = requestAnimationFrame(passo); else { setSemana(ate); setPlaying(false); }
    };
    setSemana(de); setPlaying(!!filme); quadro.current = requestAnimationFrame(passo);
  };

  // Antes da primeira pintura, para a obra já surgir na semana 0.
  useLayoutEffect(() => {
    if (!movimentoReduzido()) animar(0, 20, 3000);
    return () => cancelAnimationFrame(quadro.current);
  }, []);

  const R = realizado(week), Pl = previsto(week), pPct = Math.round(Pl), rPct = Math.round(R), desvio = pPct - rPct;
  const msg = recado(week, desvio), msgColor = desvio >= 3 && week < 22 ? ALERTA : '#34557f';
  const obraLabel = `Edifício em construção na semana ${week}: ${rPct}% realizado, ${pPct}% previsto`;

  // Peças da maquete: visíveis entre at e until; as demais ficam fora de cena, prontas para entrar.
  const peca = (x, i) => { const on = R >= x.at && R < x.until, past = R >= x.until; return { ...x, o: on ? 1 : 0, dl: on ? (i % 6) * 35 : 0, t: on || (past && !x.slide) ? 'none' : x.grow ? 'scale(.2)' : x.slide ? (past ? 'translate(-150px, 62px)' : 'translate(150px, -62px)') : x.at < 0 ? 'none' : 'translateY(-26px)' }; };
  const back = g.back.map(peca), front = g.front.map(peca), cab = g.cab;
  const plans = g.plans.map((x) => { const late = R < x.at && Pl >= x.at; return { d: late ? x.d : x.lite || 'M0 0', k: late ? '#00a9d0' : '#8fbfdc', w: late ? 3 : 1, dash: late ? 'none' : '4 5', o: R >= x.at || (!late && !x.lite) ? 0 : 1 }; });

  // Grua e elevador acompanham o último pavimento pronto.
  const top = Math.max(0, Math.min(5, Math.floor((R - 10.5) / 11) + 1));
  const hk = g.jib(16 + 8 * Math.sin(week * 0.8), (R >= 54.5 ? 17 : top * 3.4) + 4.5);
  const hook = { x: hk.x.toFixed(0), y: hk.y.toFixed(0), drop: hk.drop.toFixed(0) };
  const craneO = R < 4 || R >= 97 ? 0 : 1, cabO = R < 5 || R >= 88 ? 0 : 1, cabY = (-Math.max(0, top - 1) * cab.dy).toFixed(0);

  const curveP = linha(previsto, 40), curveR = linha(realizado, week), curveGap = linha(previsto, week) + volta(week) + 'Z', weekPct = week * 2.5;
  const setWeek = (event) => { parar(); setSemana(+event.target.value); };
  const inicioFilme = week >= 40 ? 0 : week;
  const togglePlay = () => (playing ? parar() : animar(inicioFilme, 40, (40 - inicioFilme) * 240, true));
  const playLabel = playing ? 'Pausar' : week >= 40 ? 'Ver de novo' : 'Assistir à obra';
  const playIcon = playing ? 'M2 1h3.6v12H2zM8.4 1H12v12H8.4z' : 'M2.5 0.8L12.5 7L2.5 13.2z';
  const etapaAtual = R < 5 ? 0 : R < 57 ? 1 : R < 94 ? 2 : 3;
  const etapas = ETAPAS.map(([t, semana], i) => ({ t, on: i === etapaAtual, bg: i === etapaAtual ? TINTA : '#ffffff', fg: i === etapaAtual ? '#ffffff' : TINTA, bd: i === etapaAtual ? TINTA : '#9dbad4', go: () => animar(week, semana, 1300) }));

  return (
    <section style={{ backgroundColor: '#f4fbfe', backgroundImage: 'linear-gradient(#e2f1f9 1px, transparent 1px), linear-gradient(90deg, #e2f1f9 1px, transparent 1px)', backgroundSize: '44px 44px' }}>
      <div className="v-w v-hero" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: '0 24px', paddingTop: 24 }}>
        <div style={{ flex: '1 1 400px', minWidth: 0, alignSelf: 'center', padding: '16px 0 36px' }}>
          <h1 style={{ margin: 0, fontSize: 'clamp(33px, 3.9vw, 54px)', lineHeight: 1.08, letterSpacing: '-0.05em', fontWeight: 700 }}>Sua obra sob controle, <span style={{ color: '#0088bd', display: 'block' }}>do planejamento<br />à execução.</span></h1>
          <p style={{ margin: '22px 0 0', maxWidth: 460, fontSize: 17, color: '#34557f' }}>Planejamento, acompanhamento, qualidade e suprimentos em uma única plataforma, para obras mais eficientes e previsíveis.</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 30 }}>
            <a className="v-b v-p" href="#contato">Solicitar demonstração</a>
            <a className="v-b v-o" href="#modulos">Conhecer os módulos</a>
          </div>
        </div>
        <div className="v-obra" style={{ flex: '1.12 1 460px', minWidth: 0, maxWidth: '100%' }}>
          <svg viewBox="-425 -105 1090 895" role="img" aria-label={obraLabel} style={{ display: 'block', width: '100%', height: 'auto', overflow: 'visible', marginBottom: -14, position: 'relative', zIndex: 1 }}>
            <defs>
              <linearGradient id="v-gf" gradientUnits="userSpaceOnUse" x1={g.gf.x1} y1={g.gf.y1} x2={g.gf.x2} y2={g.gf.y2}>
                <stop offset="0" stopColor="#d3f5fc" />
                <stop offset="0.3" stopColor="#6fcdea" />
                <stop offset="0.68" stopColor="#2c8ecb" />
                <stop offset="1" stopColor="#0e5aa8" />
              </linearGradient>
              <linearGradient id="v-gl" gradientUnits="userSpaceOnUse" x1={g.gl.x1} y1={g.gl.y1} x2={g.gl.x2} y2={g.gl.y2}>
                <stop offset="0" stopColor="#3b8cc9" />
                <stop offset="1" stopColor="#082f70" />
              </linearGradient>
              <linearGradient id="v-gw" gradientUnits="userSpaceOnUse" x1={g.gw.x1} y1={g.gw.y1} x2={g.gw.x2} y2={g.gw.y2}>
                <stop offset="0" stopColor="#a9e6f5" />
                <stop offset="1" stopColor="#2378b9" />
              </linearGradient>
            </defs>
            <g fill="none" strokeLinejoin="round" strokeLinecap="round">
              {back.map((s, chave) => (
                <path key={chave} className="v-m" d={s.d} fill={s.f} stroke={s.k} strokeWidth={s.w} style={{ opacity: s.o, transform: s.t, transitionDelay: `${s.dl}ms` }} />
              ))}
              <g className="v-m" style={{ opacity: cabO, transform: `translateY(${cabY}px)` }}>
                <path d={cab.s} fill="#7ea8c9" stroke="#052766" />
                <path d={cab.f} fill="#ffffff" stroke="#052766" />
                <path d={cab.t} fill="#ffffff" stroke="#052766" />
                <path d={cab.g} fill="#8fd9ee" />
              </g>
              {front.map((s, chave) => (
                <path key={chave} className="v-m" d={s.d} fill={s.f} stroke={s.k} strokeWidth={s.w} style={{ opacity: s.o, transform: s.t, transitionDelay: `${s.dl}ms` }} />
              ))}
              {plans.map((s, chave) => (
                <path key={chave} className="v-m" d={s.d} stroke={s.k} strokeWidth={s.w} strokeDasharray={s.dash} style={{ opacity: s.o }} />
              ))}
              <g className="v-m" style={{ opacity: craneO }}>
                <g style={{ transform: `translate(${hook.x}px, ${hook.y}px)`, transition: 'transform .6s ease-out' }}>
                  <path d="M-12 0h24v7h-24z" fill="#0b4d97" />
                  <path d="M-0.8 0h1.6v1h-1.6z" fill="#0b4d97" style={{ transformBox: 'view-box', transformOrigin: '0 0', transform: `scaleY(${hook.drop})`, transition: 'transform .6s ease-out' }} />
                  <g style={{ transform: `translateY(${hook.drop}px)`, transition: 'transform .6s ease-out' }}>
                    <path d="M0 0L-26 20M0 0L26 20" stroke="#0b4d97" strokeWidth="1.4" />
                    <path d="M-34 20h68v4h-68zM-34 25h68v4h-68z" fill="#00c4e7" stroke="#052766" />
                  </g>
                </g>
              </g>
            </g>
          </svg>
        </div>
      </div>
      <div style={{ background: '#ffffff', borderTop: '2px solid #052766' }}>
        <div className="v-w" style={{ display: 'flex', flexWrap: 'wrap', gap: '10px 48px', paddingTop: 22, paddingBottom: 22, alignItems: 'center' }}>
          <div style={{ flex: '1 1 300px', minWidth: 0 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '4px 18px' }}>
              <strong style={{ fontSize: 26, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums' }}>Semana {week}</strong>
              <span style={{ fontSize: 14, color: '#34557f' }}>Obra de exemplo, 40 semanas</span>
            </div>
            <div style={{ display: 'flex', gap: 26, margin: '6px 0', fontSize: 15, fontVariantNumeric: 'tabular-nums' }}>
              <span>Previsto <b>{pPct}%</b></span>
              <span>Realizado <b>{rPct}%</b></span>
            </div>
            <p aria-live="polite" style={{ margin: 0, minHeight: 46, fontSize: 14, color: msgColor }}>{msg}</p>
          </div>
          <div style={{ flex: '2.2 1 520px', minWidth: 0, maxWidth: '100%' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px 20px', margin: '0 14px 10px', fontSize: 14, color: '#34557f' }}>
              <b style={{ color: '#052766' }}>Curva S</b>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}><i style={{ width: 20, borderTop: '2px dashed #7fa3c9' }} />Previsto</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}><i style={{ width: 20, borderTop: '4px solid #00a9d0' }} />Realizado</span>
              <button className="v-b v-p" type="button" onClick={togglePlay} style={{ minHeight: 44, padding: '0 18px', gap: 10, fontSize: 14, marginLeft: 'auto' }}><svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
                  <path d={playIcon} />
                </svg>{playLabel}</button>
            </div>
            <div style={{ position: 'relative', height: 96, margin: '0 14px' }}>
              <svg viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible' }}>
                <g fill="none">
                  <path d={curveGap} fill="#d5f4fb" />
                  <path d={curveP} stroke="#7fa3c9" strokeWidth="2" strokeDasharray="5 5" vectorEffect="non-scaling-stroke" />
                  <path d={curveR} stroke="#00a9d0" strokeWidth="4" vectorEffect="non-scaling-stroke" />
                </g>
              </svg>
              <svg viewBox="0 0 400 10" preserveAspectRatio="none" aria-hidden="true" style={{ position: 'absolute', left: 0, top: '100%', width: '100%', height: 10, overflow: 'visible' }}>
                <path d={g.ticks} stroke="#7fa3c9" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                <path d="M0 0H400" stroke="#052766" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
              </svg>
              <span style={{ position: 'absolute', left: `${weekPct}%`, top: 0, bottom: -14, width: 2, marginLeft: -1, background: '#052766' }} />
            </div>
            <label style={{ display: 'block' }}>
              <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)' }}>Semana da obra</span>
              <input id="semana" className="v-r" type="range" min="0" max="40" step="1" value={week} onChange={setWeek} />
            </label>
            <div role="group" aria-label="Etapas da obra" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '6px 14px 0' }}>
              {etapas.map((e, chave) => (
                <button key={chave} type="button" aria-pressed={e.on} onClick={e.go} style={{ flex: '1 1 110px', minHeight: 44, padding: '0 10px', border: `1.5px solid ${e.bd}`, borderRadius: 8, background: e.bg, color: e.fg, font: '600 14px Sora, sans-serif', cursor: 'pointer', transition: 'background-color .25s, color .25s, border-color .25s' }}>{e.t}</button>
              ))}
            </div>
            <p style={{ margin: '12px 14px 0', fontSize: 14, color: '#34557f' }}>Arraste a Curva S ou escolha uma etapa. O contorno azul é o que já deveria estar pronto.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
