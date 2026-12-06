"use client";
import { useState } from "react";
import { request } from "../api";
export default function PasswordForm({ onDone }: { onDone: () => void }) {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        if (f.get("password") !== f.get("repeat")) {
          setError("Las contraseñas nuevas no coinciden.");
          return;
        }
        setBusy(true);
        setError("");
        try {
          await request("auth/password", "POST", Object.fromEntries(f));
          onDone();
        } catch (e) {
          setError((e as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="form-grid single">
        <label>
          Contraseña actual
          <input
            name="currentPassword"
            type="password"
            required
            maxLength={128}
            autoComplete="current-password"
          />
        </label>
        <label>
          Nueva contraseña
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
          Repetí la nueva contraseña
          <input
            name="repeat"
            type="password"
            required
            minLength={12}
            maxLength={128}
            autoComplete="new-password"
          />
        </label>
        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}
        <button className="btn primary" disabled={busy}>
          {busy ? "Guardando…" : "Guardar nueva contraseña"}
        </button>
      </div>
    </form>
  );
}
