"use client";
import { Plus, Trash2 } from "lucide-react";
import { CONDITIONS } from "../../shared/contracts";
import { UNIT_LABELS, type UnitDraft } from "../../shared/units";
export function blankUnit(location: string, condition: string): UnitDraft {
  return {
    assetTag: "",
    serial: null,
    location,
    condition,
    costCents: null,
    technicalNotes: "",
    state: "available",
  };
}
export default function UnitFields({
  units,
  set,
  location,
  condition,
}: {
  units: UnitDraft[];
  set: (items: UnitDraft[]) => void;
  location: string;
  condition: string;
}) {
  const update = (i: number, patch: Partial<UnitDraft>) =>
    set(units.map((u, n) => (i === n ? { ...u, ...patch } : u)));
  return (
    <fieldset className="equipment-group span-2">
      <legend>Unidades físicas · {units.length}</legend>
      <p className="span-2 muted">
        Cada máquina tiene un código propio. El stock disponible se calcula
        según el estado de sus unidades.
      </p>
      {units.map((u, i) => {
        const fixed = u.state === "sold" || u.state === "allocated";
        return (
          <fieldset
            key={u.id ?? i}
            className="equipment-group span-2 unit-fields"
            disabled={fixed}
          >
            <legend>
              Unidad {i + 1}
              {fixed ? " · " + UNIT_LABELS[u.state] : ""}
            </legend>
            <label>
              Código interno
              <input
                required
                maxLength={80}
                placeholder="NX-0001"
                value={u.assetTag}
                onChange={(e) => update(i, { assetTag: e.target.value })}
              />
            </label>
            <label>
              Número de serie
              <input
                maxLength={120}
                value={u.serial ?? ""}
                onChange={(e) => update(i, { serial: e.target.value || null })}
              />
            </label>
            <label>
              Ubicación de la unidad
              <input
                required
                maxLength={80}
                value={u.location}
                onChange={(e) => update(i, { location: e.target.value })}
              />
            </label>
            <label>
              Condición de la unidad
              <select
                value={u.condition}
                onChange={(e) => update(i, { condition: e.target.value })}
              >
                {CONDITIONS.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <label>
              Estado técnico
              <select
                value={u.state}
                onChange={(e) =>
                  update(i, { state: e.target.value as UnitDraft["state"] })
                }
              >
                {(fixed
                  ? [u.state]
                  : (["available", "service", "retired"] as const)
                ).map((v) => (
                  <option key={v} value={v}>
                    {UNIT_LABELS[v]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Costo de adquisición (ARS)
              <input
                type="number"
                min="0"
                max="1000000000"
                step="0.01"
                value={u.costCents == null ? "" : u.costCents / 100}
                onChange={(e) =>
                  update(i, {
                    costCents:
                      e.target.value === ""
                        ? null
                        : Math.round(Number(e.target.value) * 100),
                  })
                }
              />
            </label>
            <label className="span-2">
              Notas de taller
              <textarea
                rows={2}
                value={u.technicalNotes}
                maxLength={500}
                onChange={(e) => update(i, { technicalNotes: e.target.value })}
              />
            </label>
            {!u.id && (
              <button
                type="button"
                className="text-btn"
                onClick={() => set(units.filter((_, n) => i !== n))}
              >
                <Trash2 size={14} />
                Quitar esta unidad
              </button>
            )}
          </fieldset>
        );
      })}
      <button
        type="button"
        className="btn secondary"
        onClick={() => set([...units, blankUnit(location, condition)])}
      >
        <Plus size={16} />
        Agregar unidad física
      </button>
    </fieldset>
  );
}
