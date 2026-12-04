import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { Spinner } from "./ui";

export function Modal({ open, onClose, title, children, footer, size = "max-w-lg" }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose?.();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    ref.current?.focus();
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-0 sm:items-center sm:p-4" onMouseDown={onClose}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title}
        className={`card w-full ${size} max-h-[92vh] overflow-y-auto rounded-b-none p-6 outline-none fade-in sm:rounded-2xl`}
        onMouseDown={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="text-xl font-semibold">{title}</h2>
          <button onClick={onClose} className="rounded-full p-1.5 text-muted hover:bg-cream" aria-label="Close"><X className="h-5 w-5" /></button>
        </div>
        {children}
        {footer && <div className="mt-6 flex flex-wrap justify-end gap-3">{footer}</div>}
      </div>
    </div>
  );
}

/**
 * Confirmation dialog. `onConfirm(text)` may be async; it receives the optional textarea value.
 */
export function ConfirmDialog({ open, onClose, onConfirm, title, message, confirmLabel = "Confirm", danger, withInput, inputLabel, inputRequired }) {
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState("");
  useEffect(() => { if (open) setText(""); }, [open]);
  const go = async () => {
    setBusy(true);
    try { await onConfirm(text); onClose(); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={busy ? undefined : onClose} title={title}
      footer={<>
        <button className="btn-outline" onClick={onClose} disabled={busy}>Go back</button>
        <button className={danger ? "btn-danger" : "btn-primary"} onClick={go} disabled={busy || (inputRequired && !text.trim())}>
          {busy && <Spinner className="h-4 w-4" />}{confirmLabel}
        </button>
      </>}>
      <p className="text-sm text-muted">{message}</p>
      {withInput && (
        <div className="mt-4">
          <label className="label" htmlFor="confirm-text">{inputLabel}</label>
          <textarea id="confirm-text" rows={3} className="input" value={text} onChange={(e) => setText(e.target.value)} />
        </div>
      )}
    </Modal>
  );
}
