import { useEffect, useRef, useState } from "react";
import { MoreVertical, Pencil, Trash2 } from "lucide-react";

/**
 * ⋮ menu for own messages — opens beside the bubble (left of sent, right of received if ever reused).
 */
const MessageActionsMenu = ({ mine, canEdit, onEdit, onDelete }) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    const onKey = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div
      ref={rootRef}
      className={`relative flex items-center self-center ${mine ? "order-first" : "order-last"}`}
    >
      <button
        type="button"
        className="btn btn-ghost btn-xs btn-circle opacity-60 hover:opacity-100"
        aria-label="Message options"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <MoreVertical size={16} />
      </button>

      {open && (
        <ul
          role="menu"
          className={`menu absolute z-20 w-36 rounded-box bg-base-100 p-1 shadow-lg ring-1 ring-base-300 ${
            mine ? "right-full mr-1" : "left-full ml-1"
          } top-1/2 -translate-y-1/2`}
        >
          {canEdit && (
            <li role="none">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onEdit();
                }}
              >
                <Pencil size={14} /> Edit
              </button>
            </li>
          )}
          <li role="none">
            <button
              type="button"
              role="menuitem"
              className="text-error"
              onClick={() => {
                setOpen(false);
                onDelete();
              }}
            >
              <Trash2 size={14} /> Delete
            </button>
          </li>
        </ul>
      )}
    </div>
  );
};

export default MessageActionsMenu;
