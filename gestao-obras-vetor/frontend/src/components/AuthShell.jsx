import React from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import './AuthShellLogin.css';

// Entrada do sistema (login e recuperação de senha), na identidade do novo site.
function LoginShell({ children }) {
  return (
    <div className="auth-page auth-page-login">
      <header className="login-topbar">
        <div className="login-topbar-inner">
          <Link className="login-brandmark" to="/">
            <svg width="44" height="35" viewBox="525 73 152 121" aria-hidden="true" focusable="false">
              <path d="M527 75h40q7 0 11 6l46 73-22 34q-4 6-8 0z" fill="#002458" />
              <path d="M676 75h-30q-9 0-14 7l-23 34 16 28q4 5 8 0z" fill="#00c4e7" />
            </svg>
            <span><b>VETOR</b><small>Gerenciamento, consultoria e tecnologia</small></span>
          </Link>
          <div className="login-signup">
            <span>Ainda não tem conta?</span>
            <Link to="/criar-conta">Criar conta</Link>
          </div>
        </div>
      </header>

      <main className="login-stage">
        <div className="login-pitch">
          <h1>Sua obra sob controle, <span>do planejamento à execução.</span></h1>
          <p>Planejamento, acompanhamento, qualidade e suprimentos em uma única plataforma.</p>
          <img src={`${import.meta.env.BASE_URL}login-obra.svg`} width="1087" height="897" alt="" />
        </div>
        <div className="login-access">{children}</div>
      </main>
    </div>
  );
}

export default function AuthShell({ mode = 'login', children }) {
  if (mode !== 'register') return <LoginShell>{children}</LoginShell>;

  const visual = {
    image: `${import.meta.env.BASE_URL}auth-substation.png`,
    label: 'OPERAÇÃO CONECTADA',
    title: <>Conecte pessoas,<br /><em>projetos e decisões.</em></>,
    description: 'Comece com uma base organizada para acompanhar cada etapa da obra.',
    mantra: <>CONECTAR<br />PADRONIZAR<br />COORDENAR<br />ENTREGAR</>,
  };

  return (
    <main className="auth-page">
      <aside className={`auth-showcase auth-showcase-${mode}`}>
        <img className="auth-showcase-art" src={visual.image} alt="" aria-hidden="true" />
        <Link className="auth-showcase-brand" to="/" aria-label="Vetor Gestão de Obras — início">
          <img src={`${import.meta.env.BASE_URL}logo_vetor_transparente.png`} alt="" />
          <span><b>Vetor</b><small>Gestão de Obras</small></span>
        </Link>
        <div className="auth-showcase-copy">
          <span className="auth-showcase-label">{visual.label}</span>
          <h1>{visual.title}</h1>
          <i aria-hidden="true" />
          <p>{visual.description}</p>
        </div>
        <span className="auth-showcase-mantra">{visual.mantra}</span>
        <span className="auth-showcase-footer">Vetor <small>Gestão de Obras</small></span>
      </aside>

      <section className="auth-content">
        <div className="auth-content-inner">
          <div className="auth-switch">
            <span>Já tem uma conta?</span>
            <Link to="/login">
              Entrar <ArrowRight size={16} />
            </Link>
          </div>
          {children}
        </div>
      </section>
    </main>
  );
}
