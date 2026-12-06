import { useState } from "react";
import type { Product } from "../../shared/contracts";
import { money, datetime } from "../../shared/format";
import {
  MOVEMENT_LABELS,
  UNIT_LABELS,
  type Movement,
} from "../../shared/units";
import { request } from "../api";
export default function UnitDetail({ product }: { product: Product }) {
  const [history, setHistory] = useState<Movement[] | null>(null),
    [error, setError] = useState("");
  return (
    <div className="unit-detail">
      {product.equipment?.observations && (
        <p>Observaciones internas · {product.equipment.observations}</p>
      )}
      {product.tracking === "serial" ? (
        <>
          <h3>Unidades físicas</h3>
          {!product.units?.length && <p>Todavía no hay unidades cargadas.</p>}
          {product.units?.map((u) => (
            <article key={u.id}>
              <strong>{u.assetTag}</strong> · {UNIT_LABELS[u.state]}
              <p>
                {[
                  u.serial && "Serie " + u.serial,
                  u.location,
                  u.condition,
                  u.costCents != null
                    ? "Costo " + money(u.costCents)
                    : "Costo pendiente",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              {u.technicalNotes && <p>{u.technicalNotes}</p>}
            </article>
          ))}
        </>
      ) : (
        <p>
          Costo unitario ·{" "}
          {product.costCents != null ? money(product.costCents) : "Sin cargar"}
        </p>
      )}
      <button
        type="button"
        className="text-btn"
        onClick={async () => {
          if (history) {
            setHistory(null);
            return;
          }
          try {
            setHistory(
              await request<Movement[]>(
                "products/" + product.id + "/movements",
              ),
            );
            setError("");
          } catch (e) {
            setError((e as Error).message);
          }
        }}
      >
        {history ? "Ocultar movimientos" : "Ver movimientos de stock"}
      </button>
      {history && (
        <>
          <h3>Movimientos recientes</h3>
          {!history.length && <p>Sin movimientos.</p>}
          {history.map((m) => (
            <article key={m.id}>
              <strong>{MOVEMENT_LABELS[m.reason] ?? m.reason}</strong> ·{" "}
              {m.assetTag ?? product.sku} · {m.delta > 0 ? "+" : ""}
              {m.delta}
              <small>
                {datetime(m.createdAt)}
                {m.orderId && " · Pedido " + m.orderId.slice(0, 8)}
              </small>
            </article>
          ))}
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
