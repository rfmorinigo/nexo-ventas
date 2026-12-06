"use client";
import Link from "next/link";
import {
  LayoutDashboard,
  Package,
  Store,
  ShoppingBag,
  Users,
  History,
  ShieldCheck,
  ArrowUpRight,
  LogOut,
  Menu,
  RefreshCw,
  ShoppingCart,
  Search,
} from "lucide-react";
import ThemeToggle from "../components/ThemeToggle";
import Notifications from "../components/Notifications";
const nav = [
  { id: "overview", label: "Resumen", icon: LayoutDashboard },
  { id: "inventory", label: "Inventario", icon: Package },
  { id: "catalog", label: "Catálogo", icon: Store },
  { id: "orders", label: "Ventas y solicitudes", icon: ShoppingBag },
  { id: "earnings", label: "Mi negocio", icon: Store },
  { id: "returns", label: "Devoluciones", icon: History },
  { id: "applications", label: "Postulaciones", icon: Users },
  { id: "business", label: "Reglas del negocio", icon: ShieldCheck },
  { id: "team", label: "Equipo", icon: Users },
  { id: "activity", label: "Actividad", icon: History },
];
type PanelRole = {
  name: string;
  isAdmin: boolean;
  testRole: boolean;
  page: string;
};
export function Sidebar({
  mobile,
  close,
  isOwner,
  isAdmin,
  testRole,
  page,
  name,
  navigate,
  pending,
  logout,
}: PanelRole & {
  mobile: boolean;
  close: () => void;
  isOwner: boolean;
  navigate: (p: string) => void;
  pending: number;
  logout: () => void;
}) {
  return (
    <>
      {" "}
      <aside className={`sidebar ${mobile ? "open" : ""}`}>
        <a
          href="#"
          className="brand"
          onClick={(e) => {
            e.preventDefault();
            navigate("overview");
          }}
        >
          <span className="brand-mark">
            <svg viewBox="0 0 24 24" fill="none">
              <path d="M5 18V6h4l6 8V6h4v12h-4L9 10v8z" fill="currentColor" />
            </svg>
          </span>
          <span>
            nexo<span className="brand-period">.</span>
          </span>
        </a>
        <Link className="btn secondary" href="/">
          Ver tienda pública
        </Link>
        <span className="nav-caption">ESPACIO DE TRABAJO</span>
        <nav aria-label="Navegación principal">
          {nav
            .filter(
              (n) =>
                (isOwner ||
                  !["team", "activity", "applications", "business"].includes(
                    n.id,
                  )) &&
                (n.id !== "business" || isAdmin) &&
                (n.id !== "earnings" || !isOwner),
            )
            .map((n) => (
              <button
                key={n.id}
                className={page === n.id ? "active" : ""}
                onClick={() => navigate(n.id)}
              >
                <n.icon size={18} />
                <span>{n.label}</span>
                {n.id === "orders" && pending > 0 && (
                  <b className="nav-count">{pending}</b>
                )}
                {n.id === "catalog" && (
                  <ArrowUpRight className="nav-arrow" size={14} />
                )}
              </button>
            ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-promo">
            <span className="promo-symbol">↗</span>
            <strong>
              Todo tu stock.
              <br />
              Todo tu equipo.
            </strong>
            <p>Conectá oportunidades con un inventario compartido.</p>
            <button onClick={() => navigate("catalog")}>
              Ver catálogo <ArrowUpRight size={15} />
            </button>
          </div>
          <div className="sidebar-version">
            <span className="green-dot" />
            Nexo <span>Versión 0.2</span>
          </div>
          <div className="profile">
            <div className="avatar">
              {testRole ? "RP" : name.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <strong>{testRole ? "Revendedor de prueba" : name}</strong>
              <small>
                {isAdmin ? "Administrador" : isOwner ? "Dueño" : "Revendedor"}
              </small>
            </div>
            <button
              type="button"
              className="icon-btn"
              onClick={logout}
              aria-label="Cerrar sesión"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>
      {mobile && (
        <button
          className="sidebar-scrim"
          aria-label="Cerrar menú"
          onClick={() => close()}
        />
      )}
    </>
  );
}
export function Topbar({
  page,
  query,
  setQuery,
  testRole,
  isAdmin,
  name,
  canShop,
  reloading,
  cartCount,
  openMenu,
  openPassword,
  openCart,
  searchInventory,
  notifyView,
  refresh,
}: PanelRole & {
  query: string;
  setQuery: (s: string) => void;
  canShop: boolean;
  reloading: boolean;
  cartCount: number;
  openMenu: () => void;
  openPassword: () => void;
  openCart: () => void;
  searchInventory: () => void;
  notifyView: (target?: string) => void;
  refresh: () => void;
}) {
  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          className="icon-btn mobile-menu"
          aria-label="Abrir menú"
          onClick={openMenu}
        >
          <Menu size={21} />
        </button>
        <span className="breadcrumb">
          Mi negocio <span>/</span>{" "}
          <strong>{nav.find((n) => n.id === page)?.label}</strong>
        </span>
      </div>
      <div className="topbar-right">
        <ThemeToggle />
        {!testRole && <Notifications onView={notifyView} />}
        <div className="top-search">
          <Search size={16} />
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              searchInventory();
            }}
            aria-label="Búsqueda global"
            placeholder="Buscar productos…"
          />
          <kbd>⌕</kbd>
        </div>
        <button
          className="icon-btn refresh"
          title="Actualizar datos"
          aria-label="Actualizar datos"
          disabled={reloading}
          onClick={refresh}
        >
          <RefreshCw size={17} className={reloading ? "spin" : ""} />
        </button>
        <span className="topbar-divider" />
        {canShop && (
          <button
            className="cart-top icon-btn"
            onClick={openCart}
            aria-label={`Abrir carrito, ${cartCount} unidades`}
          >
            <ShoppingCart size={19} />
            {cartCount > 0 && <span>{cartCount}</span>}
          </button>
        )}
        <button
          className="top-avatar"
          title="Cambiar contraseña"
          aria-label="Cambiar contraseña"
          onClick={openPassword}
        >
          {testRole ? "RP" : isAdmin ? "AD" : name.slice(0, 2).toUpperCase()}
        </button>
      </div>
    </header>
  );
}
