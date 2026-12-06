"use client";
import { useState } from "react";
import {
  Minus,
  Plus,
  Trash2,
  Send,
  LoaderCircle,
  ShoppingCart,
} from "lucide-react";
import type { CartLine, Product } from "../../shared/contracts";
import { money } from "../../shared/format";
import { Modal, Hardware, Empty } from "./Primitives";
export default function Cart({
  cart,
  products,
  onChange,
  onClose,
  onSubmit,
}: {
  cart: CartLine[];
  products: Product[];
  onChange: (id: string, n: number) => void;
  onClose: () => void;
  onSubmit: (data: {
    email: string;
    customer: string;
    contact: string;
    notes: string;
    idempotencyKey: string;
    items: CartLine[];
  }) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [key] = useState(() => crypto.randomUUID());
  const resolved = cart.map((l) => ({
    ...l,
    product: products.find((p) => p.id === l.productId),
  }));
  const total = resolved.reduce(
    (n, l) => n + (l.product?.priceCents ?? 0) * l.quantity,
    0,
  );
  return (
    <Modal
      title="Mi carrito"
      subtitle="Armá tu solicitud. Un dueño confirmará la disponibilidad."
      onClose={onClose}
      wide
    >
      {!cart.length ? (
        <Empty
          title="Tu carrito está esperando"
          description="Agregá productos desde el catálogo para empezar."
          action={
            <button className="btn primary" onClick={onClose}>
              <ShoppingCart size={17} />
              Explorar catálogo
            </button>
          }
        />
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            setBusy(true);
            setError("");
            try {
              await onSubmit({
                email: String(f.get("email")),
                customer: String(f.get("customer")),
                contact: String(f.get("contact")),
                notes: String(f.get("notes")),
                idempotencyKey: key,
                items: cart,
              });
            } catch (e) {
              setError((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <div className="cart-lines">
            {resolved.map((l) => (
              <div className="cart-line" key={l.productId}>
                <Hardware category={l.product?.category ?? "Notebooks"} />
                <div className="cart-line-name">
                  <strong>{l.product?.name ?? "Producto no disponible"}</strong>
                  <small>{money(l.product?.priceCents ?? 0)} / unidad</small>
                </div>
                <div className="stepper">
                  <button
                    type="button"
                    aria-label={`Quitar una unidad de ${l.product?.name}`}
                    onClick={() => onChange(l.productId, l.quantity - 1)}
                  >
                    <Minus size={13} />
                  </button>
                  <span>{l.quantity}</span>
                  <button
                    type="button"
                    disabled={l.quantity >= (l.product?.quantity ?? 0)}
                    aria-label={`Agregar una unidad de ${l.product?.name}`}
                    onClick={() => onChange(l.productId, l.quantity + 1)}
                  >
                    <Plus size={13} />
                  </button>
                </div>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`Quitar ${l.product?.name} del carrito`}
                  onClick={() => onChange(l.productId, 0)}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
          <div className="cart-total">
            <span>Total estimado</span>
            <strong>
              {money(total)} <small>ARS</small>
            </strong>
          </div>
          <div className="form-grid">
            <label>
              Nombre del solicitante
              <input
                required
                name="customer"
                maxLength={100}
                placeholder="Nombre y apellido"
              />
            </label>
            <label>
              Email o teléfono de contacto
              <input
                required
                name="contact"
                maxLength={120}
                placeholder="¿Cómo podemos contactarte?"
              />
            </label>
            <label className="span-2">
              Email del cliente para seguimiento
              <input type="email" required name="email" maxLength={150} />
            </label>
            <label className="span-2">
              Notas (opcional)
              <textarea
                name="notes"
                maxLength={500}
                rows={2}
                placeholder="Algún detalle para el equipo…"
              />
            </label>
          </div>
          <p className="form-note">
            Enviar la solicitud no reserva stock ni realiza un cobro. El precio
            queda registrado al enviarla.
          </p>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <footer className="modal-footer">
            <button type="button" className="btn secondary" onClick={onClose}>
              Seguir explorando
            </button>
            <button className="btn primary" disabled={busy}>
              {busy ? (
                <LoaderCircle size={17} className="spin" />
              ) : (
                <Send size={17} />
              )}
              Enviar solicitud
            </button>
          </footer>
        </form>
      )}
    </Modal>
  );
}
