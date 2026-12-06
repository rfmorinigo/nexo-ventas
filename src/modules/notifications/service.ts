import { database, rows, id, now } from "../../infrastructure/database";
import type { Actor, SaleNotification } from "../../shared/contracts";
import { assert } from "../../shared/errors";
export async function listNotifications(actor: Actor) {
  const items = await rows<SaleNotification>(
    "SELECT n.*, r.id IS NOT NULL AS read FROM notifications n LEFT JOIN notification_reads r ON r.notification_id=n.id AND r.member_id=? WHERE (n.recipient_member_id=? OR (n.recipient_member_id IS NULL AND ?!='reseller')) ORDER BY read ASC,n.created_at DESC,n.id DESC LIMIT 50",
    actor.memberId,
    actor.memberId,
    actor.role,
  );
  const unread = await database()
    .prepare(
      "SELECT COUNT(*) AS count FROM notifications n WHERE (n.recipient_member_id=? OR (n.recipient_member_id IS NULL AND ?!='reseller')) AND NOT EXISTS (SELECT 1 FROM notification_reads r WHERE r.notification_id=n.id AND r.member_id=?)",
    )
    .bind(actor.memberId, actor.role, actor.memberId)
    .first<{ count: number }>();
  return { items, unread: unread?.count ?? 0 };
}
export async function readNotification(actor: Actor, notificationId: string) {
  assert(
    await database()
      .prepare(
        "SELECT id FROM notifications WHERE id=? AND (recipient_member_id=? OR (recipient_member_id IS NULL AND ?!='reseller'))",
      )
      .bind(notificationId, actor.memberId, actor.role)
      .first(),
    "Notificación inexistente.",
    404,
  );
  await database()
    .prepare(
      "INSERT INTO notification_reads (id,notification_id,member_id,created_at) VALUES (?,?,?,?) ON CONFLICT DO NOTHING",
    )
    .bind(id(), notificationId, actor.memberId, now())
    .run();
}
