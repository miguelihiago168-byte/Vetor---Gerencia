import React, { useState } from 'react';
import { enviarContato } from '../../services/api';
import { obterMaquete } from './maquete';
import { MODULOS } from './modulosDados';
import { TINTA } from './movimento';
import useRecaptcha, { RECAPTCHA_SITE_KEY } from './useRecaptcha';

const VAZIO = { nome: '', empresa: '', email: '', fone: '', mensagem: '' };
const INDISPONIVEL = 'O formulário de contato está temporariamente indisponível.';

// A API aceita só DDD e número; o +55 sugerido no campo sai antes do envio.
const semCodigoDoPais = (fone) => { const digitos = fone.replace(/\D/g, ''); return /^55\d{10,11}$/.test(digitos) ? digitos.slice(2) : digitos; };

// Nome, empresa, e-mail e telefone são obrigatórios na API de contato.
const conferir = (form) => {
  if (form.nome.trim().length < 2) return ['nome', 'Escreva seu nome para a equipe saber com quem falar.'];
  if (form.empresa.trim().length < 2) return ['empresa', 'Informe o nome da sua empresa.'];
  if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) return ['email', 'Informe um e-mail válido para retornarmos.'];
  if (!/^\d{10,11}$/.test(semCodigoDoPais(form.fone))) return ['fone', 'Informe um telefone com DDD para retornarmos.'];
  return null;
};

