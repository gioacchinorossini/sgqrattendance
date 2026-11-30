'use client';

import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';

export function AdminDialog({ title, children, footer, id, wide = false, onClose }: {
  title: string; children: ReactNode; footer?: ReactNode; id?: string; wide?: boolean; onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useLayoutEffect(() => {
    dialog.current?.showModal();
  }, []);

  return <dialog ref={dialog} id={id} className={`cabecs-dialog${wide ? ' cabecs-dialog-wide' : ''}`}
    aria-labelledby={titleId} onClose={onClose}>
    <div className="modal-content">
      <div className="modal-header">
        <h2 className="modal-title" id={titleId}>{title}</h2>
        <button type="button" className="btn-close" aria-label="Close" onClick={() => dialog.current?.close()} />
      </div>
      <div className="modal-body">{children}</div>
      {footer && <div className="modal-footer">{footer}</div>}
    </div>
  </dialog>;
}
