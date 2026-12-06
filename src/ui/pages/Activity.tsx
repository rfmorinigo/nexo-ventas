"use client";
import { Check, Package, ShoppingBag, Users } from "lucide-react";
import type { Activity } from "../../shared/contracts";
import { datetime } from "../../shared/format";
import { PageHeading, Empty } from "../components/Primitives";
export default function ActivityPage({ items }: { items: Activity[] }) {
  return (
    <>
      <PageHeading
        eyebrow="CADA CAMBIO TIENE SU HISTORIA"
        title="Actividad del equipo"
        description="Un registro compartido de los movimientos de tu negocio."
      />
      <div className="panel">
        <div className="section-heading">
          <h2>Últimos movimientos</h2>
          <span className="muted">Hasta 150 eventos recientes</span>
        </div>
        {items.length ? (
          <div className="activity-list">
            {items.map((a) => (
              <div className="activity-row" key={a.id}>
                <div className="activity-icon">
                  {a.action.includes("Venta") ? (
                    <Check size={19} />
                  ) : a.action.includes("Solicitud") ? (
                    <ShoppingBag size={19} />
                  ) : a.action.includes("persona") ? (
                    <Users size={19} />
                  ) : (
                    <Package size={19} />
                  )}
                </div>
                <div>
                  <strong>{a.action}</strong>
                  <p>{a.detail}</p>
                  <small>{a.actorName}</small>
                </div>
                <time>{datetime(a.createdAt)}</time>
              </div>
            ))}
          </div>
        ) : (
          <Empty
            title="Todo listo para empezar"
            description="Las altas de productos, cambios y ventas quedarán registradas acá."
          />
        )}
      </div>
    </>
  );
}
