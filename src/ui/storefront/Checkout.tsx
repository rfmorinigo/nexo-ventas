import type { Receipt, Lookup, StoreData, StoreProduct } from "./types";
import type { CartLine } from "../../shared/contracts";
import { Empty } from "../components/Primitives";
import { CheckCircle2, Plus, Minus } from "lucide-react";
import { money } from "../../shared/format";
import { request } from "../api";
export default function Checkout({
  busy,
  error,
  submit,
  receipt,
  setReceipt,
  open,
  cart,
  checkoutKey,
  setLookup,
  setCart,
  data,
  change,
  total,
  referral,
}: {
  busy: boolean;
  error: string;
  submit: (fn: () => Promise<void>) => Promise<void>;
  receipt: Receipt | null;
  setReceipt: (r: Receipt | null) => void;
  open: (s: string) => void;
  cart: CartLine[];
  checkoutKey: string;
  setLookup: (v: Lookup) => void;
  setCart: (v: CartLine[]) => void;
  data: StoreData | null;
  change: (p: StoreProduct, n: number) => void;
  total: number;
  referral: string;
}) {
  return receipt ? (
    <div className="shop-receipt">
      <CheckCircle2 size={40} />
      <h2>Tu compra quedó registrada</h2>
      <p>
        Guardá este código privado. Lo vas a necesitar para consultar el estado
        o pedir una devolución.
      </p>
      <code>{receipt.code}</code>
      <strong>{money(receipt.totalCents)}</strong>
      <p>
        El equipo confirmará disponibilidad y se pondrá en contacto con vos.
        Todavía no se realizó ningún cobro.
      </p>
      <button
        className="btn secondary"
        onClick={() => {
          setReceipt(null);
          open("tracking");
        }}
      >
        Consultar mi compra
      </button>
    </div>
  ) : !cart.length ? (
    <Empty
      title="Tu carrito está esperando"
      description="Explorá los equipos disponibles y elegí el tuyo."
    />
  ) : (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        void submit(async () => {
          const response = await request<{
            code: string;
            totalCents: number;
          }>("public/checkout", "POST", {
            ...Object.fromEntries(f),
            notes: "",
            items: cart,
            idempotencyKey: checkoutKey || crypto.randomUUID(),
          });
          setReceipt(response);
          setLookup({
            code: response.code,
            email: String(f.get("email")),
          });
          setCart([]);
          localStorage.removeItem("nexo-retail-cart");
        });
      }}
    >
      <div className="shop-cart-lines">
        {cart.map((i) => {
          const p = data?.products.find((p) => p.id === i.productId);
          return (
            <div key={i.productId}>
              <span>
                <strong>{p?.name ?? "Equipo no disponible"}</strong>
                <small>{money(p?.priceCents ?? 0)}</small>
              </span>
              <div className="stepper">
                <button
                  type="button"
                  aria-label="Quitar unidad"
                  onClick={() => p && change(p, i.quantity - 1)}
                >
                  <Minus size={15} />
                </button>
                <b>{i.quantity}</b>
                <button
                  type="button"
                  aria-label="Agregar unidad"
                  disabled={!p || i.quantity >= p.quantity}
                  onClick={() => p && change(p, i.quantity + 1)}
                >
                  <Plus size={15} />
                </button>
              </div>
            </div>
          );
        })}
        <strong>Total: {money(total)}</strong>
      </div>
      <div className="form-grid">
        <label>
          Nombre y apellido
          <input name="customer" required maxLength={100} autoComplete="name" />
        </label>
        <label>
          Email
          <input
            name="email"
            type="email"
            required
            maxLength={150}
            autoComplete="email"
          />
        </label>
        <label>
          Teléfono de contacto
          <input name="contact" required maxLength={120} autoComplete="tel" />
        </label>
        <label>
          Código de revendedor (opcional)
          <input name="referral" defaultValue={referral} maxLength={150} />
        </label>
        <label>
          Pago
          <select name="paymentMethod">
            <option value="coordinate">Coordinar con el vendedor</option>
            {data?.onlinePayment && (
              <option value="mercadopago">
                Mercado Pago, luego de confirmar disponibilidad
              </option>
            )}
          </select>
        </label>
        <label>
          Entrega
          <select name="deliveryMethod">
            <option value="coordinate">Coordinar envío con Nexo</option>
            <option value="pickup">Coordinar retiro</option>
            <option disabled>Mercado Envíos · aún no disponible</option>
          </select>
        </label>
        <label className="span-2">
          Localidad / dirección para coordinar (opcional)
          <input name="deliveryAddress" maxLength={300} />
        </label>
        <label className="shop-honeypot" aria-hidden="true">
          Sitio web
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <p className="shop-form-note">
        El costo y plazo del envío se coordinan por separado antes de pagar.
        Esta solicitud no reserva stock ni realiza un cobro.
      </p>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <footer className="modal-footer">
        <button className="btn primary" disabled={busy}>
          {busy ? "Registrando…" : "Confirmar solicitud de compra"}
        </button>
      </footer>
    </form>
  );
}
