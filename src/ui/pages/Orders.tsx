"use client";
import { useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  ShoppingBag,
  X,
  Clock3,
} from "lucide-react";
import type { Order } from "../../shared/contracts";
import { money, datetime } from "../../shared/format";
import { Empty, PageHeading } from "../components/Primitives";
export default function Orders({
  orders,
  isOwner,
  onStatus,
  navigate,
}: {
  orders: Order[];
  isOwner: boolean;
  onStatus: (o: Order, s: "confirmed" | "cancelled") => void;
  navigate: () => void;
}) {
  const [filter, setFilter] = useState("all");
  const [expanded, setExpanded] = useState("");
  const filtered = orders.filter(
    (o) => filter === "all" || o.status === filter,
  );
  return (
    <>
      <PageHeading
        eyebrow="CADA PEDIDO, UN PASO MÁS"
        title="Solicitudes"
        description={
          isOwner
            ? "Revisá los pedidos del equipo y confirmá las ventas."
            : "Seguí el estado de tus solicitudes."
        }
      />
      <div className="order-stats">
        <div>
          <Clock3 size={18} />
          <strong>{orders.filter((o) => o.status === "pending").length}</strong>
          <span>Pendientes</span>
        </div>
        <div>
          <Check size={18} />
          <strong>
            {orders.filter((o) => o.status === "confirmed").length}
          </strong>
          <span>Confirmadas</span>
        </div>
        <div>
          <ShoppingBag size={18} />
          <strong>
            {money(
              orders
                .filter((o) => o.status === "confirmed")
                .reduce((n, o) => n + o.totalCents, 0),
            )}
          </strong>
          <span>Ventas confirmadas</span>
        </div>
      </div>
      <div className="panel">
        <div className="category-tabs">
          {[
            ["all", "Todas"],
            ["pending", "Pendientes"],
            ["confirmed", "Confirmadas"],
            ["cancelled", "Canceladas"],
          ].map(([key, label]) => (
            <button
              key={key}
              className={filter === key ? "active" : ""}
              onClick={() => setFilter(key)}
            >
              {label}
              <span>
                {orders.filter((o) => key === "all" || o.status === key).length}
              </span>
            </button>
          ))}
        </div>
        {!filtered.length ? (
          <Empty
            title="Todavía no hay solicitudes"
            description={
              isOwner
                ? "Las solicitudes de tus revendedores aparecerán acá."
                : "Armá un carrito en el catálogo para crear la primera."
            }
            action={
              <button className="btn primary" onClick={navigate}>
                Ir al catálogo
              </button>
            }
          />
        ) : (
          <div className="order-list">
            {filtered.map((o) => (
              <article className="order-card" key={o.id}>
                <button
                  className="order-summary"
                  onClick={() => setExpanded(expanded === o.id ? "" : o.id)}
                  aria-expanded={expanded === o.id}
                >
                  <span className="order-icon">
                    <ShoppingBag size={21} />
                  </span>
                  <span className="order-customer">
                    <strong>
                      #{String(o.number).padStart(4, "0")} · {o.customer}
                    </strong>
                    <small>
                      {datetime(o.createdAt)} ·{" "}
                      {o.items.reduce((n, i) => n + i.quantity, 0)} unidad(es)
                    </small>
                  </span>
                  <span
                    className={`badge ${o.status === "pending" ? "amber" : o.status === "confirmed" ? "green" : "gray"}`}
                  >
                    <i />
                    {o.status === "pending"
                      ? "Pendiente"
                      : o.status === "confirmed"
                        ? "Confirmada"
                        : "Cancelada"}
                  </span>
                  <strong>{money(o.totalCents)}</strong>
                  {expanded === o.id ? (
                    <ChevronUp size={18} />
                  ) : (
                    <ChevronDown size={18} />
                  )}
                </button>
                {expanded === o.id && (
                  <div className="order-expanded">
                    <div className="order-contact">
                      <span>
                        <b>Contacto</b>
                        {o.contact}
                      </span>
                      {o.notes && (
                        <span>
                          <b>Notas</b>
                          {o.notes}
                        </span>
                      )}
                    </div>
                    {o.items.map((i) => (
                      <div className="order-line" key={i.id}>
                        <span>
                          <strong>{i.name}</strong>
                          <small>
                            {i.sku} · {i.quantity} × {money(i.priceCents)}
                          </small>
                        </span>
                        <strong>{money(i.quantity * i.priceCents)}</strong>
                      </div>
                    ))}
                    {o.status === "pending" && (
                      <div className="order-actions">
                        <p>
                          {isOwner
                            ? "Al confirmar se descuenta el stock. Esta acción no se puede deshacer en esta versión."
                            : "Tu pedido está pendiente de confirmación por un dueño."}
                        </p>
                        <button
                          className="btn secondary danger-text"
                          onClick={() => onStatus(o, "cancelled")}
                        >
                          <X size={16} />
                          Cancelar solicitud
                        </button>
                        {isOwner && (
                          <button
                            className="btn primary"
                            onClick={() => onStatus(o, "confirmed")}
                          >
                            <Check size={17} />
                            Confirmar venta
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
