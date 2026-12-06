import { useCallback, useSyncExternalStore } from "react";
import type { CartLine, Product } from "../../shared/contracts";
const event = "nexo-cart-update";
function listen(fn: () => void) {
  window.addEventListener(event, fn);
  window.addEventListener("storage", fn);
  return () => {
    window.removeEventListener(event, fn);
    window.removeEventListener("storage", fn);
  };
}
export function usePanelCart(
  memberId: string | undefined,
  products: Product[],
  message: (s: string) => void,
) {
  const key = "nexo-cart:" + memberId;
  const read = useCallback(() => {
    try {
      return localStorage.getItem(key) ?? "[]";
    } catch {
      return "[]";
    }
  }, [key]);
  const raw = useSyncExternalStore(listen, read, () => "[]");
  let cart: CartLine[] = [];
  try {
    const data: unknown = JSON.parse(raw);
    if (Array.isArray(data))
      cart = data.filter(
        (i) =>
          i &&
          typeof i.productId === "string" &&
          Number.isSafeInteger(i.quantity) &&
          i.quantity > 0,
      );
  } catch {}
  const save = (lines: CartLine[]) => {
    try {
      localStorage.setItem(key, JSON.stringify(lines));
      window.dispatchEvent(new Event(event));
    } catch {
      message("El navegador no permite guardar el carrito.");
    }
  };
  const changeCart = (id: string, n: number) => {
    const product = products.find((p) => p.id === id);
    if (
      n > 0 &&
      (!product || product.status !== "available" || n > product.quantity)
    ) {
      message("La cantidad supera el stock disponible.");
      return;
    }
    const lines = cart.filter((l) => l.productId !== id);
    if (n > 0) lines.push({ productId: id, quantity: n });
    save(lines);
  };
  return { cart, changeCart, clearCart: () => save([]) };
}
