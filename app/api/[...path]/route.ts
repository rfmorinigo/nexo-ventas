import {
  storefront,
  checkout,
  tracking,
  applyReseller,
  requestReturn,
  publicGuard,
  decideApplication,
  saveRules,
  saveProfile,
  orderAction,
  returnAction,
} from "../../../src/modules/commerce/service";
import { commerceSnapshot } from "../../../src/modules/commerce/repository";
import {
  paymentLink,
  paymentWebhook,
} from "../../../src/modules/commerce/payments";
import { sessionActor, authAction } from "../../../src/modules/identity/auth";
import {
  listNotifications,
  readNotification,
} from "../../../src/modules/notifications/service";
import { resellerPerformance } from "../../../src/modules/orders/performance";
import {
  testResellerActor,
  listMembers,
  addMember,
  removeMember,
  resetMemberPassword,
  editReseller,
} from "../../../src/modules/identity/service";
import { listProducts } from "../../../src/modules/inventory/repository";
import {
  createProduct,
  updateProduct,
  archiveProduct,
} from "../../../src/modules/inventory/service";
import { listOrders } from "../../../src/modules/orders/repository";
import { createOrder, changeOrder } from "../../../src/modules/orders/service";
import { listActivity } from "../../../src/modules/activity/repository";
import { seedDemo, clearDemo } from "../../../src/modules/inventory/demo";
import { AppError, assert } from "../../../src/shared/errors";
import { dashboard } from "../../../src/modules/indicators/service";
import { resellerProduct } from "../../../src/modules/inventory/projections";
import { recentMovements } from "../../../src/modules/inventory/units";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
async function handle(req: Request) {
  try {
    const path = new URL(req.url).pathname.replace(/^\/api\//, "").split("/"),
      method = req.method;
    if (path[0] === "payments" && path[1] === "webhook" && method === "POST")
      return await paymentWebhook(req);
    if (method !== "GET") {
      const origin = req.headers.get("origin");
      const url = new URL(req.url);
      // Next may normalize a loopback request URL to localhost internally.
      const host = req.headers.get("host") ?? url.host;
      const expectedOrigin = process.env.PUBLIC_ORIGIN
        ? new URL(process.env.PUBLIC_ORIGIN).origin
        : url.protocol + "//" + host;
      assert(
        !origin || origin === expectedOrigin,
        "Origen de la solicitud inválido.",
        403,
      );
      assert(
        req.headers.get("content-type")?.includes("application/json"),
        "Se requiere JSON.",
        415,
      );
      assert(
        Number(req.headers.get("content-length") ?? 0) < 64000,
        "Solicitud demasiado grande.",
        413,
      );
    }
    if (path[0] === "storefront" && method === "GET")
      return json(await storefront());
    if (path[0] === "public" && method === "POST") {
      const input = (await req.json()) as Record<string, unknown>;
      assert(input && typeof input === "object", "Formulario inválido.");
      await publicGuard(req, path[1], input);
      if (path[1] === "checkout")
        return json(await checkout(input, await sessionActor(req)), 201);
      if (path[1] === "tracking") return json(await tracking(input));
      if (path[1] === "apply") return json(await applyReseller(input), 201);
      if (path[1] === "returns") return json(await requestReturn(input), 201);
      if (path[1] === "payment") return json(await paymentLink(input));
    }
    if (path[0] === "auth" && method === "POST")
      return await authAction(req, path[1], await req.json());
    const baseActor = await sessionActor(req);
    assert(baseActor, "Ingresá con tu cuenta de Nexo.", 401);
    assert(
      !baseActor.mustChangePassword || method === "GET",
      "Cambiá tu contraseña temporal antes de continuar.",
      403,
    );
    const asReseller = req.headers.get("x-nexo-view") === "reseller";
    if (asReseller)
      assert(
        baseActor.role === "admin",
        "Solo un dueño puede usar la cuenta de prueba.",
        403,
      );
    const actor = asReseller ? testResellerActor : baseActor;
    if (method === "GET" && path[0] === "snapshot") {
      const [products, orders, members, activity, resellerStats, indicators] =
        await Promise.all([
          listProducts(actor.role !== "reseller"),
          listOrders(actor),
          actor.role !== "reseller" ? listMembers() : Promise.resolve([]),
          actor.role !== "reseller" ? listActivity() : Promise.resolve([]),
          actor.role !== "reseller"
            ? resellerPerformance(actor)
            : Promise.resolve([]),
          actor.role !== "reseller"
            ? dashboard(actor)
            : Promise.resolve(undefined),
        ]);
      return json({
        actor,
        products:
          actor.role !== "reseller"
            ? products
            : products
                .filter((p) => p.status === "available" && p.quantity > 0)
                .map(resellerProduct),
        orders,
        members: members.filter(
          (m) => m.role !== "admin" && m.id !== "test-reseller",
        ),
        resellerStats,
        indicators,
        activity,
        demo: false,
        canSwitchRole: baseActor.role === "admin",
      });
    }
    const input: Record<string, unknown> =
      method === "GET" ? {} : ((await req.json()) as Record<string, unknown>);
    if (path[0] === "commerce") {
      if (method === "GET") return json(await commerceSnapshot(actor));
      if (method === "PATCH" && path[1] === "rules") {
        await saveRules(actor, input);
        return json({ ok: true });
      }
      if (method === "PATCH" && path[1] === "profiles" && path[2]) {
        await saveProfile(actor, path[2], input);
        return json({ ok: true });
      }
      if (method === "PATCH" && path[1] === "applications" && path[2]) {
        await decideApplication(actor, path[2], input);
        return json({ ok: true });
      }
      if (method === "PATCH" && path[1] === "orders" && path[2]) {
        await orderAction(actor, path[2], input);
        return json({ ok: true });
      }
      if (method === "PATCH" && path[1] === "returns" && path[2]) {
        await returnAction(actor, path[2], input);
        return json({ ok: true });
      }
    }
    if (path[0] === "notifications") {
      if (method === "GET") return json(await listNotifications(actor));
      if (method === "PATCH" && path[1]) {
        await readNotification(actor, path[1]);
        return json({ ok: true });
      }
    }
    if (path[0] === "products") {
      if (method === "GET" && path[1] && path[2] === "movements")
        return json(await recentMovements(actor, path[1]));
      if (method === "POST" && !path[1])
        return json({ id: await createProduct(actor, input) }, 201);
      if (method === "PUT" && path[1]) {
        await updateProduct(actor, path[1], input);
        return json({ ok: true });
      }
      if (method === "DELETE" && path[1]) {
        await archiveProduct(actor, path[1], input);
        return json({ ok: true });
      }
    }
    if (path[0] === "orders") {
      if (method === "POST" && !path[1])
        return json({ id: await createOrder(actor, input) }, 201);
      if (method === "PATCH" && path[1]) {
        await changeOrder(actor, path[1], input);
        return json({ ok: true });
      }
    }
    if (path[0] === "members") {
      if (method === "PUT" && path[1]) {
        await editReseller(actor, path[1], input);
        return json({ ok: true });
      }
      if (method === "PATCH" && path[1]) {
        await resetMemberPassword(actor, path[1], input);
        return json({ ok: true });
      }
      if (method === "POST") {
        await addMember(actor, input);
        return json({ ok: true }, 201);
      }
      if (method === "DELETE" && path[1]) {
        await removeMember(actor, path[1]);
        return json({ ok: true });
      }
    }
    if (path[0] === "demo") {
      if (method === "POST") {
        await seedDemo(actor);
        return json({ ok: true });
      }
      if (method === "DELETE") {
        await clearDemo(actor);
        return json({ ok: true });
      }
    }
    throw new AppError(404, "Recurso inexistente.");
  } catch (e) {
    if (e instanceof AppError) return json({ error: e.message }, e.status);
    const msg = e instanceof Error ? e.message : String(e);
    if (msg.includes("application_already_decided"))
      return json({ error: "La postulación ya fue procesada." }, 409);
    if (msg.includes("cannot_cancel_paid"))
      return json(
        {
          error:
            "Esta compra ya tiene pago o enlace de cobro: revisala antes de cancelar.",
        },
        409,
      );
    if (msg.includes("insufficient_stock"))
      return json(
        {
          error:
            "No hay stock suficiente o un producto está en revisión. Actualizá el inventario antes de confirmar.",
        },
        409,
      );
    if (msg.includes("invalid_transition"))
      return json({ error: "Esta solicitud ya fue procesada." }, 409);
    if (msg.includes("return_requests.order_id"))
      return json(
        { error: "Esta compra ya tiene una solicitud de devolución." },
        409,
      );
    if (msg.includes("applications.username"))
      return json(
        { error: "Ya hay una postulación pendiente para ese usuario." },
        409,
      );
    if ((e as { code?: string })?.code === "23505") {
      if (msg.includes("units_tag") || msg.includes("units_serial"))
        return json(
          { error: "El código interno o número de serie ya está registrado." },
          409,
        );
      return json({ error: "El código, usuario o solicitud ya existe." }, 409);
    }
    if (msg.includes("UNIQUE constraint"))
      return json(
        {
          error:
            "Ese SKU, email o solicitud ya existe. Actualizá los datos y volvé a intentar.",
        },
        409,
      );
    if (e instanceof SyntaxError) return json({ error: "JSON inválido." }, 400);
    console.error("API failure", msg);
    return json(
      { error: "No se pudo completar la operación. Volvé a intentar." },
      500,
    );
  }
}
export {
  handle as GET,
  handle as POST,
  handle as PUT,
  handle as PATCH,
  handle as DELETE,
};
