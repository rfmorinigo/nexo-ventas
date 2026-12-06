import type { Lookup } from "./types";
import type { Tracking } from "../../shared/commerce-view";
import { money } from "../../shared/format";
const states: Record<string, string> = {
  pending: "Pendiente de confirmación",
  confirmed: "Disponibilidad confirmada",
  cancelled: "Cancelada",
  paid: "Pagado",
  unpaid: "Pendiente de pago",
  delivered: "Entregada",
  refunded: "Reintegrado",
  charged_back: "Pago en revisión",
  approved: "Aprobada",
  received: "Recibida",
  rejected: "Rechazada",
};

import { request } from "../api";
export default function OrderTracking({
  busy,
  error,
  submit,
  lookup,
  setLookup,
  tracked,
  setTracked,
}: {
  busy: boolean;
  error: string;
  submit: (fn: () => Promise<void>) => Promise<void>;
  lookup: Lookup;
  setLookup: (v: Lookup) => void;
  tracked: Tracking | null;
  setTracked: (v: Tracking | null) => void;
}) {
  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit(async () =>
            setTracked(await request("public/tracking", "POST", lookup)),
          );
        }}
      >
        <div className="form-grid">
          <label className="span-2">
            Código privado de compra
            <input
              value={lookup.code}
              onChange={(e) => {
                setLookup({ ...lookup, code: e.target.value });
                setTracked(null);
              }}
              required
              maxLength={100}
            />
          </label>
          <label className="span-2">
            Email de la compra
            <input
              type="email"
              value={lookup.email}
              onChange={(e) => {
                setLookup({ ...lookup, email: e.target.value });
                setTracked(null);
              }}
              required
              maxLength={150}
            />
          </label>
          <button className="btn secondary" disabled={busy}>
            Consultar compra
          </button>
        </div>
      </form>
      {tracked && (
        <div className="shop-tracking">
          <h3>Compra #{tracked.number}</h3>
          <p>{money(tracked.totalCents)}</p>
          <p>
            {
              states[
                tracked.fulfillment === "cancelled"
                  ? "cancelled"
                  : tracked.status
              ]
            }{" "}
            · {states[tracked.paymentStatus]} · {states[tracked.fulfillment]}
          </p>
          {tracked.items?.map((i) => (
            <p key={i.productId}>
              {i.name} · {i.quantity} unidad(es)
            </p>
          ))}
          {tracked.canPay && (
            <button
              className="btn primary"
              disabled={busy}
              onClick={() =>
                void submit(async () => {
                  const p = await request<{ url: string }>(
                    "public/payment",
                    "POST",
                    lookup,
                  );
                  window.location.assign(p.url);
                })
              }
            >
              Pagar con Mercado Pago
            </button>
          )}
          {tracked.returnRequest && (
            <p>
              Devolución: {states[tracked.returnRequest.status]}{" "}
              {tracked.returnRequest.owner_note &&
                `· ${tracked.returnRequest.owner_note}`}
            </p>
          )}
          {tracked.canReturn && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                void submit(async () => {
                  await request("public/returns", "POST", {
                    ...lookup,
                    reason: f.get("reason"),
                  });
                  setTracked(await request("public/tracking", "POST", lookup));
                });
              }}
            >
              <h3>Solicitar una devolución</h3>
              <p>
                Se gestiona la compra completa. El equipo revisará el caso y
                coordinará con vos; no se emite un reintegro automático.
              </p>
              <label>
                Motivo
                <textarea name="reason" required maxLength={1000} rows={3} />
              </label>
              <button className="btn secondary" disabled={busy}>
                Enviar solicitud de devolución
              </button>
            </form>
          )}
        </div>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
