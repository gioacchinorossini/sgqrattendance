'use client';

import { useEffect, useId, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react';
import { api, label, type ApiQuery } from '../lib/client';

export function useResource<T = any>(path: string, query?: ApiQuery) {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{ key: string; data: T | null; error: string }>({ key: '', data: null, error: '' });
  const search = query ? new URLSearchParams(query).toString() : '';
  const key = path + '?' + search + '#' + revision;
  useEffect(() => {
    if (!path) return;
    let active = true;
    api<T>(path, undefined, new URLSearchParams(search)).then(
      data => { if (active) setResult({ key, data, error: '' }); },
      error => { if (active) setResult({ key, data: null, error: error.message }); },
    );
    return () => { active = false; };
  }, [key, path, search]);
  const current = result.key === key ? result : { data: null, error: '' };
  return { ...current, loading: Boolean(path && !current.data && !current.error),
    reload: () => setRevision(value => value + 1) };
}

export function useAction() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  async function run<T>(action: () => Promise<T>, success?: string | ((data: T) => string)) {
    setBusy(true);
    setMessage(null);
    try {
      const data = await action();
      if (success) setMessage({ text: typeof success === 'function' ? success(data) : success });
      return data;
    } catch (error) {
      setMessage({ text: error.message, error: true });
      return null;
    } finally {
      setBusy(false);
    }
  }
  return { busy, message, run };
}

export function Notice({ error, children }: { error?: boolean; children?: ReactNode }) {
  if (!children) return null;
  return <p className={'notice' + (error ? ' notice-error' : '')} role={error ? 'alert' : 'status'}>{children}</p>;
}

export function Feedback({ action }) {
  return <Notice error={action.message?.error}>{action.message?.text}</Notice>;
}

export function ResourceState({ resource }) {
  if (resource.error) return <div><Notice error>{resource.error}</Notice><button className="secondary" onClick={resource.reload}>Retry</button></div>;
  if (resource.loading) return <p className="empty" role="status">Loading…</p>;
  return null;
}

type FieldProps = {
  label: string;
  name?: string;
  type?: string;
  options?: (string | { value: string; text: string })[];
  optionalLabel?: string;
  value?: string | number;
  defaultValue?: string | number;
  onChange?: (event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => void;
  autoComplete?: string;
  placeholder?: string;
  pattern?: string;
  required?: boolean;
  disabled?: boolean;
  minLength?: number;
  maxLength?: number;
  min?: string | number;
  max?: string | number;
  list?: string;
};
export function Field({ label: title, name, type = 'text', options, optionalLabel, ...props }: FieldProps) {
  return <label className="field"><span>{title}</span>
    {options ? <select name={name} {...props}>
      {optionalLabel && <option value="">{optionalLabel}</option>}
      {options.map(option => {
        const { value, text } = typeof option === 'string' ? { value: option, text: label(option) } : option;
        return <option key={value} value={value}>{text}</option>;
      })}
    </select> : type === 'textarea' ? <textarea name={name} {...props} /> : <input name={name} type={type} {...props} />}
  </label>;
}

export function formValues(event: FormEvent<HTMLFormElement>): Record<string, string> {
  event.preventDefault();
  return Object.fromEntries([...new FormData(event.currentTarget)].map(([key, value]) => [key, String(value)]));
}

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, [ref]);
  return <dialog ref={ref} aria-labelledby={headingId} onCancel={onClose}>
    <div className="dialog-layout">
      <header className="dialog-heading"><h2 id={headingId}>{title}</h2>
        <button type="button" className="icon-button" aria-label="Close dialog" onClick={onClose}>×</button>
      </header>
      <div className="dialog-body">{children}</div>
    </div>
  </dialog>;
}

export function Table({ columns, rows, empty = 'No records found.' }) {
  if (!rows.length) return <p className="empty">{empty}</p>;
  return <div className="table-scroll"><table>
    <thead><tr>{columns.map(column => <th key={column.title} scope="col">{column.title}</th>)}</tr></thead>
    <tbody>{rows.map(row => <tr key={row.id}>{columns.map(column =>
      <td key={column.title}>{column.render(row)}</td>,
    )}</tr>)}</tbody>
  </table></div>;
}

export function Status({ value }) {
  const status = label(value);
  return <span className="status" data-status={status.toLowerCase()}>{status}</span>;
}
