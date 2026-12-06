import { useState } from "react";
import { Modal } from "../components/Primitives";
type Confirmation = {
  title: string;
  message: string;
  label: string;
  action: () => Promise<void>;
};
export function useConfirmation() {
  const [item, setItem] = useState<Confirmation | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return {
    ask: (
      title: string,
      message: string,
      label: string,
      action: () => Promise<void>,
    ) => {
      setError("");
      setItem({ title, message, label, action });
    },
    dialog: item && (
      <Modal
        title={item.title}
        onClose={() => {
          if (!busy) setItem(null);
        }}
      >
        <div className="confirm-body">
          <p>{item.message}</p>
          {error && <p role="alert">{error}</p>}
        </div>
        <footer className="modal-footer">
          <button
            className="btn secondary"
            disabled={busy}
            onClick={() => setItem(null)}
          >
            Volver
          </button>
          <button
            className="btn primary"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await item.action();
                setItem(null);
              } catch (e) {
                setError((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? "Guardando…" : item.label}
          </button>
        </footer>
      </Modal>
    ),
  };
}
