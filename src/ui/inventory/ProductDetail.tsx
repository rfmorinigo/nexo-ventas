import { Plus } from "lucide-react";
import type { Product, CartLine } from "../../shared/contracts";
import { money, statusLabel } from "../../shared/format";
import { Modal, Hardware, Badge } from "../components/Primitives";
import UnitDetail from "./UnitDetail";
export default function ProductDetail({
  detail,
  isOwner,
  canShop,
  cart,
  changeCart,
  setToast,
  onClose,
  onEdit,
}: {
  detail: Product;
  isOwner: boolean;
  canShop: boolean;
  cart: CartLine[];
  changeCart: (id: string, n: number) => void;
  setToast: (m: string) => void;
  onClose: () => void;
  onEdit: (p: Product) => void;
}) {
  return (
    <Modal
      title="Detalle del producto"
      subtitle={`${detail.sku} · ${detail.category}`}
      onClose={onClose}
    >
      <div className="detail-body">
        <Hardware category={detail.category} large />
        <Badge product={detail} />
        <h2>{detail.name}</h2>
        <p>{detail.specs}</p>
        <dl>
          <div>
            <dt>Condición</dt>
            <dd>{detail.condition}</dd>
          </div>
          <div>
            <dt>Disponibilidad</dt>
            <dd>
              {detail.quantity} unidades · {statusLabel(detail)}
            </dd>
          </div>
          {isOwner && (
            <div>
              <dt>Ubicación</dt>
              <dd>{detail.location}</dd>
            </div>
          )}
          <div>
            <dt>Precio por unidad</dt>
            <dd className="detail-price">{money(detail.priceCents)} ARS</dd>
          </div>
        </dl>
        {isOwner && <UnitDetail product={detail} />}
        {detail.isDemo && (
          <small className="muted">
            Producto de ejemplo · Precio ilustrativo
          </small>
        )}
      </div>
      <footer className="modal-footer">
        {isOwner && (
          <button
            className="btn secondary"
            onClick={() => {
              onEdit(detail);
              onClose();
            }}
          >
            Editar producto
          </button>
        )}
        {canShop && (
          <button
            className="btn primary"
            disabled={
              detail.quantity === 0 ||
              detail.status !== "available" ||
              (cart.find((l) => l.productId === detail.id)?.quantity ?? 0) >=
                detail.quantity
            }
            onClick={() => {
              changeCart(
                detail.id,
                (cart.find((l) => l.productId === detail.id)?.quantity ?? 0) +
                  1,
              );
              onClose();
              setToast("Producto agregado al carrito.");
            }}
          >
            <Plus size={16} />
            Agregar al carrito
          </button>
        )}
      </footer>
    </Modal>
  );
}
