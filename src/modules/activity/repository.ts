import { database, id, now } from "../../infrastructure/database";
import type { Actor, Activity } from "../../shared/contracts";
import { rows } from "../../infrastructure/database";
export function activityStatement(
  actor: Actor,
  action: string,
  entityId: string,
  detail: string,
) {
  return database()
    .prepare(
      "INSERT INTO activity (id,actor_id,actor_name,action,entity_id,detail,created_at) VALUES (?,?,?,?,?,?,?)",
    )
    .bind(id(), actor.userId, actor.name, action, entityId, detail, now());
}
export const listActivity = () =>
  rows<Activity>("SELECT * FROM activity ORDER BY created_at DESC LIMIT 150");
