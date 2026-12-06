"use client";
import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { request } from "../api";
import { datetime } from "../../shared/format";
import type { SaleNotification } from "../../shared/contracts";
import { Modal } from "./Primitives";
export default function Notifications({
  onView,
}: {
  onView: (target?: string) => void;
}) {
  const [data, setData] = useState<{
      items: SaleNotification[];
      unread: number;
    }>({ items: [], unread: 0 }),
    [open, setOpen] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    let disposed = false;
    const update = async () => {
      try {
        const next = await request<typeof data>("notifications");
        if (!disposed) {
          setData(next);
          setError("");
        }
      } catch (e) {
        if (!disposed) setError((e as Error).message);
      }
    };
    void update();
    const timer = setInterval(() => {
      if (!document.hidden) void update();
    }, 5000);
    return () => {
      disposed = true;
      clearInterval(timer);
    };
  }, []);
  return (
    <>
      <button
        className="icon-btn notification-toggle"
        aria-label={`Notificaciones, ${data.unread} sin leer`}
        onClick={() => setOpen(true)}
      >
        <Bell size={19} />
        {data.unread > 0 && <b>{data.unread}</b>}
      </button>
      <span className="sr-only" role="status">
        {data.unread > 0 ? `${data.unread} notificaciones sin leer` : ""}
      </span>
      {open && (
        <Modal
          title="Notificaciones"
          subtitle="Nuevas solicitudes de tu equipo · actualización cada 5 segundos"
          onClose={() => setOpen(false)}
        >
          <div className="notification-list">
            {error && <p role="alert">{error}</p>}
            {!data.items.length && !error && (
              <p>No hay notificaciones todavía.</p>
            )}
            {data.items.map((n) => (
              <button
                className={n.read ? "read" : "unread"}
                key={n.id}
                onClick={async () => {
                  try {
                    await request(`notifications/${n.id}`, "PATCH", {});
                    setData((d) => ({
                      ...d,
                      unread: Math.max(0, d.unread - (n.read ? 0 : 1)),
                      items: d.items.map((i) =>
                        i.id === n.id ? { ...i, read: true } : i,
                      ),
                    }));
                    setOpen(false);
                    onView(n.target);
                  } catch (e) {
                    setError((e as Error).message);
                  }
                }}
              >
                <strong>{n.title}</strong>
                <span>{n.detail}</span>
                <small>{datetime(n.createdAt)}</small>
              </button>
            ))}
          </div>
        </Modal>
      )}
    </>
  );
}
