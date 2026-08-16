import { useEffect, useId, useRef } from "react";

/**
 * Simple modal dialog. Callers own open state.
 * Prefer this over window.prompt / confirm for branded UX.
 */
const ConfirmDialog = ({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  confirmClass = "btn-primary",
  onConfirm,
  onCancel,
  children,
}) => {
  const titleId = useId();
  const confirmRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    confirmRef.current?.focus();
    const onKey = (event) => {
      if (event.key === "Escape") onCancel?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div className="modal modal-open" role="presentation">
      <div
        className="modal-box"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <h3 id={titleId} className="font-bold text-lg">
          {title}
        </h3>
        {description && <p className="py-2 text-base-content/70">{description}</p>}
        {children}
        <div className="modal-action">
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button
            ref={confirmRef}
            type="button"
            className={`btn ${confirmClass}`}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
      <button type="button" className="modal-backdrop bg-black/40" aria-label="Close" onClick={onCancel} />
    </div>
  );
};

export default ConfirmDialog;
