"use client";
import { useState } from "react";
import {
  Plus,
  ShieldCheck,
  Users,
  Trash2,
  Mail,
  LoaderCircle,
  KeyRound,
  Pencil,
} from "lucide-react";
import { money } from "../../shared/format";
import type {
  Member,
  Actor,
  ResellerPerformance,
} from "../../shared/contracts";
import { PageHeading, Modal } from "../components/Primitives";
export default function Team({
  stats,
  members,
  actor,
  onAdd,
  onRemove,
  onReset,
  onEdit,
}: {
  stats: ResellerPerformance[];
  members: Member[];
  actor: Actor | null;
  onAdd: (v: {
    name: string;
    email: string;
    role: string;
    password: string;
  }) => Promise<void>;
  onRemove: (m: Member) => void;
  onReset: (m: Member, password: string) => Promise<void>;
  onEdit: (
    m: Member,
    value: {
      name: string;
      email: string;
      suspended: boolean;
      wholesaleApproved: boolean;
    },
  ) => Promise<void>;
}) {
  const [editing, setEditing] = useState<Member | null>(null);
  const [reset, setReset] = useState<Member | null>(null);
  const [filter, setFilter] = useState(
    actor?.role === "owner" ? "reseller" : "owner",
  );
  const [period, setPeriod] = useState<"all" | "week" | "month">("month");
  const visible = members.filter(
    (m) => m.role !== "admin" && m.id !== "test-reseller",
  );
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <>
      <PageHeading
        eyebrow="TRABAJAR JUNTOS, VENDER MEJOR"
        title="Tu equipo"
        description="Dos dueños para gestionar. Revendedores para conectar oportunidades."
        action={
          <button className="btn primary" onClick={() => setOpen(true)}>
            <Plus size={18} />
            Agregar persona
          </button>
        }
      />
      <div className="team-info">
        <button
          className={filter === "owner" ? "selected" : ""}
          aria-pressed={filter === "owner"}
          onClick={() => setFilter("owner")}
        >
          <ShieldCheck size={21} />
          <span>
            <strong>Dueños</strong>
            <small>
              Administran productos, stock, equipo y ventas. Hasta 2 personas.
            </small>
          </span>
        </button>
        <button
          className={filter === "reseller" ? "selected" : ""}
          aria-pressed={filter === "reseller"}
          onClick={() => setFilter("reseller")}
        >
          <Users size={21} />
          <span>
            <strong>Revendedores</strong>
            <small>
              Consultan el catálogo y crean sus propias solicitudes.
            </small>
          </span>
        </button>
      </div>
      <div className="panel">
        <div className="section-heading">
          <div>
            <h2>{filter === "owner" ? "Dueños" : "Revendedores"}</h2>
            <p>
              {visible.length} personas ·{" "}
              {members.filter((m) => m.role === "owner").length} de 2 dueños
            </p>
          </div>
        </div>
        <div className="member-list">
          {!visible.some((m) => m.role === filter) && (
            <p className="team-empty">
              {filter === "owner"
                ? "Todavía no hay dueños registrados. Podés agregar a Enzo cuando elijas su usuario."
                : "Todavía no hay revendedores. Los dueños pueden crear sus cuentas."}
            </p>
          )}
          {visible
            .filter((m) => m.role === filter)
            .map((m) => (
              <div className="member-row" key={m.id}>
                <div className="avatar">{m.name.slice(0, 2).toUpperCase()}</div>
                <div>
                  <strong>
                    {m.name}
                    {m.userId === actor?.userId && (
                      <span className="you-label">Vos</span>
                    )}
                  </strong>
                  <small>{m.email}</small>
                </div>
                <span
                  className={`badge ${m.role === "owner" ? "green" : "gray"}`}
                >
                  {m.role === "owner" ? "Dueño" : "Revendedor"}
                </span>
                <span className="member-state">
                  {m.hasPassword
                    ? "Acceso configurado"
                    : "Pendiente de contraseña"}
                </span>
                {m.role === "reseller" && (
                  <>
                    <span className="badge gray">
                      {stats.find((s) => s.id === m.userId)?.level ?? "Inicial"}
                    </span>
                    <span className="member-state">
                      {m.suspended ? "Operación suspendida" : "Activo"}
                    </span>
                    <button
                      className="icon-btn"
                      title="Editar revendedor"
                      aria-label={`Editar a ${m.name}`}
                      onClick={() => {
                        setError("");
                        setEditing(m);
                      }}
                    >
                      <Pencil size={16} />
                    </button>
                  </>
                )}
                {(m.role === "reseller" || actor?.role === "admin") && (
                  <button
                    className="icon-btn"
                    aria-label={`Configurar contraseña de ${m.name}`}
                    title="Configurar contraseña temporal"
                    onClick={() => {
                      setError("");
                      setReset(m);
                    }}
                  >
                    <KeyRound size={16} />
                  </button>
                )}
                {m.id !== "test-reseller" &&
                  (m.role !== "owner" || actor?.role === "admin") &&
                  m.userId !== actor?.userId && (
                    <button
                      className="icon-btn"
                      aria-label={`Quitar a ${m.name}`}
                      onClick={() => onRemove(m)}
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
              </div>
            ))}
        </div>
      </div>
      <section className="panel performance-panel">
        <div className="section-heading">
          <div>
            <h2>Rendimiento de revendedores</h2>
            <p>Ventas confirmadas en ARS · no incluye la cuenta de prueba</p>
          </div>
          <label>
            Período
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value as typeof period)}
            >
              <option value="week">Esta semana</option>
              <option value="month">Este mes</option>
              <option value="all">Histórico</option>
            </select>
          </label>
        </div>
        <div className="table-wrap">
          <table className="product-table">
            <thead>
              <tr>
                <th>REVENDEDOR</th>
                <th>NIVEL</th>
                <th>VENTAS VÁLIDAS</th>
                <th>SOLICITUDES</th>
                <th>VENTAS</th>
                <th>UNIDADES</th>
                <th>MONTO VENDIDO</th>
              </tr>
            </thead>
            <tbody>
              {stats.map((s) => (
                <tr key={s.id}>
                  <td>{s.name}</td>
                  <td>
                    <strong>{s.level}</strong>
                    {s.nextLevel && (
                      <small className="level-progress">
                        {Math.max(0, (s.nextAt ?? 0) - s.qualifiedSales)} para{" "}
                        {s.nextLevel}
                      </small>
                    )}
                  </td>
                  <td>{s.qualifiedSales}</td>
                  <td>{s[period].requests}</td>
                  <td>{s[period].sales}</td>
                  <td>{s[period].units}</td>
                  <td>{money(s[period].soldCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!stats.length && (
          <p className="team-empty">
            Las estadísticas aparecerán al registrar revendedores.
          </p>
        )}
        <p className="performance-note">
          Semana desde el lunes y mes calendario, hora de Buenos Aires.
          Solicitudes por fecha de creación; ventas y montos por fecha de
          entrega (histórico anterior: confirmación). El nivel usa el histórico
          de ventas cobradas, entregadas, verificadas y con la espera cumplida,
          sin devoluciones activas. No concede descuentos automáticamente.
        </p>
      </section>
      <div className="note-panel">
        <Mail size={20} />
        <p>
          Creá un usuario de Nexo y una contraseña temporal de al menos 12
          caracteres. Compartilos con la persona por un medio privado. Al
          ingresar deberá elegir una contraseña nueva. Los dueños pueden crear
          revendedores; el administrador habilita a los dueños.
        </p>
      </div>
      {editing && (
        <Modal
          title={`Editar a ${editing.name}`}
          subtitle="Gestioná sus datos y permisos comerciales. Su historial de ventas se conserva."
          onClose={() => setEditing(null)}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              setBusy(true);
              setError("");
              try {
                await onEdit(editing, {
                  name: String(f.get("name")),
                  email: String(f.get("email")),
                  suspended: f.get("suspended") === "on",
                  wholesaleApproved: f.get("approved") === "on",
                });
                setEditing(null);
              } catch (e) {
                setError((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <div className="form-grid single">
              <label>
                Nombre
                <input
                  name="name"
                  defaultValue={editing.name}
                  required
                  maxLength={80}
                />
              </label>
              <label>
                Usuario de Nexo
                <input
                  name="email"
                  defaultValue={editing.email}
                  required
                  minLength={3}
                  maxLength={150}
                />
              </label>
              <label className="check-label">
                <span>
                  <input
                    type="checkbox"
                    name="approved"
                    defaultChecked={editing.wholesaleApproved}
                  />{" "}
                  Aprobar acceso comercial cuando cumpla las reglas
                </span>
              </label>
              <label className="check-label">
                <span>
                  <input
                    type="checkbox"
                    name="suspended"
                    defaultChecked={editing.suspended}
                  />{" "}
                  Suspender operación de reventa
                </span>
              </label>
              <p>
                La aprobación comercial también requiere programa habilitado y
                ventas válidas suficientes. Suspender cierra sus sesiones; no
                borra ventas ni comisiones.
              </p>
              {error && <p role="alert">{error}</p>}
              <button className="btn primary" disabled={busy}>
                {busy ? "Guardando…" : "Guardar revendedor"}
              </button>
            </div>
          </form>
        </Modal>
      )}
      {reset && (
        <Modal
          title={`Contraseña de ${reset.name}`}
          subtitle="Definí una contraseña temporal. Se cerrarán sus sesiones y deberá cambiarla al ingresar."
          onClose={() => setReset(null)}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setError("");
              const f = new FormData(e.currentTarget);
              try {
                await onReset(reset, String(f.get("password")));
                setReset(null);
              } catch (e) {
                setError((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <div className="form-grid single">
              <label>
                Contraseña temporal
                <input
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={12}
                  maxLength={128}
                />
              </label>
              {error && <p role="alert">{error}</p>}
              <button className="btn primary" disabled={busy}>
                Guardar contraseña temporal
              </button>
            </div>
          </form>
        </Modal>
      )}
      {open && (
        <Modal
          title="Agregar persona"
          subtitle="Habilitá una cuenta para trabajar con tu equipo."
          onClose={() => setOpen(false)}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              setBusy(true);
              setError("");
              try {
                await onAdd({
                  name: String(f.get("name")),
                  email: String(f.get("email")),
                  role: String(f.get("role")),
                  password: String(f.get("password")),
                });
                setOpen(false);
              } catch (e) {
                setError((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <div className="form-grid single">
              <label>
                Nombre
                <input
                  name="name"
                  required
                  maxLength={80}
                  placeholder="Nombre y apellido"
                  autoFocus
                />
              </label>
              <label>
                Usuario de Nexo
                <input
                  type="text"
                  name="email"
                  required
                  maxLength={150}
                  placeholder="Ej. enzo o revendedor01"
                  minLength={3}
                />
              </label>
              <label>
                Contraseña temporal
                <input
                  name="password"
                  type="password"
                  required
                  minLength={12}
                  maxLength={128}
                  autoComplete="new-password"
                />
              </label>
              <label>
                Permisos
                <select name="role">
                  <option value="reseller">
                    Revendedor · Consulta y solicitudes
                  </option>
                  {actor?.role === "admin" && (
                    <option
                      value="owner"
                      disabled={
                        members.filter((m) => m.role === "owner").length >= 2
                      }
                    >
                      Dueño · Administración del negocio
                    </option>
                  )}
                </select>
              </label>
            </div>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <footer className="modal-footer">
              <button
                className="btn secondary"
                type="button"
                onClick={() => setOpen(false)}
              >
                Cancelar
              </button>
              <button className="btn primary" disabled={busy}>
                {busy ? (
                  <LoaderCircle size={17} className="spin" />
                ) : (
                  <Plus size={17} />
                )}
                Agregar persona
              </button>
            </footer>
          </form>
        </Modal>
      )}
    </>
  );
}
