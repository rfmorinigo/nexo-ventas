import { useState } from "react";
import type { Dashboard, Period } from "../../shared/indicators";
import { money } from "../../shared/format";
export default function BusinessIndicators({ data }: { data: Dashboard }) {
  const [period, setPeriod] = useState<Period>("month");
  const p = data.periods[period];
  const metrics = [
    ["Pedidos ingresados", p.requests],
    ["Ventas cobradas y entregadas", p.saleCount],
    ["Unidades vendidas", p.soldUnits],
    ["Facturación", money(p.revenueCents)],
    [
      "Margen bruto con costo registrado",
      money(p.knownRevenueCents - p.knownCostCents),
    ],
    ["Unidades vendidas sin costo registrado", p.unknownCostUnits],
  ];
  const stock = [
    ["En taller", data.workshop],
    ["Reservadas", data.allocated],
    ["Alertas de stock", data.lowStock],
    ["Costo del inventario registrado", money(data.purchaseCostCents)],
    ["Unidades sin costo", data.uncosted],
    ["Pedidos pendientes", data.pending],
    ["Devoluciones abiertas", data.returns],
    ["Postulaciones pendientes", data.applications],
    ["Revendedores activos", data.resellers],
  ];
  return (
    <section className="panel business-indicators">
      <header>
        <h2>Indicadores del negocio</h2>
        <label>
          Período{" "}
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as Period)}
          >
            <option value="week">Esta semana</option>
            <option value="month">Este mes</option>
            <option value="all">Histórico</option>
          </select>
        </label>
      </header>
      <dl>
        {metrics.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <details>
        <summary>Operación actual</summary>
        <dl>
          {stock.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </details>
    </section>
  );
}
