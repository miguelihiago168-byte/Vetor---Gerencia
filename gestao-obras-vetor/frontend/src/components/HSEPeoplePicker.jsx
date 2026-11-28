import React, { useId, useState } from 'react';

export default function HSEPeoplePicker({ label, options, value = [], onChange, disabled = false, required = false, note }) {
  const id = useId();
  const [search, setSearch] = useState('');
  const selected = new Set(value.map(String));
  const filtered = options.filter(option => option.label.toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR')));
  return <fieldset className="hse-people-picker" disabled={disabled} aria-describedby={note ? `${id}-note` : undefined}>
    <legend>{label}{required && <span aria-hidden="true"> *</span>}</legend>
    <div className="hse-picker-heading"><span>{selected.size} selecionado{selected.size === 1 ? '' : 's'}</span>
      {selected.size > 0 && !disabled && <button type="button" className="hse-action" onClick={() => onChange([])}>Limpar seleção</button>}
    </div>
    {options.length > 8 && <label className="hse-picker-search"><span className="hse-visually-hidden">Buscar em {label.toLowerCase()}</span><input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Buscar pessoa" /></label>}
    <div className="hse-picker-options">{filtered.map((option, index) => <label key={option.value}>
      <input type="checkbox" value={String(option.value)} checked={selected.has(String(option.value))} required={required && !selected.size && index === 0}
        onChange={event => onChange(event.target.checked ? [...value, option.value] : value.filter(item => String(item) !== String(option.value)))} />
      <span>{option.label}</span>
    </label>)}{!filtered.length && <p>{options.length ? 'Nenhuma pessoa corresponde à busca.' : 'Nenhuma pessoa disponível para seleção.'}</p>}</div>
    {note && <small id={`${id}-note`}>{note}</small>}
  </fieldset>;
}
