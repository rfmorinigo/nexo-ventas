"use client";
import { useId } from "react";
import { Plus, Trash2 } from "lucide-react";
import {
  FORM_FACTORS,
  RAM_TYPES,
  GRAPHICS_TYPES,
  CAPACITY_UNITS,
  DISK_TYPES,
  type Equipment,
  type Disk,
} from "../../shared/hardware";
export default function HardwareFields({
  value,
  onChange,
  processors,
}: {
  value: Equipment;
  onChange: (e: Equipment) => void;
  processors: Equipment[];
}) {
  const brandList = useId();
  const set = <K extends keyof Equipment>(key: K, v: Equipment[K]) =>
    onChange({ ...value, [key]: v });
  const textField = (
    key:
      | "model"
      | "cpuBrand"
      | "cpuModel"
      | "cpuGeneration"
      | "graphicsModel"
      | "motherboard"
      | "powerSupply"
      | "operatingSystem"
      | "accessories",
    label: string,
    example: string,
  ) => (
    <label key={key}>
      {label}
      <input
        value={value[key]}
        maxLength={key === "accessories" ? 500 : 100}
        placeholder={example}
        list={key === "cpuBrand" ? brandList : undefined}
        onChange={(e) => set(key, e.target.value)}
      />
    </label>
  );
  const processorKey = (p: Equipment) =>
    [p.cpuBrand, p.cpuModel, p.cpuGeneration, p.cpuSpeed]
      .filter(Boolean)
      .join(" · ");
  const saved = Array.from(
    new Map(
      processors.filter((p) => p.cpuModel).map((p) => [processorKey(p), p]),
    ).values(),
  );
  const diskField = (index: number, patch: Partial<Disk>) =>
    set(
      "disks",
      value.disks.map((d, i) => (index === i ? { ...d, ...patch } : d)),
    );
  return (
    <>
      {textField("model", "Modelo del equipo", "ThinkPad T14 Gen 2")}
      <label>
        Formato
        <select
          value={value.type}
          onChange={(e) => set("type", e.target.value as Equipment["type"])}
        >
          {FORM_FACTORS.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
      <fieldset className="equipment-group span-2">
        <legend>Procesador</legend>
        {saved.length > 0 && (
          <label className="span-2">
            Reutilizar procesador
            <select
              value=""
              onChange={(e) => {
                const p = saved.find((p) => processorKey(p) === e.target.value);
                if (p)
                  onChange({
                    ...value,
                    cpuBrand: p.cpuBrand,
                    cpuModel: p.cpuModel,
                    cpuGeneration: p.cpuGeneration,
                    cpuSpeed: p.cpuSpeed,
                  });
              }}
            >
              <option value="">Elegí un procesador guardado</option>
              {saved.map((p) => (
                <option key={processorKey(p)}>{processorKey(p)}</option>
              ))}
            </select>
          </label>
        )}
        {textField("cpuBrand", "Marca del procesador", "Intel, AMD, Apple…")}
        <datalist id={brandList}>
          {["Intel", "AMD", "Apple"].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </datalist>
        {textField("cpuModel", "Modelo del procesador", "Core i5-1145G7")}
        {textField("cpuGeneration", "Generación o serie", "11.ª generación")}
        <label>
          Velocidad base (GHz)
          <input
            type="number"
            step="0.01"
            min="0.01"
            max="100"
            value={value.cpuSpeed ?? ""}
            onChange={(e) =>
              set(
                "cpuSpeed",
                e.target.value === "" ? null : Number(e.target.value),
              )
            }
          />
        </label>
      </fieldset>
      <fieldset className="equipment-group span-2">
        <legend>Memoria RAM</legend>
        <label>
          Tipo de RAM
          <select
            value={value.ramType}
            onChange={(e) =>
              set("ramType", e.target.value as Equipment["ramType"])
            }
          >
            <option value="">Sin especificar</option>
            {RAM_TYPES.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label>
          Capacidad de RAM (GB)
          <input
            type="number"
            min="1"
            max="100000"
            step="1"
            value={value.ramGb ?? ""}
            onChange={(e) =>
              set(
                "ramGb",
                e.target.value === "" ? null : Number(e.target.value),
              )
            }
          />
        </label>
      </fieldset>
      <fieldset className="equipment-group span-2">
        <legend>Almacenamiento</legend>
        {value.disks.map((d, i) => (
          <div className="disk-row span-2" key={i}>
            <label>
              Disco {i + 1}
              <select
                value={d.type}
                onChange={(e) =>
                  diskField(i, { type: e.target.value as Disk["type"] })
                }
              >
                {DISK_TYPES.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <label>
              Capacidad del disco {i + 1}
              <input
                type="number"
                min="0.01"
                step="0.01"
                max="1000000"
                required
                value={d.capacity || ""}
                onChange={(e) =>
                  diskField(i, { capacity: Number(e.target.value) })
                }
              />
            </label>
            <label>
              Unidad del disco {i + 1}
              <select
                value={d.unit}
                onChange={(e) =>
                  diskField(i, { unit: e.target.value as Disk["unit"] })
                }
              >
                {CAPACITY_UNITS.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="icon-btn"
              aria-label={"Quitar disco " + (i + 1)}
              onClick={() =>
                set(
                  "disks",
                  value.disks.filter((_, n) => n !== i),
                )
              }
            >
              <Trash2 size={16} />
            </button>
          </div>
        ))}
        <button
          className="btn secondary"
          type="button"
          disabled={value.disks.length >= 32}
          onClick={() =>
            set("disks", [
              ...value.disks,
              { type: "SSD NVMe", capacity: 0, unit: "GB" },
            ])
          }
        >
          <Plus size={16} />
          Agregar disco
        </button>
      </fieldset>
      <fieldset className="equipment-group span-2">
        <legend>Tarjeta gráfica</legend>
        <label>
          Tipo de tarjeta gráfica
          <select
            value={value.graphicsType}
            onChange={(e) =>
              set("graphicsType", e.target.value as Equipment["graphicsType"])
            }
          >
            <option value="">Sin especificar</option>
            {GRAPHICS_TYPES.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        {textField(
          "graphicsModel",
          "Modelo de tarjeta gráfica",
          "Intel Iris Xe, Radeon RX 6600…",
        )}
      </fieldset>
      {textField("motherboard", "Placa madre", "ASUS Prime B550M")}
      {textField(
        "powerSupply",
        "Fuente o cargador",
        "550 W 80 Plus / USB-C 65 W",
      )}
      {textField("operatingSystem", "Sistema operativo", "Windows 11 Pro")}
      {textField(
        "accessories",
        "Accesorios incluidos",
        "Cargador, base USB-C…",
      )}
      <label className="span-2">
        Observaciones internas del modelo
        <textarea
          rows={2}
          maxLength={500}
          value={value.observations}
          onChange={(e) => set("observations", e.target.value)}
        />
      </label>
    </>
  );
}
