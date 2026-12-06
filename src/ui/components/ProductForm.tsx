"use client";
import { useState } from "react";
import { LoaderCircle, Save } from "lucide-react";
import {
  CATEGORIES,
  CONDITIONS,
  type Product,
  type ProductInput,
} from "../../shared/contracts";
import { Modal } from "./Primitives";
import {
  blankEquipment,
  publicSpecs,
  isComputer as computerCategory,
} from "../../shared/hardware";
import type { UnitDraft } from "../../shared/units";
import HardwareFields from "../inventory/HardwareFields";
import UnitFields from "../inventory/UnitFields";
const initial: ProductInput = {
  tracking: "serial",
  costCents: null,
  sku: "",
  name: "",
  category: "Notebooks",
  brand: "",
  specs: "",
  condition: "Reacondicionado",
  location: "",
  priceCents: 0,
  quantity: 1,
  minStock: 1,
  stockAlertEnabled: false,
  status: "available",
};
export default function ProductForm({
  product,
  products,
  onSave,
  onClose,
}: {
  product?: Product;
  products: Product[];
  onSave: (
    input: ProductInput & { version?: number; units?: UnitDraft[] },
  ) => Promise<void>;
  onClose: () => void;
}) {
  const [equipment, setEquipment] = useState(
    product?.equipment ??
      blankEquipment(product?.category !== "PCs de escritorio"),
  );
  const [units, setUnits] = useState<UnitDraft[]>(product?.units ?? []);
  const [value, setValue] = useState({ ...initial, ...product });
  const isComputer = computerCategory(value.category);
  const serial = value.tracking === "serial";
  const [price, setPrice] = useState(
    product ? String(product.priceCents / 100) : "",
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (key: string, v: string | number) =>
    setValue((p) => ({ ...p, [key]: v }));
  return (
    <Modal
      title={product ? "Editar producto" : "Agregar producto"}
      subtitle="La información se comparte con todo tu equipo."
      onClose={onClose}
      wide
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          try {
            await onSave({
              ...value,
              equipment: isComputer ? equipment : undefined,
              specs: isComputer ? publicSpecs(equipment) : value.specs,
              units: serial ? units : undefined,
              quantity: serial
                ? units.filter((u) => u.state === "available").length
                : value.quantity,
              costCents: serial ? null : value.costCents,
              priceCents: Math.round(Number(price) * 100),
            });
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="form-grid">
          <label className="span-2">
            Nombre del producto
            <input
              required
              maxLength={100}
              value={value.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="Ej. Lenovo ThinkPad T14"
              autoFocus
            />
          </label>
          <label>
            SKU / Código (opcional)
            <input
              maxLength={40}
              value={value.sku}
              onChange={(e) => set("sku", e.target.value)}
              placeholder="Se genera automáticamente si lo dejás vacío"
            />
          </label>
          <label>
            Marca
            <input
              maxLength={40}
              value={value.brand}
              onChange={(e) => set("brand", e.target.value)}
              placeholder="Lenovo"
            />
          </label>
          <label>
            Categoría
            <select
              value={value.category}
              onChange={(e) => {
                const category = e.target.value as ProductInput["category"];
                setValue((p) => ({
                  ...p,
                  category,
                  tracking: product
                    ? p.tracking
                    : computerCategory(category)
                      ? "serial"
                      : "bulk",
                }));
                setEquipment((p) => ({
                  ...p,
                  type: category === "Notebooks" ? "Notebook" : "PC",
                }));
              }}
            >
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            Condición
            <select
              value={value.condition}
              onChange={(e) => set("condition", e.target.value)}
            >
              {CONDITIONS.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          {isComputer ? (
            <HardwareFields
              value={equipment}
              onChange={setEquipment}
              processors={products.flatMap((p) =>
                p.equipment ? [p.equipment] : [],
              )}
            />
          ) : (
            <label className="span-2">
              Observaciones
              <textarea
                maxLength={500}
                rows={3}
                value={value.specs}
                onChange={(e) => set("specs", e.target.value)}
              />
            </label>
          )}
          <label>
            Precio de venta (ARS)
            <input
              type="number"
              required
              min="0.01"
              max="1000000000"
              step="0.01"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="485000"
            />
          </label>
          <label>
            Ubicación
            <input
              required
              maxLength={60}
              value={value.location}
              onChange={(e) => set("location", e.target.value)}
              placeholder="A · Estante 01"
            />
          </label>
          <label>
            Seguimiento de stock
            <select
              disabled={!!product}
              value={value.tracking}
              onChange={(e) => set("tracking", e.target.value)}
            >
              <option value="serial">Por unidad física</option>
              <option value="bulk">Por cantidad</option>
            </select>
          </label>
          {serial ? (
            <UnitFields
              units={units}
              set={setUnits}
              location={value.location}
              condition={value.condition}
            />
          ) : (
            <>
              <label>
                Costo unitario de adquisición (ARS)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  max="1000000000"
                  value={value.costCents == null ? "" : value.costCents / 100}
                  onChange={(e) =>
                    setValue((p) => ({
                      ...p,
                      costCents:
                        e.target.value === ""
                          ? null
                          : Math.round(Number(e.target.value) * 100),
                    }))
                  }
                />
              </label>
              <label>
                Unidades en stock
                <input
                  required
                  type="number"
                  min="0"
                  max="100000"
                  value={value.quantity}
                  onChange={(e) => set("quantity", Number(e.target.value))}
                />
              </label>
            </>
          )}
          <label>
            <span className="check-label">
              <input
                type="checkbox"
                checked={!!value.stockAlertEnabled}
                onChange={(e) =>
                  setValue((p) => ({
                    ...p,
                    stockAlertEnabled: e.target.checked,
                  }))
                }
              />{" "}
              Activar alerta de stock bajo
            </span>
            <input
              required
              type="number"
              min="0"
              max="100000"
              disabled={!value.stockAlertEnabled}
              aria-label="Umbral de stock bajo"
              value={value.minStock}
              onChange={(e) => set("minStock", Number(e.target.value))}
            />
          </label>
          <label className="span-2">
            Estado
            <select
              value={value.status}
              onChange={(e) => set("status", e.target.value)}
            >
              <option value="available">Disponible para la venta</option>
              <option value="service">En revisión / taller</option>
              <option value="archived">Archivado</option>
            </select>
          </label>
        </div>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <footer className="modal-footer">
          <button type="button" className="btn secondary" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn primary" disabled={busy}>
            {busy ? (
              <LoaderCircle className="spin" size={17} />
            ) : (
              <Save size={17} />
            )}
            Guardar producto
          </button>
        </footer>
      </form>
    </Modal>
  );
}
