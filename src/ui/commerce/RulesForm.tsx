import type { CommerceData } from "../../shared/commerce-view";
import { request } from "../api";
export default function RulesForm({
  data,
  busy,
  run,
}: {
  data: CommerceData;
  busy: boolean;
  run: (fn: () => Promise<unknown>) => Promise<void>;
}) {
  return (
    <form
      className="panel"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        void run(() =>
          request("commerce/rules", "PATCH", {
            commissionBps: Math.round(Number(f.get("commission")) * 100),
            wholesaleDiscountBps: Math.round(Number(f.get("discount")) * 100),
            qualifyingSales: Number(f.get("sales")),
            holdDays: Number(f.get("days")),
            bronzeSales: Number(f.get("bronzeSales")),
            silverSales: Number(f.get("silverSales")),
            goldSales: Number(f.get("goldSales")),
            wholesaleEnabled: f.get("enabled") === "on",
            version: data.rules.version,
          }),
        );
      }}
    >
      <div className="form-grid">
        <label>
          Comisión por venta (%)
          <input
            name="commission"
            type="number"
            min="0"
            max="90"
            step="0.01"
            required
            defaultValue={data.rules.commissionBps / 100}
          />
        </label>
        <label>
          Descuento comercial (%)
          <input
            name="discount"
            type="number"
            min="0"
            max="90"
            step="0.01"
            required
            defaultValue={data.rules.wholesaleDiscountBps / 100}
          />
        </label>
        <label>
          Ventas válidas para precio comercial
          <input
            name="sales"
            type="number"
            min="1"
            max="1000"
            required
            defaultValue={data.rules.qualifyingSales}
          />
        </label>
        <label>
          Espera para liquidación (días)
          <input
            name="days"
            type="number"
            min="0"
            max="180"
            required
            defaultValue={data.rules.holdDays}
          />
        </label>
        <label>
          Ventas para Bronce
          <input
            name="bronzeSales"
            type="number"
            min="1"
            max="1000000"
            required
            defaultValue={data.rules.bronzeSales}
          />
        </label>
        <label>
          Ventas para Plata
          <input
            name="silverSales"
            type="number"
            min="1"
            max="1000000"
            required
            defaultValue={data.rules.silverSales}
          />
        </label>
        <label>
          Ventas para Oro
          <input
            name="goldSales"
            type="number"
            min="1"
            max="1000000"
            required
            defaultValue={data.rules.goldSales}
          />
        </label>
        <label className="span-2">
          <span className="check-label">
            <input
              type="checkbox"
              name="enabled"
              defaultChecked={data.rules.wholesaleEnabled}
            />{" "}
            Habilitar programa de precio comercial
          </span>
        </label>
        <p className="span-2">
          Estas reglas se aplican a pedidos nuevos. La espera de liquidación es
          una regla operativa, no define derechos de devolución. Revisá el
          margen antes de cambiar porcentajes.
        </p>
        <button className="btn primary" disabled={busy}>
          Guardar reglas
        </button>
      </div>
    </form>
  );
}
