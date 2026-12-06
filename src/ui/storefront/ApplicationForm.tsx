import { CheckCircle2 } from "lucide-react";
import { request } from "../api";
export default function ApplicationForm({
  busy,
  error,
  submit,
  applicationSent,
  setApplicationSent,
}: {
  busy: boolean;
  error: string;
  submit: (fn: () => Promise<void>) => Promise<void>;
  applicationSent: boolean;
  setApplicationSent: (v: boolean) => void;
}) {
  return applicationSent ? (
    <div className="shop-receipt">
      <CheckCircle2 size={40} />
      <h2>Recibimos tu postulación</h2>
      <p>
        El equipo de Nexo revisará tus datos y se comunicará con vos. Postularte
        no habilita descuentos ni una cuenta automáticamente.
      </p>
    </div>
  ) : (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        void submit(async () => {
          await request("public/apply", "POST", Object.fromEntries(f));
          setApplicationSent(true);
        });
      }}
    >
      <div className="form-grid">
        <label>
          Nombre y apellido
          <input name="name" required maxLength={80} />
        </label>
        <label>
          Usuario que te gustaría usar
          <input
            name="username"
            minLength={3}
            maxLength={150}
            required
            autoCapitalize="none"
          />
        </label>
        <label className="span-2">
          Email o teléfono de contacto
          <input name="contact" maxLength={150} required />
        </label>
        <label className="span-2">
          Contanos cómo te gustaría vender
          <textarea name="experience" rows={3} maxLength={600} />
        </label>
        <label className="shop-honeypot" aria-hidden="true">
          Sitio web
          <input name="website" tabIndex={-1} />
        </label>
      </div>
      <p className="shop-form-note">
        No necesitás comprar productos para postularte. Las comisiones se
        habilitan con la aprobación del equipo y se liquidan sobre ventas
        verificadas.
      </p>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      <footer className="modal-footer">
        <button className="btn primary" disabled={busy}>
          {busy ? "Enviando…" : "Enviar postulación"}
        </button>
      </footer>
    </form>
  );
}
