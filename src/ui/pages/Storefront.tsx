"use client";
import { useEffect, useState } from "react";
import {
  Search,
  ShoppingBag,
  Plus,
  ShieldCheck,
  PackageCheck,
  Users,
  Monitor,
} from "lucide-react";
import { Hardware, Modal, Empty } from "../components/Primitives";
import type { Tracking } from "../../shared/commerce-view";
import Link from "next/link";
import ThemeToggle from "../components/ThemeToggle";
import { request } from "../api";
import { money } from "../../shared/format";
import { CATEGORIES, type CartLine } from "../../shared/contracts";
import type { StoreProduct, StoreData } from "../storefront/types";
import Checkout from "../storefront/Checkout";
import ApplicationForm from "../storefront/ApplicationForm";
import OrderTracking from "../storefront/OrderTracking";
export default function Storefront() {
  const [data, setData] = useState<StoreData | null>(null),
    [error, setError] = useState(""),
    [query, setQuery] = useState(""),
    [category, setCategory] = useState(""),
    [cart, setCart] = useState<CartLine[]>([]),
    [modal, setModal] = useState(""),
    [detail, setDetail] = useState<StoreProduct | null>(null),
    [busy, setBusy] = useState(false),
    [receipt, setReceipt] = useState<{
      code: string;
      totalCents: number;
    } | null>(null),
    [applicationSent, setApplicationSent] = useState(false),
    [tracked, setTracked] = useState<Tracking | null>(null),
    [lookup, setLookup] = useState({ code: "", email: "" }),
    [referral, setReferral] = useState(""),
    [checkoutKey, setCheckoutKey] = useState("");
  useEffect(() => {
    void request<StoreData>("storefront")
      .then((value) => {
        setData(value);
        setReferral(new URLSearchParams(location.search).get("ref") ?? "");
        if (new URLSearchParams(location.search).has("pago"))
          setModal("tracking");
        try {
          const saved = JSON.parse(
            localStorage.getItem("nexo-retail-cart") ?? "[]",
          );
          if (Array.isArray(saved))
            setCart(
              saved.filter(
                (i) =>
                  typeof i.productId === "string" &&
                  Number.isSafeInteger(i.quantity) &&
                  i.quantity > 0,
              ),
            );
        } catch {}
      })
      .catch((e) => setError(e.message));
  }, []);
  const change = (p: StoreProduct, n: number) => {
    const next = cart.filter((i) => i.productId !== p.id);
    if (n > 0)
      next.push({ productId: p.id, quantity: Math.min(n, p.quantity) });
    setCart(next);
    try {
      localStorage.setItem("nexo-retail-cart", JSON.stringify(next));
    } catch {}
    setCheckoutKey("");
  };
  const total = cart.reduce(
    (sum, i) =>
      sum +
      (data?.products.find((p) => p.id === i.productId)?.priceCents ?? 0) *
        i.quantity,
    0,
  );
  const open = (name: string) => {
    setError("");
    setModal(name);
    if (name === "cart" && !checkoutKey) setCheckoutKey(crypto.randomUUID());
  };
  const submit = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const found =
    data?.products.filter(
      (p) =>
        (!category || p.category === category) &&
        `${p.name} ${p.brand} ${p.specs}`
          .toLowerCase()
          .includes(query.toLowerCase()),
    ) ?? [];
  return (
    <div className="shop">
      <div className="shop-announcement">
        Tecnología con una nueva oportunidad. Atención de personas, para
        personas.
      </div>
      <header className="shop-header">
        <Link className="shop-brand" href="/">
          <b>N</b>nexo<span>.</span>
        </Link>
        <nav aria-label="Navegación de tienda">
          <a href="#catalogo">Catálogo</a>
          <a href="#como-comprar">Cómo comprar</a>
          <button onClick={() => open("tracking")}>
            Mi compra y devoluciones
          </button>
        </nav>
        <div className="shop-header-actions">
          <ThemeToggle />
          <a href="/login">Ingresar</a>
          <button
            className="shop-cart"
            onClick={() => open("cart")}
            aria-label={`Carrito, ${cart.reduce((n, i) => n + i.quantity, 0)} productos`}
          >
            <ShoppingBag size={20} />
            <span>{cart.reduce((n, i) => n + i.quantity, 0)}</span>
          </button>
        </div>
      </header>
      <main>
        <section className="shop-hero">
          <div>
            <span className="eyebrow">EQUIPOS PARA TU PRÓXIMO PASO</span>
            <h1>
              Más posibilidades.
              <br />
              <em>Una nueva conexión.</em>
            </h1>
            <p>
              Encontrá la computadora para trabajar, estudiar o empezar algo
              nuevo. Elegí tu equipo y coordinamos juntos el siguiente paso.
            </p>
            <div className="shop-hero-actions">
              <a className="btn primary" href="#catalogo">
                Explorar equipos
              </a>
              <button className="btn secondary" onClick={() => open("apply")}>
                Quiero ser revendedor
              </button>
            </div>
            <div className="shop-assurance">
              <ShieldCheck size={18} /> Disponibilidad confirmada antes del pago
            </div>
          </div>
          <div className="shop-hero-art" aria-hidden="true">
            <div className="shop-art-label">
              <span>NEXO SELECCIÓN</span>
              <Monitor size={20} />
            </div>
            <Hardware category="Notebooks" large />
            <div className="shop-art-foot">
              <strong>
                Buenas herramientas.
                <br />
                Nuevas oportunidades.
              </strong>
              <span>
                PCs · Notebooks
                <br />
                Tecnología para avanzar
              </span>
            </div>
          </div>
        </section>
        <div className="shop-benefits">
          <span>
            <PackageCheck /> Entrega coordinada
          </span>
          <span>
            <ShieldCheck /> Compra con seguimiento
          </span>
          <span>
            <Users /> Atención de nuestro equipo
          </span>
        </div>
        <section id="catalogo" className="shop-catalog">
          <div className="shop-section-head">
            <div>
              <span className="eyebrow">ENCONTRÁ EL TUYO</span>
              <h2>Equipos disponibles</h2>
              <p>Precios de lista en pesos argentinos.</p>
            </div>
            <div className="search-input">
              <Search size={20} />
              <input
                aria-label="Buscar equipos"
                placeholder="Marca, modelo o característica"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          </div>
          <div className="shop-filters">
            <button
              className={!category ? "selected" : ""}
              onClick={() => setCategory("")}
            >
              Todos
            </button>
            {CATEGORIES.map((c) => (
              <button
                key={c}
                className={category === c ? "selected" : ""}
                onClick={() => setCategory(c)}
              >
                {c}
              </button>
            ))}
          </div>
          {!data ? (
            <div className="shop-empty" role="status">
              {error || "Buscando tus próximos equipos…"}
            </div>
          ) : !found.length ? (
            <Empty
              title="Estamos preparando nuevas oportunidades"
              description="Volvé a consultar nuestro catálogo. Si buscás un equipo en particular, contactá a Nexo."
            />
          ) : (
            <div className="shop-grid">
              {found.map((p) => (
                <article key={p.id} className="shop-product">
                  <button
                    className="shop-product-image"
                    onClick={() => setDetail(p)}
                    aria-label={`Ver ${p.name}`}
                  >
                    <span>{p.condition}</span>
                    <Hardware category={p.category} large />
                  </button>
                  <div className="shop-product-body">
                    <small>{p.category}</small>
                    <button
                      className="shop-product-title"
                      onClick={() => setDetail(p)}
                    >
                      {p.name}
                    </button>
                    <p>
                      {p.specs ||
                        `${p.brand} · Consultanos por las características`}
                    </p>
                    <strong>{money(p.priceCents)}</strong>
                    <span className="shop-units">
                      {p.quantity}{" "}
                      {p.quantity === 1
                        ? "unidad disponible"
                        : "unidades disponibles"}
                    </span>
                    <button
                      className="btn secondary"
                      disabled={
                        (cart.find((i) => i.productId === p.id)?.quantity ??
                          0) >= p.quantity
                      }
                      onClick={() =>
                        change(
                          p,
                          (cart.find((i) => i.productId === p.id)?.quantity ??
                            0) + 1,
                        )
                      }
                    >
                      <Plus size={17} />
                      {cart.some((i) => i.productId === p.id)
                        ? "Agregar otra unidad"
                        : "Agregar al carrito"}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
        <section id="como-comprar" className="shop-how">
          <div>
            <span className="eyebrow">DE LA ELECCIÓN A TU ESCRITORIO</span>
            <h2>Comprá con tranquilidad.</h2>
          </div>
          <article>
            <ShoppingBag />
            <h3>Elegí tu equipo</h3>
            <p>Agregá productos al carrito y envianos tus datos de contacto.</p>
          </article>
          <article>
            <ShieldCheck />
            <h3>Confirmamos juntos</h3>
            <p>
              Verificamos la disponibilidad y coordinamos el pago y la entrega.
            </p>
          </article>
          <article>
            <PackageCheck />
            <h3>Seguí tu compra</h3>
            <p>
              Usá tu código privado para consultar el estado o solicitar una
              devolución.
            </p>
          </article>
        </section>
        <section className="shop-resell">
          <div>
            <span className="eyebrow">CRECEMOS CON VOS</span>
            <h2>
              Tu próxima venta
              <br />
              puede empezar en Nexo.
            </h2>
            <p>
              Sumate a nuestra red y ganá una comisión por las ventas que
              concretes. Sin comprar stock para empezar.
            </p>
            <button className="btn primary" onClick={() => open("apply")}>
              Quiero sumarme
            </button>
          </div>
          <div className="shop-commission">
            <strong>
              {data?.commissionPercent ?? 30}
              <span>%</span>
            </strong>
            <h3>de comisión vigente</h3>
            <p>
              Sobre ventas atribuidas a vos, cobradas, entregadas y verificadas.
              Sujeto a aprobación y condiciones del programa.
            </p>
            <a href="/login">Ya soy revendedor · Ingresar</a>
          </div>
        </section>
      </main>
      <footer className="shop-footer">
        <Link className="shop-brand" href="/">
          nexo<span>.</span>
        </Link>
        <p>Tecnología que conecta oportunidades.</p>
        <button onClick={() => open("tracking")}>
          Consultar compra o devolución
        </button>
        <a href="/gestion">Acceso al equipo</a>
      </footer>
      {detail && (
        <Modal
          title={detail.name}
          subtitle={`${detail.category} · ${detail.condition}`}
          onClose={() => setDetail(null)}
        >
          <div className="shop-detail">
            <Hardware category={detail.category} large />
            <p>
              {detail.specs ||
                "Consultá las especificaciones con nuestro equipo."}
            </p>
            <strong>{money(detail.priceCents)}</strong>
            <p>{detail.quantity} unidades disponibles</p>
            <button
              className="btn primary"
              disabled={
                (cart.find((i) => i.productId === detail.id)?.quantity ?? 0) >=
                detail.quantity
              }
              onClick={() => {
                change(
                  detail,
                  (cart.find((i) => i.productId === detail.id)?.quantity ?? 0) +
                    1,
                );
                setDetail(null);
                open("cart");
              }}
            >
              Agregar al carrito
            </button>
          </div>
        </Modal>
      )}
      {modal && (
        <Modal
          title={
            modal === "cart"
              ? "Tu carrito"
              : modal === "apply"
                ? "Sumate como revendedor"
                : "Mi compra y devoluciones"
          }
          subtitle={
            modal === "cart"
              ? "Precio de lista · confirmamos disponibilidad antes de cobrar"
              : modal === "apply"
                ? "Nos interesa conocerte. El equipo revisará tu postulación."
                : "Usá el código privado y el email de tu compra."
          }
          onClose={() => setModal("")}
          wide
        >
          {modal === "cart" && (
            <Checkout
              busy={busy}
              error={error}
              submit={submit}
              receipt={receipt}
              setReceipt={setReceipt}
              open={open}
              cart={cart}
              checkoutKey={checkoutKey}
              setLookup={setLookup}
              setCart={setCart}
              data={data}
              change={change}
              total={total}
              referral={referral}
            />
          )}
          {modal === "apply" && (
            <ApplicationForm
              busy={busy}
              error={error}
              submit={submit}
              applicationSent={applicationSent}
              setApplicationSent={setApplicationSent}
            />
          )}
          {modal === "tracking" && (
            <OrderTracking
              busy={busy}
              error={error}
              submit={submit}
              lookup={lookup}
              setLookup={setLookup}
              tracked={tracked}
              setTracked={setTracked}
            />
          )}
        </Modal>
      )}
    </div>
  );
}
