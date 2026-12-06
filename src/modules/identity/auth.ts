const env = process.env;
import { database, rows, id, now } from "../../infrastructure/database";
import { assert } from "../../shared/errors";
import type { Actor } from "../../shared/contracts";
const encoder = new TextEncoder();
const hex = (buffer: ArrayBuffer) =>
  [...new Uint8Array(buffer)]
    .map((n) => n.toString(16).padStart(2, "0"))
    .join("");
const random = () => hex(crypto.getRandomValues(new Uint8Array(32)).buffer);
const digest = async (s: string) =>
  hex(await crypto.subtle.digest("SHA-256", encoder.encode(s)));
export function username(value: unknown) {
  assert(typeof value === "string", "Completá el usuario.");
  const v = value.trim().toLowerCase();
  assert(
    /^[a-z0-9][a-z0-9._@+-]{2,149}$/.test(v),
    "Usuario: entre 3 y 150 caracteres, sin espacios ni acentos.",
  );
  return v;
}
export function validatePassword(value: unknown): asserts value is string {
  assert(
    typeof value === "string" && value.length >= 12 && value.length <= 128,
    "La contraseña debe tener entre 12 y 128 caracteres.",
  );
}
async function hashPassword(password: string, salt: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  return hex(
    await crypto.subtle.deriveBits(
      {
        name: "PBKDF2",
        salt: encoder.encode(salt),
        iterations: 100000,
        hash: "SHA-256",
      },
      key,
      256,
    ),
  );
}
function equal(a: string, b: string) {
  let difference = a.length ^ b.length;
  for (let n = 0; n < Math.max(a.length, b.length); n++)
    difference |= (a.charCodeAt(n) || 0) ^ (b.charCodeAt(n) || 0);
  return difference === 0;
}
export async function credentialStatement(
  memberId: string,
  password: unknown,
  temporary = true,
) {
  validatePassword(password);
  const salt = random(),
    passwordHash = await hashPassword(password, salt);
  return database()
    .prepare(
      "INSERT INTO credentials (member_id,password_hash,salt,must_change_password) VALUES (?,?,?,?)",
    )
    .bind(memberId, passwordHash, salt, temporary);
}
const cookieName = "nexo_session";
const sessionToken = (req: Request) =>
  req.headers
    .get("cookie")
    ?.split(";")
    .map((v) => v.trim())
    .find((v) => v.startsWith(cookieName + "="))
    ?.slice(cookieName.length + 1);
const cookie = (req: Request, token: string, age: number) =>
  `${cookieName}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${new URL(req.url).protocol === "https:" ? "; Secure" : ""}`;
