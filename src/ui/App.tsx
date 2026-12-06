"use client";
import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  X,
  CheckCircle2,
  FlaskConical,
  ShieldCheck,
  ArrowLeft,
  Users,
} from "lucide-react";
import { useRouter } from "next/navigation";
import type { Product, Snapshot } from "../shared/contracts";
import { request, setTestView } from "./api";
import { Modal } from "./components/Primitives";
import ProductForm from "./components/ProductForm";
import ProductDetail from "./inventory/ProductDetail";
import Cart from "./components/Cart";
import Inventory from "./pages/Inventory";
import Overview from "./pages/Overview";
import Catalog from "./pages/Catalog";
import Team from "./pages/Team";
import Login from "./pages/Login";
import PasswordForm from "./components/PasswordForm";
import CommerceConsole from "./pages/CommerceConsole";
import ActivityPage from "./pages/Activity";
import { Sidebar, Topbar } from "./layout/DashboardChrome";
import { usePanelCart } from "./layout/usePanelCart";
import { useConfirmation } from "./layout/Confirmation";
export default function App() {
  const router = useRouter();
  const [data, setData] = useState<Snapshot | null>(null),
    [choice, setPage] = useState<string | null>(null);
  const [error, setError] = useState(""),
    [toast, setToast] = useState(""),
    [query, setQuery] = useState("");
  const [form, setForm] = useState<Product | null | false>(false),
    [detail, setDetail] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false),
    [mobile, setMobile] = useState(false),
    [testRole, setTestRole] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false),
    [reloading, setReloading] = useState(false);
  const { ask: showConfirm, dialog } = useConfirmation();
  const load = useCallback(async () => {
    const fresh = await request<Snapshot>("snapshot");
    setData(fresh);
    setError("");
  }, []);
  useEffect(() => {
    let alive = true;
    setTestView(false);
    request<Snapshot>("snapshot")
      .then((s) => {
        if (alive) setData(s);
      })
      .catch((e) => {
        if (alive) setError(e.message);
      });
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(""), 4500);
      return () => clearTimeout(t);
    }
  }, [toast]);
  const { cart, changeCart, clearCart } = usePanelCart(
    data?.actor?.memberId,
    data?.products ?? [],
    setToast,
  );
  const navigate = (p: string) => {
    setPage(p);
    setMobile(false);
    window.scrollTo({ top: 0 });
  };
  const mutate = async (
    path: string,
    method: string,
    payload: unknown,
    message: string,
  ) => {
    await request(path, method, payload);
    await load();
    setToast(message);
  };
  const toggleRole = async () => {
    const next = !testRole;
    setTestView(next);
    try {
      await load();
      setTestRole(next);
      navigate(next ? "earnings" : "overview");
    } catch (e) {
      setTestView(!next);
      setError((e as Error).message);
    }
  };
  if (!data && error) return <Login message={error} />;
  if (!data)
    return (
      <main className="loading">
        <div className="brand-mark">n</div>
        <h1>Nexo</h1>
        <div className="loading-bar" />
        <p>Conectando tu inventario…</p>
      </main>
    );
  if (!data.actor) return <Login />;
  if (data.actor.mustChangePassword)
    return (
      <main className="password-page">
        <section className="panel">
          <h1>Elegí tu contraseña de Nexo</h1>
          <PasswordForm
            onDone={() => {
              void load().catch((e) => setError(e.message));
            }}
          />
        </section>
      </main>
    );
  const canShop = data.actor.role === "reseller",
    isOwner = !canShop,
    isAdmin = data.actor.role === "admin",
    canEdit = isOwner,
    canSwitch = data.canSwitchRole;
  const page = choice ?? (canShop ? "earnings" : "overview"),
    name = data.actor.name;
  const pending =
    data.indicators?.pending ??
    data.orders.filter((o) => o.status === "pending").length;
  return (
    <div className="app-shell">
      <Sidebar
        {...{
          mobile,
          page,
          navigate,
          pending,
          isAdmin,
          isOwner,
          testRole,
          name,
        }}
        close={() => setMobile(false)}
        logout={async () => {
          try {
            await request("auth/logout", "POST", {});
            router.replace("/login");
          } catch (e) {
            setError((e as Error).message);
          }
        }}
      />
      <div className="main-shell">
        <Topbar
          {...{
            page,
            query,
            setQuery,
            testRole,
            isAdmin,
            name,
            canShop,
            reloading,
          }}
          cartCount={cart.reduce((n, c) => n + c.quantity, 0)}
          openMenu={() => setMobile(true)}
          openPassword={() => setPasswordOpen(true)}
          openCart={() => setCartOpen(true)}
          searchInventory={() => navigate("inventory")}
          notifyView={(target) => {
            navigate(target === "commerce" ? "orders" : target || "orders");
            void load().catch((e) => setError(e.message));
          }}
          refresh={async () => {
            setReloading(true);
            try {
              await load();
              setToast("Inventario actualizado.");
            } catch (e) {
              setError((e as Error).message);
            } finally {
              setReloading(false);
            }
          }}
        />
        <main className="main-content">
          {canSwitch && (
            <div className={`role-test-bar ${testRole ? "testing" : ""}`}>
              <span>
                {testRole ? (
                  <FlaskConical size={15} />
                ) : (
                  <ShieldCheck size={15} />
                )}
                <strong>
                  {testRole
                    ? "Revendedor de prueba"
                    : isAdmin
                      ? "Administrador"
                      : "Dueño"}
                </strong>
                <span>
                  {testRole
                    ? "Solo catálogo y solicitudes propias."
                    : "Control completo de tu negocio."}
                </span>
              </span>
              <button onClick={toggleRole}>
                {testRole ? <ArrowLeft size={14} /> : <Users size={14} />}{" "}
                {testRole
                  ? "Volver al administrador"
                  : "Probar como revendedor"}
              </button>
            </div>
          )}
          {error && (
            <div className="error-banner" role="alert">
              <AlertCircle size={17} />
              {error}
              <button onClick={() => setError("")} aria-label="Cerrar aviso">
                <X size={16} />
              </button>
            </div>
          )}
          {page === "overview" && (
            <Overview
              products={data.products}
              orders={data.orders}
              indicators={data.indicators}
              canEdit={canEdit}
              navigate={navigate}
              onAdd={() => setForm(null)}
              onDetail={setDetail}
            />
          )}{" "}
          {page === "inventory" && (
            <>
              <Inventory
                products={data.products}
                canEdit={canEdit}
                onAdd={() => setForm(null)}
                onEdit={setForm}
                onDetail={setDetail}
                query={query}
                setQuery={setQuery}
                onArchive={(p) =>
                  showConfirm(
                    "Archivar producto",
                    `${p.name} dejará de aparecer en el catálogo. Podés reactivarlo editándolo desde el filtro Archivados.`,
                    "Archivar",
                    () =>
                      mutate(
                        `products/${p.id}`,
                        "DELETE",
                        { version: p.version },
                        "Producto archivado.",
                      ),
                  )
                }
              />
              {canEdit && (
                <div className="demo-actions">
                  {!data.products.length ? (
                    <button
                      className="btn secondary"
                      onClick={() =>
                        showConfirm(
                          "Cargar datos de ejemplo",
                          "Se agregarán 12 referencias ficticias para que pruebes el sistema. Los precios son ilustrativos.",
                          "Cargar ejemplos",
                          () =>
                            mutate(
                              "demo",
                              "POST",
                              {},
                              "Productos de ejemplo cargados.",
                            ),
                        )
                      }
                    >
                      <FlaskConical size={16} />
                      Cargar productos de ejemplo
                    </button>
                  ) : data.products.some((p) => p.isDemo) && !data.demo ? (
                    <>
                      <span>
                        <FlaskConical size={15} />
                        Hay productos de ejemplo en tu inventario.
                      </span>
                      <button
                        className="text-btn danger-text"
                        onClick={() =>
                          showConfirm(
                            "Eliminar productos de ejemplo",
                            "Solo se eliminan los productos identificados como ejemplos y que no estén vinculados a solicitudes.",
                            "Eliminar ejemplos",
                            () =>
                              mutate(
                                "demo",
                                "DELETE",
                                {},
                                "Ejemplos eliminados.",
                              ),
                          )
                        }
                      >
                        Eliminar ejemplos
                      </button>
                    </>
                  ) : null}
                </div>
              )}
            </>
          )}
          {page === "catalog" && (
            <Catalog
              canShop={canShop}
              products={data.products}
              cart={cart}
              onAdd={(p) => {
                changeCart(
                  p.id,
                  (cart.find((c) => c.productId === p.id)?.quantity ?? 0) + 1,
                );
                setToast(`${p.name} agregado al carrito.`);
              }}
              onCart={() => setCartOpen(true)}
              onDetail={setDetail}
            />
          )}{" "}
          {[
            "orders",
            "earnings",
            "returns",
            "applications",
            "business",
          ].includes(page) && (
            <CommerceConsole
              actor={data.actor}
              members={data.members}
              products={data.products}
              section={page}
              onChanged={load}
            />
          )}
          {page === "team" && isOwner && (
            <Team
              onEdit={(m, value) =>
                mutate(
                  `members/${m.id}`,
                  "PUT",
                  value,
                  "Revendedor actualizado.",
                )
              }
              onReset={(m, password) =>
                mutate(
                  `members/${m.id}`,
                  "PATCH",
                  { password },
                  "Contraseña temporal configurada.",
                )
              }
              stats={data.resellerStats ?? []}
              members={data.members}
              actor={data.actor}
              onAdd={(v) =>
                mutate("members", "POST", v, "Persona agregada al equipo.")
              }
              onRemove={(m) =>
                showConfirm(
                  "Quitar acceso al equipo",
                  `${m.name} ya no podrá acceder a los datos del negocio.`,
                  "Quitar acceso",
                  () =>
                    mutate(
                      `members/${m.id}`,
                      "DELETE",
                      {},
                      "Acceso eliminado.",
                    ),
                )
              }
            />
          )}{" "}
          {page === "activity" && isOwner && (
            <ActivityPage items={data.activity} />
          )}
          <footer className="app-footer">
            <span>
              nexo<span> · </span>Hecho para conectar tu negocio.
            </span>
            <span>Precios en pesos argentinos (ARS)</span>
          </footer>
        </main>
      </div>
      {toast && (
        <div className="toast" role="status">
          <CheckCircle2 size={18} />
          {toast}
          <button aria-label="Cerrar notificación" onClick={() => setToast("")}>
            <X size={15} />
          </button>
        </div>
      )}
      {form !== false && (
        <ProductForm
          products={data.products}
          product={form ?? undefined}
          onClose={() => setForm(false)}
          onSave={async (v) => {
            await mutate(
              form ? `products/${form.id}` : "products",
              form ? "PUT" : "POST",
              v,
              form ? "Producto actualizado." : "Producto agregado.",
            );
            setForm(false);
          }}
        />
      )}

      {detail && (
        <ProductDetail
          detail={detail}
          isOwner={isOwner}
          canShop={canShop}
          cart={cart}
          changeCart={changeCart}
          setToast={setToast}
          onClose={() => setDetail(null)}
          onEdit={setForm}
        />
      )}
      {canShop && cartOpen && (
        <Cart
          cart={cart}
          products={data.products}
          onChange={changeCart}
          onClose={() => setCartOpen(false)}
          onSubmit={async (v) => {
            await mutate(
              "orders",
              "POST",
              v,
              "Solicitud enviada. Podés seguirla en Solicitudes.",
            );
            clearCart();
            setCartOpen(false);
            navigate("orders");
          }}
        />
      )}
      {passwordOpen && (
        <Modal
          title="Cambiar contraseña"
          onClose={() => setPasswordOpen(false)}
        >
          <PasswordForm
            onDone={() => {
              setPasswordOpen(false);
              setToast("Contraseña actualizada.");
              void load();
            }}
          />
        </Modal>
      )}
      {dialog}
    </div>
  );
}
