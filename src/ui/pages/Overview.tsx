"use client";
import {
  Package,
  Layers3,
  Wallet,
  ArrowUpRight,
  Plus,
  ArrowRight,
  Monitor,
  Clock3,
} from "lucide-react";
import type { Product, Order } from "../../shared/contracts";
import BusinessIndicators from "../components/BusinessIndicators";
import type { Dashboard } from "../../shared/indicators";
import { stockSummary } from "../../modules/inventory/rules";
import { money, datetime } from "../../shared/format";
import {
  SectionTitle,
  Hardware,
  Badge,
  Empty,
  PageHeading,
} from "../components/Primitives";
export default function Overview({
  products,
  orders,
  indicators,
  canEdit,
  navigate,
  onAdd,
  onDetail,
}: {
  products: Product[];
  orders: Order[];
  indicators?: Dashboard;
  canEdit: boolean;
  navigate: (s: string) => void;
  onAdd: () => void;
  onDetail: (p: Product) => void;
}) {
  const stats = stockSummary(products);
  const pending = orders.filter((o) => o.status === "pending");
  return (
    <>
      <PageHeading
        eyebrow="TODO CONECTADO. TODO MÁS SIMPLE."
        title="Un buen día para vender."
        description="Así está tu inventario y la actividad de tu equipo."
        action={
          canEdit ? (
            <button className="btn primary" onClick={onAdd}>
              <Plus size={18} />
              Agregar producto
            </button>
          ) : (
            <button className="btn primary" onClick={() => navigate("catalog")}>
              Explorar catálogo <ArrowUpRight size={17} />
            </button>
          )
        }
      />
      <div className="stats-grid">
        {[
          {
            label: "Productos en inventario",
            value: indicators?.references ?? stats.references,
            unit: "referencias activas",
            icon: Package,
            color: "green",
          },
          {
            label: "Unidades disponibles",
            value:
              indicators?.available ??
              products
                .filter((p) => p.status === "available")
                .reduce((n, p) => n + p.quantity, 0),
            unit: "listas para la venta",
            icon: Layers3,
            color: "blue",
          },
          {
            label: "Valor del inventario",
            value: money(indicators?.stockValueCents ?? stats.valueCents),
            unit: "a precio de venta · ARS",
            icon: Wallet,
            color: "purple",
          },
        ].map((s) => (
          <div className="stat-card" key={s.label}>
            <div className="stat-top">
              <span>{s.label}</span>
              <div className={`stat-icon ${s.color}`}>
                <s.icon size={19} />
              </div>
            </div>
            <div className="stat-value">{s.value}</div>
            <div className="stat-foot">
              {s.color === "green" ? (
                <i className="green-dot" />
              ) : s.color === "amber" ? (
                <span className="amber-dot" />
              ) : null}
              {s.unit}
            </div>
          </div>
        ))}
      </div>
      {indicators && <BusinessIndicators data={indicators} />}
      <div className="overview-main">
        <section className="panel">
          <SectionTitle
            title="Tu inventario, de un vistazo"
            subtitle="Equipos y componentes de tu negocio"
            action={() => navigate("inventory")}
          />
          <div className="table-wrap">
            <table className="product-table compact">
              <thead>
                <tr>
                  <th>PRODUCTO</th>
                  <th>ESTADO</th>
                  <th>STOCK</th>
                  <th className="price">PRECIO</th>
                </tr>
              </thead>
              <tbody>
                {products
                  .filter((p) => p.status !== "archived")
                  .slice(0, 5)
                  .map((p) => (
                    <tr key={p.id}>
                      <td>
                        <button
                          className="product-cell"
                          onClick={() => onDetail(p)}
                        >
                          <Hardware category={p.category} />
                          <span>
                            <strong>{p.name}</strong>
                            <small>
                              {p.sku} <b>·</b> {p.category}
                            </small>
                          </span>
                        </button>
                      </td>
                      <td>
                        <Badge product={p} />
                      </td>
                      <td>
                        <strong
                          className={
                            p.stockAlertEnabled && p.quantity <= p.minStock
                              ? "warning-text"
                              : ""
                          }
                        >
                          {p.quantity}
                        </strong>
                        <span className="stock-unit">un.</span>
                      </td>
                      <td className="price">
                        <strong>{money(p.priceCents)}</strong>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          {!products.length && (
            <Empty
              title="Tu inventario empieza acá"
              description="Cargá tu primer equipo o probá los datos de ejemplo desde Inventario."
              action={
                canEdit && (
                  <button className="btn primary" onClick={onAdd}>
                    <Plus size={16} />
                    Agregar producto
                  </button>
                )
              }
            />
          )}
          <button className="panel-link" onClick={() => navigate("inventory")}>
            Ir al inventario completo <ArrowRight size={16} />
          </button>
        </section>
        <div className="overview-side">
          <section className="catalog-callout">
            <div className="callout-icon">
              <Monitor size={22} />
            </div>
            <div>
              <span className="eyebrow">LISTO PARA COMPARTIR</span>
              <h2>
                Tu próxima venta
                <br />
                empieza en el catálogo.
              </h2>
              <p>
                Productos disponibles, precios claros y un carrito para cada
                pedido.
              </p>
            </div>
            <button onClick={() => navigate("catalog")}>
              Explorar catálogo <ArrowUpRight size={17} />
            </button>
          </section>
        </div>
      </div>
      <div className="overview-bottom">
        <section className="panel">
          <SectionTitle
            title="Solicitudes recientes"
            subtitle="Del carrito a tu próxima venta"
            action={() => navigate("orders")}
          />
          {orders.length ? (
            <div className="mini-orders">
              {orders.slice(0, 3).map((o) => (
                <button onClick={() => navigate("orders")} key={o.id}>
                  <span className="order-icon">
                    <Package size={19} />
                  </span>
                  <span>
                    <strong>
                      #{String(o.number).padStart(4, "0")} · {o.customer}
                    </strong>
                    <small>
                      {o.items.length} producto(s) · {datetime(o.createdAt)}
                    </small>
                  </span>
                  <strong>{money(o.totalCents)}</strong>
                  <span
                    className={`badge ${o.status === "confirmed" ? "green" : o.status === "pending" ? "amber" : "gray"}`}
                  >
                    {o.status === "pending"
                      ? "Pendiente"
                      : o.status === "confirmed"
                        ? "Confirmada"
                        : "Cancelada"}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className="small-empty">
              <Clock3 size={24} />
              <p>Las nuevas solicitudes aparecerán acá.</p>
              <button className="text-btn" onClick={() => navigate("catalog")}>
                Crear la primera <ArrowRight size={14} />
              </button>
            </div>
          )}
        </section>
        <section className="workspace-note">
          <span className="eyebrow">UN EQUIPO, UN INVENTARIO</span>
          <h3>
            Menos planillas.
            <br />
            Más oportunidades.
          </h3>
          <p>
            {pending.length
              ? `Tenés ${pending.length} solicitud(es) pendiente(s) de revisión.`
              : "Dueños y revendedores trabajan con la misma información actualizada."}
          </p>
          <button
            className="text-btn"
            onClick={() => navigate(canEdit ? "team" : "catalog")}
          >
            {canEdit ? "Administrar equipo" : "Ver productos"}{" "}
            <ArrowUpRight size={16} />
          </button>
        </section>
      </div>
    </>
  );
}