async function createSession(req: Request, memberId: string) {
  const token = random(),
    expiresAt = new Date(Date.now() + 8 * 3600000).toISOString();
  await database().batch([
    database().prepare("DELETE FROM sessions WHERE expires_at < ?").bind(now()),
    database()
      .prepare(
        "INSERT INTO sessions (token_hash,member_id,expires_at) VALUES (?,?,?)",
      )
      .bind(await digest(token), memberId, expiresAt),
  ]);
  return cookie(req, token, 8 * 3600);
}
export async function sessionActor(req: Request): Promise<Actor | null> {
  const token = sessionToken(req);
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  return (
    (
      await rows<Actor>(
        `SELECT m.id AS member_id, COALESCE(m.user_id,m.id) AS user_id, m.email,m.name,m.role,c.must_change_password FROM sessions s JOIN members m ON m.id=s.member_id JOIN credentials c ON c.member_id=m.id LEFT JOIN reseller_profiles rp ON rp.member_id=m.id WHERE NOT COALESCE(rp.suspended,false) AND s.token_hash=? AND s.expires_at>?`,
        await digest(token),
        now(),
      )
    )[0] ?? null
  );
}
export async function rateLimit(key: string, maximum = 10) {
  const at = now(),
    expires = new Date(Date.now() + 15 * 60000).toISOString();
  const r = await database()
    .prepare(
      "INSERT INTO login_attempts (key,attempts,expires_at) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN login_attempts.expires_at<=? THEN 1 ELSE login_attempts.attempts+1 END,expires_at=CASE WHEN login_attempts.expires_at<=? THEN excluded.expires_at ELSE login_attempts.expires_at END RETURNING attempts",
    )
    .bind(await digest(key), expires, at, at)
    .first<{ attempts: number }>();
  assert(
    r && r.attempts <= maximum,
    "Demasiados intentos. Esperá 15 minutos y volvé a intentar.",
    429,
  );
}
export async function authAction(
  req: Request,
  action: string,
  input: Record<string, unknown>,
): Promise<Response> {
  const json = (data: unknown, setCookie?: string) =>
    Response.json(data, {
      headers: {
        "Cache-Control": "no-store",
        ...(setCookie ? { "Set-Cookie": setCookie } : {}),
      },
    });
  if (action === "setup") {
    await rateLimit("admin-setup");
    assert(
      env.NEXO_SETUP_TOKEN &&
        typeof input.token === "string" &&
        equal(input.token, env.NEXO_SETUP_TOKEN),
      "Código de configuración inválido.",
      403,
    );
    assert(
      !(await database()
        .prepare(
          "SELECT c.member_id FROM credentials c JOIN members m ON m.id=c.member_id WHERE m.role='admin'",
        )
        .first()),
      "El administrador ya está configurado.",
      409,
    );
    const handle = username(input.username);
    validatePassword(input.password);
    const admin = await database()
      .prepare("SELECT id FROM members WHERE role='admin'")
      .first<{ id: string }>();
    const key = admin?.id ?? id();
    await database().batch([
      admin
        ? database()
            .prepare(
              "UPDATE members SET email=?, name='Administrador' WHERE id=?",
            )
            .bind(handle, key)
        : database()
            .prepare(
              "INSERT INTO members (id,user_id,email,name,role,owner_slot,created_at) VALUES (?,?,?,'Administrador','admin',NULL,?)",
            )
            .bind(key, key, handle, now()),
      await credentialStatement(key, input.password, input.temporary === true),
      database()
        .prepare(
          "INSERT INTO members (id,user_id,email,name,role,owner_slot,created_at) VALUES ('test-reseller','nexo-test-reseller','revendedor.prueba@example.invalid','Revendedor de prueba','reseller',NULL,?) ON CONFLICT DO NOTHING",
        )
        .bind(now()),
    ]);
    return json({ ok: true }, await createSession(req, key));
  }
  if (action === "login") {
    const handle = username(input.username);
    await rateLimit("login:" + handle);
    assert(
      typeof input.password === "string" && input.password.length <= 128,
      "Usuario o contraseña incorrectos.",
      401,
    );
    const record = (
      await rows<{ id: string; passwordHash: string; salt: string }>(
        "SELECT m.id,c.password_hash,c.salt FROM members m JOIN credentials c ON c.member_id=m.id LEFT JOIN reseller_profiles rp ON rp.member_id=m.id WHERE m.email=? AND NOT COALESCE(rp.suspended,false)",
        handle,
      )
    )[0];
    const candidate = await hashPassword(
      input.password,
      record?.salt ??
        "0000000000000000000000000000000000000000000000000000000000000000",
    );
    assert(
      record && equal(record.passwordHash, candidate),
      "Usuario o contraseña incorrectos.",
      401,
    );
    await database()
      .prepare("DELETE FROM login_attempts WHERE key=?")
      .bind(await digest("login:" + handle))
      .run();
    return json({ ok: true }, await createSession(req, record.id));
  }
  const actor = await sessionActor(req);
  assert(actor, "Ingresá con tu cuenta de Nexo.", 401);
  if (action === "logout") {
    await database()
      .prepare("DELETE FROM sessions WHERE token_hash=?")
      .bind(await digest(sessionToken(req)!))
      .run();
    return json({ ok: true }, cookie(req, "", 0));
  }
  if (action === "password") {
    validatePassword(input.password);
    assert(
      typeof input.currentPassword === "string" &&
        input.currentPassword.length <= 128,
      "Completá tu contraseña actual.",
    );
    const c = await database()
      .prepare("SELECT password_hash,salt FROM credentials WHERE member_id=?")
      .bind(actor.memberId)
      .first<{ password_hash: string; salt: string }>();
    await rateLimit("password:" + actor.memberId);
    assert(
      c &&
        equal(
          c.password_hash,
          await hashPassword(input.currentPassword, c.salt),
        ),
      "Contraseña actual incorrecta.",
      403,
    );
    assert(
      input.password !== input.currentPassword,
      "Elegí una contraseña distinta a la actual.",
    );
    const salt = random();
    await database().batch([
      database()
        .prepare(
          "UPDATE credentials SET password_hash=?,salt=?,must_change_password=false WHERE member_id=?",
        )
        .bind(await hashPassword(input.password, salt), salt, actor.memberId),
      database()
        .prepare("DELETE FROM sessions WHERE member_id=?")
        .bind(actor.memberId),
    ]);
    return json({ ok: true }, await createSession(req, actor.memberId));
  }
  assert(false, "Acción de acceso inexistente.", 404);
}
