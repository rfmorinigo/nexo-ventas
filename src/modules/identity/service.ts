import { credentialStatement, username } from "./auth";
import { database, rows, id, now } from "../../infrastructure/database";
import { assert } from "../../shared/errors";
import type { Actor, Member } from "../../shared/contracts";
export function owner(actor: Actor) {
  assert(
    actor.role === "owner" || actor.role === "admin",
    "Solo los dueños pueden realizar esta acción.",
    403,
  );
}
export const listMembers = () =>
  rows<Member>(
    "SELECT m.*, COALESCE(p.suspended,false) AS suspended,COALESCE(p.wholesale_approved,false) AS wholesale_approved, EXISTS(SELECT 1 FROM credentials c WHERE c.member_id=m.id) AS has_password FROM members m LEFT JOIN reseller_profiles p ON p.member_id=m.id ORDER BY owner_slot DESC, created_at",
  );
export async function addMember(actor: Actor, value: unknown) {
  owner(actor);
  assert(value && typeof value === "object", "Usuario inválido.");
  const v = value as Record<string, unknown>;
  assert(
    typeof v.name === "string" &&
      v.name.trim().length > 0 &&
      v.name.length <= 80,
    "Completá el nombre.",
  );
  assert(typeof v.email === "string", "Usuario inválido.");
  assert(v.role === "owner" || v.role === "reseller", "Rol inválido.");
  assert(
    v.role !== "owner" || actor.role === "admin",
    "Solo el administrador puede agregar dueños.",
    403,
  );
  const handle = username(v.email);
  const key = id();
  const credential = await credentialStatement(key, v.password);
  const members = await listMembers();
  const slot =
    v.role === "owner"
      ? ([1, 2].find((s) => !members.some((m) => m.ownerSlot === s)) ?? null)
      : null;
  assert(
    v.role !== "owner" || slot !== null,
    "Ya hay dos dueños en el equipo.",
    409,
  );
  await database().batch([
    database()
      .prepare(
        "INSERT INTO members (id,user_id,email,name,role,owner_slot,created_at) VALUES (?,?,?,?,?,?,?)",
      )
      .bind(key, key, handle, v.name.trim(), v.role, slot, now()),
    credential,
  ]);
}
export async function removeMember(actor: Actor, memberId: string) {
  owner(actor);
  const member = (
    await rows<Member>("SELECT * FROM members WHERE id=?", memberId)
  )[0];
  assert(member, "Usuario inexistente.", 404);
  assert(member.role !== "admin", "No se puede quitar al administrador.", 403);
  assert(
    member.role !== "owner" || actor.role === "admin",
    "Solo el administrador puede quitar dueños.",
    403,
  );
  assert(
    member.id !== "test-reseller",
    "La cuenta de prueba se administra desde el selector de rol.",
  );
  assert(member.userId !== actor.userId, "No podés quitarte tu propio acceso.");
  await database().batch([
    database().prepare("DELETE FROM sessions WHERE member_id=?").bind(memberId),
    database()
      .prepare("DELETE FROM credentials WHERE member_id=?")
      .bind(memberId),
    database().prepare("DELETE FROM members WHERE id=?").bind(memberId),
  ]);
}

export const testResellerActor: Actor = {
  userId: "nexo-test-reseller",
  memberId: "test-reseller",
  email: "revendedor.prueba@example.invalid",
  name: "Revendedor de prueba",
  role: "reseller",
};

export async function resetMemberPassword(
  actor: Actor,
  memberId: string,
  input: unknown,
) {
  owner(actor);
  const member = (
    await rows<Member>("SELECT * FROM members WHERE id=?", memberId)
  )[0];
  assert(member && member.id !== "test-reseller", "Usuario inexistente.", 404);
  assert(
    member.role !== "admin" &&
      (member.role === "reseller" || actor.role === "admin"),
    "No tenés permiso para cambiar esta contraseña.",
    403,
  );
  assert(input && typeof input === "object", "Contraseña inválida.");
  const credential = await credentialStatement(
    memberId,
    (input as { password: unknown }).password,
  );
  await database().batch([
    database().prepare("DELETE FROM sessions WHERE member_id=?").bind(memberId),
    database()
      .prepare("DELETE FROM credentials WHERE member_id=?")
      .bind(memberId),
    credential,
  ]);
}

export async function editReseller(
  actor: Actor,
  memberId: string,
  input: unknown,
) {
  owner(actor);
  assert(input && typeof input === "object", "Usuario inválido.");
  const value = input as Record<string, unknown>;
  assert(
    value.role === undefined,
    "El rol no se modifica al editar un revendedor.",
    403,
  );
  const member = (
    await rows<Member>("SELECT * FROM members WHERE id=?", memberId)
  )[0];
  assert(
    member && member.role === "reseller" && member.id !== "test-reseller",
    "Solo se pueden editar revendedores reales.",
    403,
  );
  assert(
    typeof value.name === "string" &&
      value.name.trim().length > 0 &&
      value.name.trim().length <= 80,
    "Completá el nombre (máximo 80 caracteres).",
  );
  const handle = username(value.email);
  assert(
    typeof value.suspended === "boolean" &&
      typeof value.wholesaleApproved === "boolean",
    "Permisos comerciales inválidos.",
  );
  await database().batch([
    database()
      .prepare(
        "UPDATE members SET name=?,email=? WHERE id=? AND role='reseller'",
      )
      .bind(value.name.trim(), handle, memberId),
    database()
      .prepare(
        "INSERT INTO reseller_profiles (member_id,wholesale_approved,suspended) VALUES (?,?,?) ON CONFLICT(member_id) DO UPDATE SET wholesale_approved=excluded.wholesale_approved,suspended=excluded.suspended",
      )
      .bind(memberId, value.wholesaleApproved, value.suspended),
    ...(value.suspended
      ? [
          database()
            .prepare("DELETE FROM sessions WHERE member_id=?")
            .bind(memberId),
        ]
      : []),
    database()
      .prepare(
        "INSERT INTO activity (id,actor_id,actor_name,action,entity_id,detail,created_at) VALUES (?,?,?,?,?,?,?)",
      )
      .bind(
        id(),
        actor.userId,
        actor.name,
        "Revendedor actualizado",
        memberId,
        value.name.trim(),
        now(),
      ),
  ]);
}
