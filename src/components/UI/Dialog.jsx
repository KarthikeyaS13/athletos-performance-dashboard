import { useId, useLayoutEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { Button } from './Button';

/** A modal window. The browser traps focus, closes it on Escape and returns focus afterwards. */
export const Dialog = ({ title, onClose, children, className = 'max-w-md' }) => {
  const ref = useRef(null);
  const titleId = useId();

  // A layout effect closes the dialog while it is still on the page, which is what gives focus back.
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === ref.current && onClose()}
      className={`w-[calc(100%-2rem)] ${className} m-auto max-h-[calc(100dvh-2rem)] overflow-y-auto p-0 rounded-2xl border border-line bg-surface text-ink shadow-2xl backdrop:bg-black/60`}
    >
      <div className="p-6">
        <div className="flex justify-between items-start gap-4 mb-4">
          <h2 id={titleId} className="text-xl font-bold">{title}</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="-mr-2 -mt-2 flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-lg text-muted hover:bg-raised">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
};

/** Asks before something that cannot be undone. Stays open and says why when onConfirm fails. */
export const ConfirmDialog = ({ title, children, confirmLabel, onConfirm, onClose }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const confirm = async () => {
    setBusy(true);
    setError('');
    try {
      await onConfirm();
      onClose();
    } catch (err) {
      setError(typeof err === 'string' ? err : err.message);
      setBusy(false);
    }
  };

  return (
    <Dialog title={title} onClose={onClose}>
      <div className="mb-6 text-sm text-muted">{children}</div>
      {error && <p role="alert" className="mb-4 text-sm text-danger">{error}</p>}
      <div className="flex justify-end gap-3">
        <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
        <Button type="button" variant="danger" onClick={confirm} disabled={busy}>{confirmLabel}</Button>
      </div>
    </Dialog>
  );
};
