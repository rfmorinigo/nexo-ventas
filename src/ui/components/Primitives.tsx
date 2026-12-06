"use client";
import { useEffect, useRef } from "react";
import { X, PackageOpen, ArrowUpRight } from "lucide-react";
import type { Product } from "../../shared/contracts";
import { statusLabel } from "../../shared/format";
export function Badge({ product }: { product: Product }) {
  return (
    <span
      className={`badge ${product.status === "available" && product.quantity > 0 ? "green" : product.status === "service" ? "amber" : "gray"}`}
    >
      <i />
      {statusLabel(product)}
    </span>
  );
}
export function Empty({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="empty">
      <div className="empty-icon">
        <PackageOpen size={30} />
      </div>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}
export function Modal({
  title,
  subtitle,
  children,
  onClose,
  wide = false,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={`modal ${wide ? "wide" : ""}`}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <header>
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        <button className="icon-btn" onClick={onClose} aria-label="Cerrar">
          <X size={20} />
        </button>
      </header>
      {children}
    </dialog>
  );
}
export function Hardware({
  category,
  large = false,
}: {
  category: string;
  large?: boolean;
}) {
  return (
    <div
      className={`hardware ${large ? "large" : ""} ${category === "Componentes" ? "component" : category === "Cargadores" ? "charger" : ""}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 160 120" fill="none">
        {category === "Notebooks" ? (
          <>
            <path d="M35 27a6 6 0 016-6h79a6 6 0 016 6v62H35z" fill="#343b45" />
            <path d="M41 28h79v53H41z" fill="#b8d9d1" />
            <path d="m41 76 40-48h39v53H41z" fill="#92b9ae" />
            <path
              d="m36 88-19 12c-3 2-1 5 4 5h118c5 0 7-3 4-5l-18-12z"
              fill="#a0a6ad"
            />
            <path d="m38 91-10 7h105l-10-7z" fill="#3d454e" />
            <path d="M68 99h25l3 4H65z" fill="#737c86" />
          </>
        ) : category === "Monitores" ? (
          <>
            <rect x="21" y="16" width="118" height="77" rx="5" fill="#303944" />
            <path d="M27 22h106v62H27z" fill="#bacfe2" />
            <path d="m27 70 67-48h39v62H27z" fill="#a1bbd3" />
            <path d="M75 93h11v13h23v5H51v-5h24z" fill="#858e98" />
          </>
        ) : category === "PCs de escritorio" ? (
          <>
            <rect x="47" y="10" width="66" height="103" rx="5" fill="#333d48" />
            <path d="M55 18h50v27H55z" fill="#4e5a66" />
            <path
              d="M59 24h41M59 31h41M59 38h41"
              stroke="#252d35"
              strokeWidth="3"
            />
            <circle cx="99" cy="55" r="4" fill="#94c9b8" />
            <path
              d="M58 71h44M58 78h44M58 85h44M58 92h44M58 99h44"
              stroke="#1e2832"
              strokeWidth="3"
            />
          </>
        ) : category === "Componentes" ? (
          <>
            <rect x="27" y="31" width="106" height="61" rx="6" fill="#343f42" />
            <path d="M34 40h92v43H34z" fill="#d3d8d1" />
            <rect x="43" y="49" width="74" height="25" rx="3" fill="#4a585a" />
            <path d="M50 55h60M50 61h37" stroke="#d1d9d3" strokeWidth="3" />
            <path
              d="M108 87v5M115 87v5M122 87v5"
              stroke="#c1a267"
              strokeWidth="3"
            />
          </>
        ) : (
          <>
            <path
              d="M41 64c-26 0-25-33 4-33h49c28 0 22 23 2 23"
              stroke="#424c55"
              strokeWidth="4"
            />
            <rect x="48" y="57" width="66" height="40" rx="9" fill="#35424b" />
            <path d="M60 65h40v23H60z" fill="#43545b" />
            <path d="M114 78h14v-8h10" stroke="#424c55" strokeWidth="4" />
            <path d="M136 65v10" stroke="#a3acb5" strokeWidth="5" />
          </>
        )}
      </svg>
    </div>
  );
}
export function PageHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action && <div className="heading-actions">{action}</div>}
    </div>
  );
}
export function SectionTitle({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: () => void;
}) {
  return (
    <div className="section-heading">
      <div>
        <h2>{title}</h2>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {action && (
        <button className="text-btn" onClick={action}>
          Ver todo <ArrowUpRight size={16} />
        </button>
      )}
    </div>
  );
}
