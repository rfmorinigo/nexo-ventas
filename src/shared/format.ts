export const money = (cents: number) =>
  new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(cents / 100);
export const date = (s: string) =>
  new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "short",
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(new Date(s));
export const datetime = (s: string) =>
  new Intl.DateTimeFormat("es-AR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(new Date(s));
export const statusLabel = (p: { status: string; quantity: number }) =>
  p.status === "archived"
    ? "Archivado"
    : p.status === "service"
      ? "En revisión"
      : p.quantity === 0
        ? "Sin stock"
        : "Disponible";
