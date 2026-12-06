"use client";
import { useState } from "react";
import {
  ArrowRight,
  ShieldCheck,
  Package,
  Users,
  TrendingUp,
  Eye,
  EyeOff,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ThemeToggle from "../components/ThemeToggle";
import { request } from "../api";
export default function Login({
  message = "",
  setup = false,
}: {
  message?: string;
  setup?: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(message),
    [show, setShow] = useState(false);
  return (
    <main className="login-page">
      <header className="login-top">
        <Link className="brand" href="/">
          <span className="brand-mark">N</span>
          <span>
            nexo<span className="brand-period">.</span>
          </span>
        </Link>
        <ThemeToggle />
      </header>
      <div className="login-layout">
        <section className="login-story">
          <span className="eyebrow">TU NEGOCIO, EN EQUIPO</span>
          <h1>
            Conectá tu stock.
            <br />
            Hacé crecer
            <br />
            <em>tus ventas.</em>
          </h1>
          <p>Equipos, personas y oportunidades, en un mismo lugar.</p>
          <div className="login-preview" aria-hidden="true">
            <div>
              <span className="green-dot" /> NEXO · GESTIÓN DE VENTAS{" "}
              <span>↗</span>
            </div>
            <h2>
              Todo conectado.
              <br />
              Todo más simple.
            </h2>
            <div className="login-preview-lines">
              <i />
              <i />
              <i />
            </div>
            <span className="login-seal">
              <ShieldCheck size={16} /> Un equipo. Un inventario.
            </span>
          </div>
          <div className="login-features">
            <span>
              <Package size={18} /> Inventario compartido
            </span>
            <span>
              <Users size={18} /> Tu red de revendedores
            </span>
            <span>
              <TrendingUp size={18} /> Ventas y rendimiento
            </span>
          </div>
        </section>
        <section className="login-card">
          <span className="eyebrow">NEXO · GESTIÓN DE VENTAS</span>
          <h2>
            {setup ? "Configurá tu administrador" : "Bienvenido a tu espacio"}
          </h2>
          <p>
            {setup
              ? "Primer inicio: elegí tu usuario y contraseña para administrar Nexo."
              : "Ingresá con tu cuenta de Nexo para continuar."}
          </p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setError("");
              const f = new FormData(e.currentTarget);
              try {
                await request(
                  `auth/${setup ? "setup" : "login"}`,
                  "POST",
                  Object.fromEntries(f),
                );
                router.push("/gestion");
              } catch (e) {
                setError((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            {setup && (
              <label>
                Código de configuración
                <input
                  name="token"
                  type="password"
                  required
                  autoComplete="off"
                />
              </label>
            )}
            <label>
              Usuario
              <input
                name="username"
                required
                minLength={3}
                maxLength={150}
                autoComplete="username"
                autoCapitalize="none"
                placeholder="Tu usuario de Nexo"
                autoFocus
              />
            </label>
            <label>
              Contraseña
              <div className="password-input">
                <input
                  name="password"
                  required
                  minLength={setup ? 12 : 1}
                  maxLength={128}
                  type={show ? "text" : "password"}
                  autoComplete={setup ? "new-password" : "current-password"}
                  placeholder={
                    setup ? "Al menos 12 caracteres" : "Tu contraseña"
                  }
                />
                <button
                  type="button"
                  aria-label={
                    show ? "Ocultar contraseña" : "Mostrar contraseña"
                  }
                  onClick={() => setShow(!show)}
                >
                  {show ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </label>
            {error && (
              <p className="login-error" role="alert">
                {error}
              </p>
            )}
            <button className="btn primary login-submit" disabled={busy}>
              {busy
                ? "Un momento…"
                : setup
                  ? "Crear acceso de administrador"
                  : "Ingresar"}
              <ArrowRight size={18} />
            </button>
          </form>
          <p className="login-help">
            {setup
              ? "El código solo funciona hasta configurar el primer administrador."
              : "¿No tenés una cuenta o no podés ingresar? Contactá a un dueño o al administrador."}
          </p>
          <div className="login-secure">
            <ShieldCheck size={16} /> Acceso privado para tu equipo
          </div>
        </section>
      </div>
      <footer className="login-footer">
        nexo. · Hecho para conectar tu negocio.
      </footer>
    </main>
  );
}
