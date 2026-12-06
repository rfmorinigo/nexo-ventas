import { Empty } from "../components/Primitives";
import { money, datetime } from "../../shared/format";
import type { CommerceData, Sale } from "../../shared/commerce-view";
import { labels } from "./labels";
export default function SalesList({
  busy,
  manager,
  data,
  load,
  setError,
  action,
}: {
  busy: boolean;
  manager: boolean;
  data: CommerceData;
  load: () => Promise<void>;
  setError: (s: string) => void;
  action: (o: Sale, a: string) => void;
}) {
  return (
    <section className="panel commerce-orders">
      <div className="section-heading">
        <h2>
          {manager
            ? "Compras y solicitudes del equipo"
            : "Tus ventas atribuidas"}
        </h2>
        <button
          className="btn secondary"
          onClick={() => void load().catch((e) => setError(e.message))}
        >
          Actualizar
        </button>
      </div>
      {!data.orders.length ? (
        <Empty
          title="Todavía no hay ventas registradas"
          description={
            manager
              ? "Las compras y solicitudes aparecerán acá."
              : "Compartí tu enlace o creá una solicitud desde el catálogo de tu panel."
          }
        />
      ) : (
        data.orders.map((o) => (
          <article className="commerce-order" key={o.orderId}>
            <header>
              <div>
                <small>
                  #{o.number} · {labels[o.channel] ?? o.channel}
                </small>
                <h3>{o.customer}</h3>
                <p>
                  {datetime(o.createdAt)} · {o.contact}
                </p>
              </div>
              <strong>{money(o.totalCents)}</strong>
            </header>
            <div className="commerce-badges">
              <span>
                {labels[o.fulfillment === "cancelled" ? "cancelled" : o.status]}
              </span>
              <span>{labels[o.paymentStatus]}</span>
              <span>
                {o.fulfillment === "pending"
                  ? "Entrega pendiente"
                  : labels[o.fulfillment]}
              </span>
              {o.resellerName && <span>Revendedor: {o.resellerName}</span>}
            </div>
            {manager && !!o.assignedUnits?.length && (
              <p>
                Unidades del pedido ·{" "}
                {o.assignedUnits
                  .map((u) =>
                    u.serial ? u.tag + " (serie " + u.serial + ")" : u.tag,
                  )
                  .join(", ")}
              </p>
            )}
            {o.purchaseCode && (
              <p>
                Código privado para el cliente: <code>{o.purchaseCode}</code> ·{" "}
                {o.email}
              </p>
            )}
            <p>
              Comisión: {money(o.commissionCents)} ·{" "}
              {labels[o.commissionState] ?? o.commissionState}
              {o.channel === "wholesale"
                ? " · Sin comisión por compra comercial"
                : ""}
            </p>
            {o.deliveryAddress && <p>Coordinación: {o.deliveryAddress}</p>}
            {manager && o.fulfillment !== "cancelled" && (
              <div className="commerce-actions">
                {o.status === "pending" && (
                  <button
                    className="btn primary"
                    disabled={busy}
                    onClick={() => action(o, "confirm")}
                  >
                    Confirmar disponibilidad
                  </button>
                )}
                {o.status === "confirmed" &&
                  o.paymentStatus === "unpaid" &&
                  o.paymentMethod !== "mercadopago" && (
                    <button
                      className="btn secondary"
                      disabled={busy}
                      onClick={() => action(o, "paid")}
                    >
                      Registrar pago recibido
                    </button>
                  )}
                {o.status === "confirmed" &&
                  o.paymentStatus === "paid" &&
                  o.fulfillment === "pending" && (
                    <button
                      className="btn secondary"
                      disabled={busy}
                      onClick={() => action(o, "deliver")}
                    >
                      Registrar entrega
                    </button>
                  )}
                {o.fulfillment === "delivered" &&
                  !o.verified &&
                  o.channel !== "wholesale" && (
                    <button
                      className="btn secondary"
                      disabled={busy}
                      onClick={() => action(o, "verify")}
                    >
                      Verificar venta real
                    </button>
                  )}
                {o.commissionState === "available" && o.commissionCents > 0 && (
                  <button
                    className="btn primary"
                    disabled={busy}
                    onClick={() => action(o, "payout")}
                  >
                    Registrar comisión pagada
                  </button>
                )}
                {o.paymentStatus === "unpaid" &&
                  o.fulfillment === "pending" &&
                  !o.paymentLink && (
                    <button
                      className="btn secondary"
                      disabled={busy}
                      onClick={() => action(o, "cancel")}
                    >
                      Cancelar compra
                    </button>
                  )}
              </div>
            )}
            {o.paymentMethod === "mercadopago" &&
              o.status === "confirmed" &&
              o.paymentStatus === "unpaid" && (
                <p>
                  El cliente puede abrir Mercado Pago desde el seguimiento de su
                  compra, con su código privado y email.
                </p>
              )}
          </article>
        ))
      )}
    </section>
  );
}
