"use client";
import { useEffect, useState } from "react";
import type {
  CommerceData,
  Sale,
  CommerceDialog,
} from "../../shared/commerce-view";
import { request } from "../api";
import { money } from "../../shared/format";
import type { Actor, Member, Product } from "../../shared/contracts";
import { PageHeading, Empty } from "../components/Primitives";
import { labels } from "../commerce/labels";
import SalesList from "../commerce/SalesList";
import RulesForm from "../commerce/RulesForm";
import ActionDialog from "../commerce/ActionDialog";
export default function CommerceConsole({
  actor,
  members,
  products,
  section = "orders",
  onChanged,
}: {
  actor: Actor;
  members: Member[];
  products: Product[];
  section?: string;
  onChanged?: () => Promise<void>;
}) {
  const [data, setData] = useState<CommerceData | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [modal, setModal] = useState<CommerceDialog | null>(null),
    [message, setMessage] = useState(""),
    [receipt, setReceipt] = useState("");
  const manager = actor.role !== "reseller";
  const load = async () => setData(await request<CommerceData>("commerce"));
  useEffect(() => {
    let active = true;
    request<CommerceData>("commerce")
      .then((value) => {
        if (active) setData(value);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [section, actor.memberId]);
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await fn();
      await load();
      await onChanged?.();
      setModal(null);
      setMessage("Cambios guardados.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const action = (o: Sale, a: string) => {
    if (
      a === "payout" ||
      a === "verify" ||
      a === "paid" ||
      a === "deliver" ||
      a === "cancel" ||
      a === "confirm"
    ) {
      setError("");
      setModal({ kind: "order", item: o, action: a });
    }
  };
  if (!data)
    return <p role="status">{error || "Cargando tu espacio de ventas…"}</p>;
  const title =
    section === "returns"
      ? "Devoluciones"
      : section === "applications"
        ? "Postulaciones"
        : section === "business"
          ? "Reglas del negocio"
          : manager
            ? "Ventas y solicitudes"
            : "Mi negocio en Nexo";
  return (
    <>
      <PageHeading
        eyebrow="UN EQUIPO, MÁS OPORTUNIDADES"
        title={title}
        description={
          manager
            ? "Administrá cada etapa con información compartida."
            : "Seguí tus ventas, comisiones y oportunidades de crecimiento."
        }
      />
      {error && (
        <p className="error-banner" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="success-message" role="status">
          {message}
        </p>
      )}
      {(!manager || section === "earnings" || section === "orders") && (
        <>
          <div className="commerce-gains">
            {[
              ["pending", "En proceso"],
              ["available", "Disponibles para liquidar"],
              ["paid", "Pagadas"],
              ["blocked", "En revisión"],
              ["review", "Revisar pago"],
              ["void", "Anuladas"],
              ["recoverable", "A recuperar"],
            ].map(([k, label]) => (
              <div className="panel" key={k}>
                <span>{label}</span>
                <strong>{money(data.gains[k] ?? 0)}</strong>
              </div>
            ))}
          </div>
          {!manager && (
            <>
              <section className="panel commerce-referral">
                <h2>Nivel {data.eligibility?.level ?? "Inicial"}</h2>
                <p>
                  {data.eligibility?.sales ?? 0} ventas válidas.
                  {data.eligibility?.nextLevel
                    ? ` Te faltan ${data.eligibility.remaining} para ${data.eligibility.nextLevel}.`
                    : " Alcanzaste el nivel más alto actual."}{" "}
                  El nivel muestra tu trayectoria; los permisos comerciales se
                  aprueban por separado.
                </p>
                <h2>Tu enlace de revendedor</h2>
                <p>
                  Compartilo con tus clientes. Compran al precio de lista y la
                  venta queda atribuida a vos, sujeta a verificación.
                </p>
                <input
                  readOnly
                  value={`${typeof window !== "undefined" ? location.origin : ""}/?ref=${actor.memberId}`}
                  aria-label="Tu enlace de revendedor"
                  onFocus={(e) => e.target.select()}
                />
                <p>
                  Comisión vigente: {data.rules.commissionBps / 100}%. Cada
                  pedido conserva la regla que tenía cuando se creó. La
                  liquidación se registra después del cobro, entrega,
                  verificación y {data.rules.holdDays} días de espera.
                </p>
              </section>
              <section className="panel commerce-referral">
                <h2>Acceso al precio comercial</h2>
                <p>
                  {data.eligibility?.sales ?? 0} de{" "}
                  {data.eligibility?.required ?? 0} ventas válidas. También
                  requiere habilitación del programa y aprobación de un dueño.
                </p>
                <p>
                  {data.eligibility?.suspended
                    ? "Tu cuenta tiene la operación suspendida."
                    : data.eligibility?.eligible
                      ? `Habilitado: ${data.rules.wholesaleDiscountBps / 100}% de descuento para compra comercial, sin comisión adicional.`
                      : "Todavía no está habilitado para tu cuenta. Podés seguir vendiendo por comisión."}
                </p>
                {data.eligibility?.eligible && (
                  <button
                    className="btn secondary"
                    onClick={() => setModal({ kind: "wholesale", item: {} })}
                  >
                    Solicitar un equipo a precio comercial
                  </button>
                )}
                {receipt && (
                  <p>
                    Código privado de la solicitud: <code>{receipt}</code>.
                    Consultá su estado en la tienda.
                  </p>
                )}
              </section>
            </>
          )}
        </>
      )}
      {(section === "orders" || section === "earnings") && (
        <SalesList
          busy={busy}
          manager={manager}
          data={data}
          load={load}
          setError={setError}
          action={action}
        />
      )}
      {section === "returns" && (
        <section className="panel">
          <div className="section-heading">
            <h2>Solicitudes de devolución</h2>
          </div>
          {!data.returns.length ? (
            <Empty
              title="No hay devoluciones"
              description="Los avisos llegarán a los dueños y al revendedor de la venta, si corresponde."
            />
          ) : (
            data.returns.map((r) => (
              <article className="commerce-order" key={r.id}>
                <header>
                  <h3>
                    Compra #{r.number} · {r.customer}
                  </h3>
                  <span className="badge gray">{labels[r.status]}</span>
                </header>
                <p>{r.reason}</p>
                <p>{r.ownerNote}</p>
                {manager && (
                  <div className="commerce-actions">
                    {(
                      {
                        pending: ["approved", "rejected"],
                        approved: ["received"],
                        received: ["refunded"],
                      } as Record<string, string[]>
                    )[r.status]?.map((next) => (
                      <button
                        className="btn secondary"
                        key={next}
                        onClick={() =>
                          setModal({ kind: "return", item: r, action: next })
                        }
                      >
                        {next === "approved"
                          ? "Aprobar"
                          : next === "rejected"
                            ? "Rechazar"
                            : next === "received"
                              ? "Recibido · enviar a revisión"
                              : "Registrar reintegro realizado"}
                      </button>
                    ))}
                  </div>
                )}
              </article>
            ))
          )}
        </section>
      )}
      {section === "applications" && manager && (
        <section className="panel">
          <div className="section-heading">
            <h2>Personas que quieren sumarse</h2>
          </div>
          {!data.applications.length ? (
            <Empty
              title="No hay postulaciones"
              description="Las solicitudes de incorporación llegarán desde la tienda."
            />
          ) : (
            data.applications.map((a) => (
              <article className="commerce-order" key={a.id}>
                <header>
                  <h3>
                    {a.name} · {a.username}
                  </h3>
                  <span>{labels[a.status]}</span>
                </header>
                <p>{a.contact}</p>
                <p>{a.experience}</p>
                {a.status === "pending" && (
                  <div className="commerce-actions">
                    <button
                      className="btn primary"
                      onClick={() =>
                        setModal({
                          kind: "application",
                          item: a,
                          action: "approved",
                        })
                      }
                    >
                      Aprobar cuenta
                    </button>
                    <button
                      className="btn secondary"
                      onClick={() =>
                        setModal({
                          kind: "application",
                          item: a,
                          action: "rejected",
                        })
                      }
                    >
                      Rechazar
                    </button>
                  </div>
                )}
              </article>
            ))
          )}
        </section>
      )}
      {section === "business" && actor.role === "admin" && (
        <RulesForm data={data} busy={busy} run={run} />
      )}
      {section === "applications" && manager && (
        <section className="panel commerce-referral">
          <h2>Permisos comerciales de revendedores</h2>
          <p>
            La aprobación manual se combina con las ventas válidas y la
            habilitación general del programa. No concede un descuento por sí
            sola.
          </p>
          {members
            .filter((m) => m.role === "reseller")
            .map((m) => (
              <form
                key={m.id}
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  void run(() =>
                    request(`commerce/profiles/${m.id}`, "PATCH", {
                      wholesaleApproved: f.get("approved") === "on",
                      suspended: f.get("suspended") === "on",
                    }),
                  );
                }}
              >
                <h3>{m.name}</h3>
                <label className="check-label">
                  <input
                    name="approved"
                    type="checkbox"
                    defaultChecked={
                      data.profiles?.find((p) => p.memberId === m.id)
                        ?.wholesaleApproved
                    }
                  />{" "}
                  Aprobar acceso comercial sujeto a trayectoria
                </label>
                <label className="check-label">
                  <input
                    name="suspended"
                    type="checkbox"
                    defaultChecked={
                      data.profiles?.find((p) => p.memberId === m.id)?.suspended
                    }
                  />{" "}
                  Suspender operación de reventa
                </label>
                <button className="btn secondary" disabled={busy}>
                  Guardar permisos
                </button>
              </form>
            ))}
        </section>
      )}
      {modal && (
        <ActionDialog
          modal={modal}
          actor={actor}
          products={products}
          data={data}
          setModal={setModal}
          run={run}
          setReceipt={setReceipt}
          error={error}
          busy={busy}
        />
      )}
    </>
  );
}
