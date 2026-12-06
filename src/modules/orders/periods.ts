export function periodStarts(at = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(at);
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  const localMidnight = new Date(
    `${get("year")}-${get("month")}-${get("day")}T00:00:00-03:00`,
  );
  const day = new Date(localMidnight.getTime() - 3 * 3600000).getUTCDay();
  return {
    week: new Date(
      localMidnight.getTime() - ((day + 6) % 7) * 86400000,
    ).toISOString(),
    month: new Date(
      `${get("year")}-${get("month")}-01T00:00:00-03:00`,
    ).toISOString(),
  };
}
