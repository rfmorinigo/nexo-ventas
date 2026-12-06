"use client";
import { useState } from "react";
import { Search, Plus, ShoppingCart, ArrowUpRight } from "lucide-react";
import {
  CATEGORIES,
  type Product,
  type CartLine,
} from "../../shared/contracts";
import { money } from "../../shared/format";
import { available } from "../../modules/inventory/rules";
import { Hardware, PageHeading, Empty } from "../components/Primitives";
export default function Catalog({
  canShop,
  products,
  cart,
  onAdd,
  onCart,
  onDetail,
}: {
  canShop: boolean;
  products: Product[];
  cart: CartLine[];
  onAdd: (p: Product) => void;
  onCart: () => void;
  onDetail: (p: Product) => void;
}) {
  const [category, setCategory] = useState("");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("name");
  const [min, setMin] = useState("");
  const [max, setMax] = useState("");
  const found = products
    .filter(
      (p) =>
        available(p) &&
        (!category || p.category === category) &&
        `${p.name} ${p.sku} ${p.specs}`
          .toLowerCase()
          .includes(query.toLowerCase()) &&
        (!min || p.priceCents >= Number(min) * 100) &&
        (!max || p.priceCents <= Number(max) * 100),
    )
    .sort((a, b) =>
      sort === "price-up"
        ? a.priceCents - b.priceCents
        : sort === "price-down"
          ? b.priceCents - a.priceCents
          : a.name.localeCompare(b.name),
    );
  return (
    <>
      <PageHeading
        eyebrow="TECNOLOGÍA CON UNA NUEVA OPORTUNIDAD"
        title="Encontrá tu próximo equipo."
        description={
          canShop
            ? "Explorá los productos disponibles y armá tu solicitud."
            : "Vista del catálogo de equipos disponibles para tus revendedores."
        }
        action={
          canShop && (
            <button className="btn primary" onClick={onCart}>
              <ShoppingCart size={17} />
              Mi carrito{" "}
              <span className="button-count">
                {cart.reduce((n, c) => n + c.quantity, 0)}
              </span>
            </button>
          )
        }
      />
      <div className="catalog-banner">
        <div>
          <span className="eyebrow">EL EQUIPO QUE NECESITÁS, A UN PASO.</span>
          <h2>
            Buenas herramientas.
            <br />
            Nuevas posibilidades.
          </h2>
          <p>Notebooks, PCs y componentes para seguir creciendo.</p>
        </div>
        <div className="banner-hardware">
          <Hardware category="Notebooks" large />
          <div className="banner-note">
            <span className="green-dot" />
            Stock actualizado
          </div>
        </div>
      </div>
      <div className="catalog-tools">
        <div className="search-input">
          <Search size={18} />
          <input
            aria-label="Buscar en catálogo"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="¿Qué equipo estás buscando?"
          />
        </div>
        <input
          aria-label="Precio mínimo"
          className="price-filter"
          type="number"
          min="0"
          placeholder="Precio desde"
          value={min}
          onChange={(e) => setMin(e.target.value)}
        />
        <input
          aria-label="Precio máximo"
          className="price-filter"
          type="number"
          min="0"
          placeholder="Precio hasta"
          value={max}
          onChange={(e) => setMax(e.target.value)}
        />
        <select
          aria-label="Ordenar catálogo"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        >
          <option value="name">Nombre: A–Z</option>
          <option value="price-up">Menor precio</option>
          <option value="price-down">Mayor precio</option>
        </select>
      </div>
      <div className="catalog-categories">
        <button
          className={!category ? "active" : ""}
          onClick={() => setCategory("")}
        >
          Todos
        </button>
        {CATEGORIES.map((c) => (
          <button
            className={category === c ? "active" : ""}
            key={c}
            onClick={() => setCategory(c)}
          >
            {c}
          </button>
        ))}
        <span>{found.length} productos</span>
      </div>
      <div className="catalog-grid">
        {found.map((p) => {
          const inCart = cart.find((c) => c.productId === p.id)?.quantity ?? 0;
          return (
            <article className="catalog-card" key={p.id}>
              <button
                className="catalog-image"
                aria-label={`Ver ${p.name}`}
                onClick={() => onDetail(p)}
              >
                <Hardware category={p.category} large />
                <span className="condition-label">{p.condition}</span>
                <span className="image-arrow">
                  <ArrowUpRight size={18} />
                </span>
              </button>
              <div className="catalog-card-body">
                <span className="product-category">
                  {p.category} <b>·</b> {p.sku}
                </span>
                <button className="catalog-name" onClick={() => onDetail(p)}>
                  {p.name}
                </button>
                <p>{p.specs}</p>
                <span className="availability">
                  <i className="green-dot" />
                  {p.quantity} disponibles
                </span>
                <div className="catalog-price">
                  <div>
                    <strong>{money(p.priceCents)}</strong>
                    <small>ARS · Precio por unidad</small>
                  </div>
                  {canShop && (
                    <button
                      className="add-cart"
                      aria-label={`Agregar ${p.name} al carrito`}
                      disabled={inCart >= p.quantity}
                      onClick={() => onAdd(p)}
                    >
                      {inCart ? (
                        <span>
                          {inCart}
                          <Plus size={14} />
                        </span>
                      ) : (
                        <Plus size={21} />
                      )}
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
      {!found.length && (
        <Empty
          title="No hay coincidencias"
          description="Probá con otra categoría o un rango de precios diferente."
        />
      )}
      <p className="catalog-disclaimer">
        Las solicitudes se confirman luego de verificar el stock. No se realizan
        cobros en línea.
      </p>
    </>
  );
}
