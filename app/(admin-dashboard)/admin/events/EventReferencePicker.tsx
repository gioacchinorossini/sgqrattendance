'use client';

import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';

export function EventReferencePicker({ name, label, options, addModalId, initialValue = '' }: {
  name: 'location' | 'organizer';
  label: string;
  options: string[];
  addModalId: string;
  initialValue?: string;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(initialValue);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  // Keep an event's existing value available even if its reference was retired.
  const choices = initialValue && !options.includes(initialValue) ? [initialValue, ...options] : options;
  const selected = choices.includes(value) ? value : '';
  const matches = choices.filter(option => option.toLowerCase().includes(query.trim().toLowerCase()));
  const activeOption = matches[activeIndex] !== undefined ? `${id}-option-${activeIndex}` : undefined;

  useEffect(() => {
    const form = trigger.current?.form;
    const modal = form?.closest('.modal');
    function closeSearch() { setOpen(false); }
    function reset() { setValue(initialValue); closeSearch(); }
    form?.addEventListener('reset', reset);
    modal?.addEventListener('hide.bs.modal', closeSearch);
    return () => {
      form?.removeEventListener('reset', reset);
      modal?.removeEventListener('hide.bs.modal', closeSearch);
    };
  }, [initialValue]);

  useEffect(() => {
    if (open) search.current?.focus();
  }, [open]);

  useEffect(() => {
    if (open && activeOption) document.getElementById(activeOption)?.scrollIntoView({ block: 'nearest' });
  }, [open, activeOption]);

  function select(option: string) {
    setValue(option);
    setOpen(false);
    trigger.current?.focus();
  }

  function searchKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') {
      event.preventDefault();
      if (activeOption) select(matches[activeIndex]);
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const next = event.key === 'ArrowDown' ? activeIndex + 1 : activeIndex < 0 ? matches.length - 1 : activeIndex - 1;
      setActiveIndex(Math.min(matches.length - 1, Math.max(0, next)));
    }
  }

  return (
    <div className="cabecs-reference-picker"
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
      onKeyDownCapture={event => {
        if (!open || event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        trigger.current?.focus();
      }}>
      <label className="form-label" htmlFor={`${id}-trigger`}>{label}</label>
      <input type="hidden" name={name} value={selected} />
      <div className="cabecs-form-control-action">
        <div className="cabecs-reference-control">
          <button className="cabecs-reference-trigger" id={`${id}-trigger`} ref={trigger} type="button"
            aria-label={selected ? `Change ${name} from ${selected}` : `Select ${name}`} aria-expanded={open}
            aria-controls={open ? `${id}-panel` : undefined}
            onClick={() => {
              if (!open) { setQuery(''); setActiveIndex(-1); }
              setOpen(!open);
            }}>
            <span className={selected ? 'cabecs-reference-chip' : undefined} title={selected || undefined}>{selected || `Select ${name}`}</span>
            {!selected && <i className="fas fa-chevron-down" aria-hidden="true" />}
          </button>
          {selected && <button className="cabecs-reference-remove" type="button" aria-label={`Remove ${name}`} onClick={() => select('')}>
            <i className="fas fa-xmark" aria-hidden="true" />
          </button>}
        </div>
        <button className="btn btn-outline-secondary" type="button" data-bs-toggle="modal"
          data-bs-target={`#${addModalId}`} aria-label={`Add ${name}`}>
          <i className="fas fa-plus" aria-hidden="true" />
        </button>
      </div>
      {open && <div className="cabecs-reference-panel" id={`${id}-panel`}>
        <input className="form-control" ref={search} type="search" role="combobox" autoComplete="off"
          aria-label={`Search ${name}s`} placeholder={`Search ${name}s`} aria-expanded="true" aria-autocomplete="list"
          aria-controls={`${id}-options`} aria-activedescendant={activeOption} value={query} onKeyDown={searchKeyDown}
          onChange={event => { setQuery(event.target.value); setActiveIndex(-1); }} />
        <div className="cabecs-reference-options" role="listbox" id={`${id}-options`} aria-label={`${label} choices`}>
          {matches.map((option, index) => <button key={option} id={`${id}-option-${index}`} type="button" role="option"
            aria-selected={option === selected} tabIndex={-1} data-highlighted={index === activeIndex || undefined}
            onMouseDown={event => event.preventDefault()} onClick={() => select(option)}>
            {option}
            {option === selected && <i className="fas fa-check" aria-hidden="true" />}
          </button>)}
        </div>
        {!matches.length && <p className="cabecs-reference-empty" role="status">{choices.length ? 'No matches' : `No saved ${name}s`}</p>}
      </div>}
    </div>
  );
}
