import { Modal } from "../components/Primitives";
import { request } from "../api";
import { money } from "../../shared/format";
import type { CommerceDialog, CommerceData } from "../../shared/commerce-view";
import type { Actor, Product } from "../../shared/contracts";
export default function ActionDialog({
  modal,
  actor,
  products,
  data,
  setModal,
  run,
  setReceipt,
  error,
  busy,
}: {
  modal: CommerceDialog;
  actor: Actor;
  products: Product[];
  data: CommerceData;
  setModal: (v: null) => void;
  run: (fn: () => Promise<unknown>) => Promise<void>;
  setReceipt: (s: string) => void;
  error: string;
  busy: boolean;
}) {
  return (
    <Modal
      title={
        modal.kind === "application"
          ? "Resolver postulación"
          : modal.kind === "return"
            ? "Gestionar devolución"
            : modal.kind === "wholesale"
              ? "Solicitud comercial"
              : "Actualizar compra"
      }
      subtitle={
        modal.kind === "order" && modal.action === "verify"
          ? "Confirmá que es una venta real a un cliente independiente. No se habilitan comisiones por compras personales."
          : undefined
      }
      onClose={() => setModal(null)}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          if (modal.kind === "wholesale") {
            void run(async () => {
              const result = await request<{ code: string }>(
                "public/checkout",
                "POST",
                {
                  ...Object.fromEntries(f),
                  customer: actor.name,
                  notes: "Solicitud comercial",
                  items: [{ productId: f.get("product"), quantity: 1 }],
                  mode: "wholesale",
                  idempotencyKey: crypto.randomUUID(),
                  deliveryMethod: "coordinate",
                  paymentMethod: "coordinate",
                },
              );
              setReceipt(result.code);
            });
          } else if (modal.kind === "application")
            void run(() =>
              request(`commerce/applications/${modal.item.id}`, "PATCH", {
                status: modal.action,
                password: f.get("password"),
              }),
            );
          else if (modal.kind === "return")
            void run(() =>
              request(`commerce/returns/${modal.item.id}`, "PATCH", {
                status: modal.action,
                note: f.get("note"),
                reference: f.get("reference"),
              }),
            );
          else
            void run(() =>
              request(`commerce/orders/${modal.item.orderId}`, "PATCH", {
                action: modal.action,
                version: modal.item.version,
                reference: f.get("reference"),
              }),
            );
        }}
      >
        <div className="form-grid single">
          {modal.kind === "application" && modal.action === "approved" && (
            <label>
              Contraseña temporal
              <input
                name="password"
                type="password"
                required
                minLength={12}
                maxLength={128}
                autoComplete="new-password"
              />
            </label>
          )}
          {modal.kind === "return" && (
            <label>
              Nota para el comprador
              <textarea name="note" maxLength={600} />
            </label>
          )}
          {(modal.action === "payout" || modal.action === "refunded") && (
            <label>
              Referencia de la transferencia o reintegro realizado
              <input name="reference" maxLength={150} required />
            </label>
          )}
          {modal.kind === "wholesale" && (
            <>
              <label>
                Equipo
                <select name="product">
                  {products
                    .filter(
                      (p) =>
                        p.status === "available" && p.quantity > 0 && !p.isDemo,
                    )
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ·{" "}
                        {money(
                          p.priceCents -
                            Math.round(
                              (p.priceCents * data.rules.wholesaleDiscountBps) /
                                10000,
                            ),
                        )}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Email para seguimiento
                <input name="email" type="email" required maxLength={150} />
              </label>
              <label>
                Teléfono de contacto
                <input name="contact" required maxLength={120} />
              </label>
            </>
          )}
          {modal.kind === "order" && (
            <p>
              {modal.action === "confirm"
                ? "Se asignará el stock a esta compra. El cobro se registra por separado."
                : modal.action === "paid"
                  ? "Confirmá que recibiste realmente el pago antes de continuar."
                  : modal.action === "deliver"
                    ? "Registrá la entrega efectiva al comprador. Desde este momento corre la espera de liquidación."
                    : modal.action === "cancel"
                      ? "La compra quedará cancelada. Si tenía stock asignado, se liberará una sola vez."
                      : modal.action === "payout"
                        ? "Esto registra una transferencia ya realizada. No mueve dinero automáticamente."
                        : "La venta quedará verificada para evaluar la comisión y trayectoria."}
            </p>
          )}
          {error && <p role="alert">{error}</p>}
          <button className="btn primary" disabled={busy}>
            {busy ? "Guardando…" : "Confirmar"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
