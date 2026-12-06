export const FORM_FACTORS = [
  "PC",
  "Notebook",
  "Netbook",
  "All in One",
  "MacBook",
  "Mac mini",
  "Otro",
] as const;
export const RAM_TYPES = [
  "DDR",
  "DDR2",
  "DDR3",
  "DDR4",
  "DDR5",
  "LPDDR3",
  "LPDDR4",
  "LPDDR4X",
  "LPDDR5",
  "LPDDR5X",
  "Unificada",
  "Otra",
] as const;
export const DISK_TYPES = [
  "HDD",
  "SSD SATA",
  "SSD NVMe",
  "SSD",
  "eMMC",
  "Otro",
] as const;
export const CAPACITY_UNITS = ["GB", "TB", "PB"] as const;
export const GRAPHICS_TYPES = [
  "Integrada",
  "Dedicada",
  "Integrada y dedicada",
] as const;
export interface Disk {
  type: (typeof DISK_TYPES)[number];
  capacity: number;
  unit: (typeof CAPACITY_UNITS)[number];
}
export interface Equipment {
  model: string;
  type: (typeof FORM_FACTORS)[number];
  cpuBrand: string;
  cpuModel: string;
  cpuGeneration: string;
  cpuSpeed: number | null;
  ramType: (typeof RAM_TYPES)[number] | "";
  ramGb: number | null;
  disks: Disk[];
  graphicsType: (typeof GRAPHICS_TYPES)[number] | "";
  graphicsModel: string;
  motherboard: string;
  powerSupply: string;
  operatingSystem: string;
  accessories: string;
  observations: string;
}
export function blankEquipment(notebook = true): Equipment {
  return {
    model: "",
    type: notebook ? "Notebook" : "PC",
    cpuBrand: "",
    cpuModel: "",
    cpuGeneration: "",
    cpuSpeed: null,
    ramType: "",
    ramGb: null,
    disks: [],
    graphicsType: "",
    graphicsModel: "",
    motherboard: "",
    powerSupply: "",
    operatingSystem: "",
    accessories: "",
    observations: "",
  };
}
export function publicSpecs(e: Equipment) {
  return [
    e.model,
    [e.cpuBrand, e.cpuModel, e.cpuGeneration, e.cpuSpeed && e.cpuSpeed + " GHz"]
      .filter(Boolean)
      .join(" "),
    e.ramGb && [e.ramGb + " GB", e.ramType, "RAM"].filter(Boolean).join(" "),
    ...e.disks.map((d) => d.type + " " + d.capacity + " " + d.unit),
    [e.graphicsType, e.graphicsModel].filter(Boolean).join(" · "),
    e.motherboard,
    e.powerSupply,
    e.operatingSystem,
    e.accessories,
  ]
    .filter(Boolean)
    .join(" · ");
}
export const isComputer = (category: string) =>
  category === "Notebooks" || category === "PCs de escritorio";
