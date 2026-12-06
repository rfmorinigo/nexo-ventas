let testView = false;
export const setTestView = (value: boolean) => {
  testView = value;
};
export async function request<T = unknown>(
  path: string,
  method = "GET",
  data?: unknown,
): Promise<T> {
  const response = await fetch(`/api/${path}`, {
    method,
    headers: {
      ...(method === "GET" ? {} : { "Content-Type": "application/json" }),
      ...(testView ? { "x-nexo-view": "reseller" } : {}),
    },
    ...(method === "GET" ? {} : { body: JSON.stringify(data ?? {}) }),
  });
  const body = (await response.json()) as { error?: string };
  if (!response.ok)
    throw new Error(body.error ?? "No se pudo completar la operación.");
  return body as T;
}
