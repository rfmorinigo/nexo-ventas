# Nexo — reglas del proyecto

- Mantener el monolito modular. Reglas de negocio en `src/modules`, UI en `src/ui`, transporte en `app/api` e infraestructura en `src/infrastructure`.
- Importes persistidos en centavos enteros. Nunca confiar en precios, permisos, usuario o stock enviados por el cliente.
- Autorizar cada operación en el servidor. El modo de prueba solo está disponible para un dueño real.
- El administrador de Nexo se configura una sola vez con `NEXO_SETUP_TOKEN`; no aceptar cabeceras de identidad externa como sesión de Nexo. Preservar el hash de contraseñas, el límite de intentos y la autorización por rol.
- No reemplazar datos compartidos por localStorage; solo se admite para el carrito y preferencias locales.
- Mantener el descuento de stock y la confirmación de pedidos dentro de una única transacción. Conservar la protección de versión optimista.
- No modificar migraciones ya aplicadas. Generar nuevas migraciones para cambios de esquema y mantener triggers de transacciones.
- No guardar secretos, bases locales, archivos de estado, node_modules o builds en Git.
- Interfaz en español argentino, fechas de Buenos Aires, moneda ARS y diseño responsive accesible.
- Verificar cambios de negocio con `npm run typecheck`, `npm test`, `npm run build`, `npm run test:integration`. No agregar pruebas que solo repitan el código de un cambio visual.
- Documentar cambios de alcance y límites reales. Evitar añadir microservicios o capas sin una necesidad concreta.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
