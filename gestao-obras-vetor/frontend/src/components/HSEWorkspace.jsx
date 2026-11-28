import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, HardHat } from 'lucide-react';
import { getHseGroups, hseSections } from './hseNavigation';

export default function HSEWorkspaceHeader({ projetoId, tab, access, onNavigate, children }) {
  const section = hseSections.find(item => item.id === tab) || hseSections[0];
  return <header className="hse-header hse-workspace-header">
    <div className="hse-heading-copy">
      <div className="hse-breadcrumb"><HardHat size={16} aria-hidden="true" />
        {projetoId ? <><Link to={`/projeto/${projetoId}/hse?aba=visao`}>HSE</Link><ChevronRight size={13} aria-hidden="true" /><span>{section.group}</span></> : <span>HSE · Mão de obra</span>}
      </div>
      <h1>{section.title || section.label}</h1>
      <p className="hse-page-description">{section.description}</p>
    </div>
    <div className="hse-header-actions">
      {projetoId && <label className="hse-section-switcher">Ir para seção
        <select value={tab} onChange={event => onNavigate(event.target.value)}>
          {getHseGroups(access).map(group => <optgroup key={group.label} label={group.label}>
            {group.sections.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
          </optgroup>)}
        </select>
      </label>}
      {children}
    </div>
  </header>;
}