export default function Contato({ want, setWant, done, setDone }) {
  const [form, setForm] = useState(VAZIO);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);
  const captcha = useRecaptcha(!done);
  const { fin } = obterMaquete();
  const err = RECAPTCHA_SITE_KEY ? erro || captcha.erro : INDISPONIVEL;
  const picked = want.length ? want.join(', ') : 'visão geral da plataforma';

  const mudar = ({ target: { name, value } }) => { setForm((atual) => ({ ...atual, [name]: value })); setErro(''); };
  const chips = MODULOS.map(([, t]) => { const on = want.includes(t); return { t, on, bg: on ? TINTA : '#ffffff', fg: on ? '#ffffff' : TINTA, bd: on ? TINTA : '#9dbad4', pick: () => setWant(on ? want.filter((x) => x !== t) : [...want, t]) }; });

  const submit = async (event) => {
    event.preventDefault();
    if (enviando || !RECAPTCHA_SITE_KEY) return;
    const campos = event.currentTarget.elements, falta = conferir(form);
    if (falta) { setErro(falta[1]); campos[falta[0]].focus(); return; }
    if (!captcha.token) { setErro('Confirme que você não é um robô antes de enviar.'); return; }
    setErro(''); setEnviando(true);
    try {
      const mensagem = [`Quer ver primeiro: ${picked}.`, form.mensagem.trim()].filter(Boolean).join('\n\n');
      await enviarContato({ nome: form.nome.trim(), empresa: form.empresa.trim(), email: form.email.trim(), telefone: semCodigoDoPais(form.fone), mensagem, recaptchaToken: captcha.token });
      setDone(true);
    } catch (error) {
      setErro(error.response?.data?.erro || 'Não foi possível enviar sua mensagem. Tente novamente.');
      captcha.reiniciar();
    } finally { setEnviando(false); }
  };
  const novoPedido = () => { setForm(VAZIO); setDone(false); };

  return (
    <section id="contato" style={{ position: 'relative', background: '#f4fbfe', padding: 'clamp(64px, 8vw, 112px) 0', overflow: 'clip' }}>
      <div className="v-w" style={{ position: 'relative', display: 'flex', flexWrap: 'wrap', gap: '36px 64px', alignItems: 'flex-start' }}>
        <div style={{ flex: '1 1 360px', minWidth: 0 }}>
          <h2 className="v-h2">Fale com a nossa equipe e solicite uma demonstração.</h2>
          <p style={{ margin: '18px 0 0', maxWidth: 440, fontSize: 17, color: '#34557f' }}>Veja na prática como a Vetor pode trazer mais controle e eficiência para a sua obra.</p>
          <svg className="v-fin" viewBox="-425 25 1090 765" role="img" aria-label="Prédio entregue, com fachada, cobertura e paisagismo prontos" style={{ display: 'block', width: '112%', margin: '34px 0 0 -6%', height: 'auto' }}>
            <g fill="none" strokeLinejoin="round" strokeLinecap="round">
              {fin.map((s, chave) => (
                <path key={chave} d={s.d} fill={s.f} stroke={s.k} strokeWidth={s.w} />
              ))}
            </g>
          </svg>
        </div>
        <div style={{ flex: '1.25 1 440px', minWidth: 0, maxWidth: '100%', background: '#ffffff', borderRadius: 14, padding: 'clamp(20px, 3vw, 36px)', boxSizing: 'border-box', boxShadow: '0 20px 50px rgba(5, 39, 102, .14)' }}>
          {!done && (
            <form noValidate onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <fieldset style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
                <legend style={{ padding: 0, fontWeight: 600, marginBottom: 10 }}>O que você quer ver primeiro?</legend>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {chips.map((c, chave) => (
                    <button key={chave} type="button" aria-pressed={c.on} onClick={c.pick} style={{ minHeight: 44, padding: '0 15px', borderRadius: 8, border: `1.5px solid ${c.bd}`, background: c.bg, color: c.fg, font: '500 14px Sora, sans-serif', cursor: 'pointer', transition: 'background-color .2s, color .2s' }}>{c.t}</button>
                  ))}
                </div>
              </fieldset>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(210px, 100%), 1fr))', gap: 16 }}>
                <label style={{ fontSize: 14, fontWeight: 600, display: 'flex', flexDirection: 'column', gap: 6 }}>Nome<input id="nome" className="v-f" name="nome" autoComplete="name" value={form.nome} onChange={mudar} maxLength={120} /></label>
                <label style={{ fontSize: 14, fontWeight: 600, display: 'flex', flexDirection: 'column', gap: 6 }}>Empresa<input id="empresa" className="v-f" name="empresa" autoComplete="organization" value={form.empresa} onChange={mudar} maxLength={160} /></label>
                <label style={{ fontSize: 14, fontWeight: 600, display: 'flex', flexDirection: 'column', gap: 6 }}>E-mail<input id="email" className="v-f" name="email" type="email" autoComplete="email" value={form.email} onChange={mudar} maxLength={254} /></label>
                <label style={{ fontSize: 14, fontWeight: 600, display: 'flex', flexDirection: 'column', gap: 6 }}>Telefone ou WhatsApp<input id="fone" className="v-f" name="fone" type="tel" autoComplete="tel" placeholder="+55 (11) 99999-9999" value={form.fone} onChange={mudar} maxLength={30} /></label>
              </div>
              <label style={{ fontSize: 14, fontWeight: 600, display: 'flex', flexDirection: 'column', gap: 6 }}>Mensagem, se quiser<textarea id="mensagem" className="v-f" name="mensagem" rows="3" placeholder="Conte um pouco sobre a sua obra" value={form.mensagem} onChange={mudar} maxLength={3600} style={{ padding: '12px 14px', resize: 'vertical' }} /></label>
              {RECAPTCHA_SITE_KEY && <div ref={captcha.area} />}
              {err && (
                <p role="alert" className="v-in" style={{ margin: 0, color: '#b3261e', fontSize: 15 }}>{err}</p>
              )}
              <button className="v-b v-p" type="submit" disabled={enviando || !RECAPTCHA_SITE_KEY} style={{ minHeight: 54, fontSize: 16 }}>{enviando ? 'Enviando...' : 'Solicitar demonstração'}</button>
            </form>
          )}
          {done && (
            <div className="v-in" role="status" style={{ padding: '24px 0' }}>
              <svg width="76" height="61" viewBox="525 73 152 121" aria-hidden="true">
                <path d="M527 75h40q7 0 11 6l46 73-22 34q-4 6-8 0z" fill="#002458" />
                <path d="M676 75h-30q-9 0-14 7l-23 34 16 28q4 5 8 0z" fill="#00c4e7" />
              </svg>
              <h3 style={{ margin: '20px 0 8px', fontSize: 26, lineHeight: 1.2, letterSpacing: '-0.03em' }}>Pedido enviado, {form.nome}.</h3>
              <p style={{ margin: '0 0 6px', color: '#34557f' }}>Na demonstração, começamos por: {picked}.</p>
              <p style={{ margin: '0 0 22px', color: '#34557f', fontSize: 14 }}>Em breve nossa equipe entrará em contato.</p>
              <button className="v-b v-o" type="button" onClick={novoPedido}>Fazer outro pedido</button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
