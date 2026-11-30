'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import type { OrganizerRecord } from '@/lib/data/settings';
import { removeOrganizer, saveOrganizer, type OrganizerActionResult } from './actions';

export function Organizers({ organizers }: { organizers: OrganizerRecord[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [notice, setNotice] = useState<OrganizerActionResult>(null);
  const [saveResult, save, saving] = useActionState(saveOrganizer, null);
  const [deleteResult, remove, removing] = useActionState(removeOrganizer, null);

  useEffect(() => {
    if (!saveResult?.ok) return;
    dialog.current?.close();
    setName('');
    setDescription('');
    setNotice(saveResult);
  }, [saveResult]);

  useEffect(() => {
    if (deleteResult) setNotice(deleteResult);
  }, [deleteResult]);

  return (
    <div id="organizers" className="content-section">
      <header className="cabecs-page-heading">
        <h1>Organizers</h1>
        <button type="button" className="btn btn-primary" onClick={() => {
          setSubmitted(false);
          setNotice(null);
          dialog.current?.showModal();
        }}>
          <i className="fas fa-plus" aria-hidden="true" /> Add Organizer
        </button>
      </header>
      {notice && <p className={'alert alert-' + (notice.ok ? 'success' : 'danger')}
        role={notice.ok ? 'status' : 'alert'}>{notice.message}</p>}
      <div className="table-responsive cabecs-table-panel">
        <table className="table table-bordered" id="organizersTable">
          <thead><tr><th scope="col">Name</th><th scope="col">Description</th><th scope="col">Actions</th></tr></thead>
          <tbody>
            {organizers.map(organizer => (
              <tr key={organizer.id}>
                <td>{organizer.name}</td>
                <td>{organizer.description}</td>
                <td>
                  <form action={remove} onSubmit={event => {
                    if (!window.confirm('Delete this organizer?')) event.preventDefault();
                    else setNotice(null);
                  }}>
                    <input type="hidden" name="id" value={organizer.id} />
                    <button type="submit" className="btn btn-outline-danger btn-sm" disabled={removing}
                      aria-label={'Delete ' + organizer.name}>
                      <i className="fas fa-trash" aria-hidden="true" />
                    </button>
                  </form>
                </td>
              </tr>
            ))}
            {organizers.length === 0 && <tr><td colSpan={3} className="text-center text-muted">No organizers yet</td></tr>}
          </tbody>
        </table>
      </div>
      <dialog ref={dialog} className="cabecs-organizer-dialog" aria-labelledby="organizer-dialog-title"
        onCancel={event => { if (saving) event.preventDefault(); }}>
        <form action={save} className="modal-content" onSubmit={() => setSubmitted(true)}>
          <div className="modal-header">
            <h2 className="modal-title fs-5" id="organizer-dialog-title">Add Organizer</h2>
            <button type="button" className="btn-close" aria-label="Close" disabled={saving} onClick={() => dialog.current?.close()} />
          </div>
          <div className="modal-body">
            {submitted && !saving && saveResult && !saveResult.ok && <p className="alert alert-danger" role="alert">{saveResult.message}</p>}
            <div className="mb-3">
              <label className="form-label" htmlFor="organizer-name">Organizer Name *</label>
              <input id="organizer-name" className="form-control" name="name" required maxLength={200} value={name}
                onChange={event => setName(event.target.value)} />
            </div>
            <label className="form-label" htmlFor="organizer-description">Description</label>
            <textarea id="organizer-description" className="form-control" name="description" rows={2} maxLength={20000}
              value={description} onChange={event => setDescription(event.target.value)} />
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" disabled={saving} onClick={() => dialog.current?.close()}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save Organizer'}</button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
