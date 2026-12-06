"use client";
import { useState } from "react";
import {
  Search,
  SlidersHorizontal,
  Plus,
  Download,
  Pencil,
  Archive,
  MapPin,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { CATEGORIES, type Product } from "../../shared/contracts";
import { money } from "../../shared/format";
import { Badge, Hardware, Empty, PageHeading } from "../components/Primitives";
export default function Inventory({
  products,
  canEdit,
  onAdd,
  onEdit,
  onArchive,
  query,
  setQuery,
  onDetail,
}: {
  products: Product[];
  canEdit: boolean;
  onAdd: () => void;
  onEdit: (p: Product) => void;
  onArchive: (p: Product) => void;
  query: string;
  setQuery: (s: string) => void;
  onDetail: (p: Product) => void;
}) {
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("active");
  const [sort, setSort] = useState("name");
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState(false);
  const [min, setMin] = useState("");
  const [max, setMax] = useState("");
  const [location, setLocation] = useState("");
  const filtered = products
    .filter(
      (p) =>
        (!category || p.category === category) &&
        (status === "all" ||
          (status === "active" && p.status !== "archived") ||
          (status === "low" &&
            p.status === "available" &&
            p.stockAlertEnabled &&
            p.quantity <= p.minStock) ||
          (status === "out" && p.quantity === 0 && p.status === "available") ||
          p.status === status) &&
        `${p.name} ${p.sku} ${p.brand} ${p.specs}`
          .toLowerCase()
          .includes(query.toLowerCase()) &&
        (!min || p.priceCents >= Number(min) * 100) &&
        (!max || p.priceCents <= Number(max) * 100) &&
        (!location || p.location === location),
    )
    .sort((a, b) =>
      sort === "price-up"
        ? a.priceCents - b.priceCents
        : sort === "price-down"
          ? b.priceCents - a.priceCents
          : sort === "stock"
            ? a.quantity - b.quantity
            : a.name.localeCompare(b.name),
    );
  const perPage = 8;
  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const current = Math.min(page, totalPages);
  const exportCSV = () => {
    const rows = [
      [
        "SKU",
        "Producto",
        "Categoría",
        "Características",
        "Condición",
        "Ubicación",
        "Precio ARS",
        "Stock",
        "Mínimo",
        "Estado",
      ],
      ...filtered.map((p) => [
        p.sku,
        p.name,
        p.category,
        p.specs,
        p.condition,
        p.location,
        p.priceCents / 100,
        p.quantity,
        p.minStock,
        p.status,
      ]),
    ];
    const csv =
      "\uFEFF" +
      rows
        .map((row) =>
          row
            .map(
              (v) =>
                '"' +
                String(v)
                  .replace(/"/g, '""')
                  .replace(/^[=+@\-]/, "'$&") +
                '"',
            )
            .join(";"),
        )
        .join("\r\n");
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "nexo-inventario.csv";
    a.click();
    URL.revokeObjectURL(url);
  };
  const updateQuery = (s: string) => {
    setQuery(s);
    setPage(1);
  };
  return (
    <>
      <PageHeading
        eyebrow="TU OPERACIÓN, EN ORDEN"
        title="Inventario"
        description="Todos tus equipos. Un solo lugar para gestionarlos."
        action={
          <>
            <button className="btn secondary" onClick={exportCSV}>
              <Download size={16} />
              Exportar
            </button>
            {canEdit && (
              <button className="btn primary" onClick={onAdd}>
                <Plus size={18} />
                Agregar producto
              </button>
            )}
          </>
        }
      />
      <div className="panel inventory-panel">
        <div className="inventory-toolbar">
          <div className="search-input">
            <Search size={17} />
            <input
              aria-label="Buscar en inventario"
              placeholder="Buscar por nombre, SKU o característica…"
              value={query}
              onChange={(e) => updateQuery(e.target.value)}
            />
            {query && (
              <button
                aria-label="Limpiar búsqueda"
                onClick={() => updateQuery("")}
              >
                ×
              </button>
            )}
          </div>
          <select
            aria-label="Filtrar por estado"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="active">Todos los estados activos</option>
            <option value="available">Disponibles</option>
            <option value="low">Stock bajo</option>
            <option value="out">Sin stock</option>
            <option value="service">En revisión</option>
            <option value="archived">Archivados</option>
            <option value="all">Todos, incluidos archivados</option>
          </select>
          <button
            className={`btn secondary ${filters ? "selected" : ""}`}
            onClick={() => setFilters(!filters)}
            aria-expanded={filters}
          >
            <SlidersHorizontal size={16} />
            Filtros{(min || max || location) && <i className="filter-dot" />}
          </button>
        </div>
        {filters && (
          <div className="extra-filters">
            <label>
              Precio desde (ARS)
              <input
                type="number"
                min="0"
                value={min}
                onChange={(e) => {
                  setMin(e.target.value);
                  setPage(1);
                }}
                placeholder="0"
              />
            </label>
            <label>
              Precio hasta (ARS)
              <input
                type="number"
                min="0"
                value={max}
                onChange={(e) => {
                  setMax(e.target.value);
                  setPage(1);
                }}
                placeholder="Sin límite"
              />
            </label>
            <label>
              Ubicación
              <select
                value={location}
                onChange={(e) => {
                  setLocation(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">Todas</option>
                {[...new Set(products.map((p) => p.location))]
                  .filter(Boolean)
                  .map((l) => (
                    <option key={l}>{l}</option>
                  ))}
              </select>
            </label>
            <button
              className="text-btn"
              onClick={() => {
                setMin("");
                setMax("");
                setLocation("");
              }}
            >
              Limpiar filtros
            </button>
          </div>
        )}
        <div className="category-tabs">
          <button
            className={!category ? "active" : ""}
            onClick={() => {
              setCategory("");
              setPage(1);
            }}
          >
            Todos los productos{" "}
            <span>
              {products.filter((p) => p.status !== "archived").length}
            </span>
          </button>
          {CATEGORIES.map((c) => (
            <button
              key={c}
              className={category === c ? "active" : ""}
              onClick={() => {
                setCategory(c);
                setPage(1);
              }}
            >
              {c}
            </button>
          ))}
        </div>
        <div className="table-wrap">
          <table className="product-table">
            <thead>
              <tr>
                <th>PRODUCTO</th>
                <th>ESTADO</th>
                <th>UBICACIÓN</th>
                <th>
                  <button
                    onClick={() => setSort(sort === "stock" ? "name" : "stock")}
                  >
                    STOCK ↕
                  </button>
                </th>
                <th className="price">
                  <button
                    onClick={() =>
                      setSort(sort === "price-up" ? "price-down" : "price-up")
                    }
                  >
                    PRECIO DE VENTA ↕
                  </button>
                </th>
                <th>
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered
                .slice((current - 1) * perPage, current * perPage)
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
                      <span className="location">
                        <MapPin size={13} />
                        {p.location || "—"}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`stock-num ${p.stockAlertEnabled && p.quantity <= p.minStock ? "low" : ""}`}
                      >
                        {p.quantity}
                      </span>
                      <span className="stock-unit">un.</span>
                      {p.stockAlertEnabled &&
                        p.quantity <= p.minStock &&
                        p.status === "available" && (
                          <span className="low-dot" title="Stock bajo" />
                        )}
                    </td>
                    <td className="price">
                      <strong>{money(p.priceCents)}</strong>
                      <small>ARS</small>
                    </td>
                    <td>
                      <div className="row-actions">
                        {canEdit ? (
                          <>
                            <button
                              className="icon-btn"
                              aria-label={`Editar ${p.name}`}
                              onClick={() => onEdit(p)}
                            >
                              <Pencil size={16} />
                            </button>
                            {p.status !== "archived" && (
                              <button
                                className="icon-btn"
                                aria-label={`Archivar ${p.name}`}
                                onClick={() => onArchive(p)}
                              >
                                <Archive size={16} />
                              </button>
                            )}
                          </>
                        ) : (
                          <button
                            className="text-btn"
                            onClick={() => onDetail(p)}
                          >
                            Ver
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && (
          <Empty
            title="No encontramos productos"
            description="Probá con otra búsqueda o modificá los filtros."
          />
        )}
        <div className="table-footer">
          <span>
            Mostrando{" "}
            <strong>
              {filtered.length ? (current - 1) * perPage + 1 : 0}–
              {Math.min(current * perPage, filtered.length)}
            </strong>{" "}
            de <strong>{filtered.length}</strong> productos
          </span>
          <div className="pagination">
            <button
              aria-label="Página anterior"
              disabled={current === 1}
              onClick={() => setPage(current - 1)}
            >
              <ChevronLeft size={16} />
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1)
              .filter((n) => Math.abs(n - current) < 3)
              .map((n) => (
                <button
                  key={n}
                  className={n === current ? "active" : ""}
                  onClick={() => setPage(n)}
                >
                  {n}
                </button>
              ))}
            <button
              aria-label="Página siguiente"
              disabled={current === totalPages}
              onClick={() => setPage(current + 1)}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>
      <div className="inventory-tip">
        <span className="tip-dot" />
        El inventario se comparte con tu equipo. Las ventas confirmadas
        actualizan el stock automáticamente.
      </div>
    </>
  );
}
