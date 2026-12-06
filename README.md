# Nexo

Gestión de inventario y ventas de computadoras con un catálogo público y paneles para administradores, dueños y revendedores. El proyecto usa Next.js y TypeScript.

## Probar en Windows

Instalá Node.js 22.13 o posterior. Extraé el ZIP completo y abrí una terminal en la carpeta Nexo que contiene package.json. En PowerShell ejecutá estos dos comandos.

```powershell
npm.cmd ci
npm.cmd run demo
```

Abrí http://localhost:5173 para la tienda o http://localhost:5173/login para el panel. La terminal muestra una contraseña distinta por cuenta. También las encontrás en `.nexo/demo/accesos.json`. En Linux o macOS usá `npm` en lugar de `npm.cmd`. Para detener el servidor, presioná Ctrl+C. Para volver, ejecutá el mismo comando de demo. La primera instalación descarga dependencias.

| Usuario de muestra | Qué podés probar |
|---|---|
| admin.demo | Reglas comerciales, altas de dueños, inventario y administración |
| dueno.demo | Alta, edición, suspensión y restablecimiento de acceso de revendedores, inventario, ventas y rendimiento |
| revendedor.demo | Catálogo, solicitudes y seguimiento de ventas y comisiones propias |

Desde Inventario, abrí la ficha del escritorio Ryzen para ver un SSD y un HDD de distinta capacidad. Editá una computadora para cambiar procesador, tipo y capacidad de RAM, discos o tarjeta gráfica. Las unidades físicas de un mismo modelo tienen identificación, condición, costo, ubicación y estado propios. La confirmación reserva stock, la entrega registra la salida y la recepción de una devolución envía la unidad serializada a revisión.

En el inicio del panel de dueño, elegí semana, mes o histórico. La facturación cuenta ventas cobradas y entregadas y excluye devoluciones abiertas o aceptadas. El margen bruto usa costos registrados al vender, antes de comisiones. Las unidades sin costo aparecen por separado. En Equipo podés consultar el rendimiento por revendedor.

## Inventario propio

Detené la demo. Ejecutá `npm.cmd run setup:local` y después `npm.cmd run dev`. Entrá en http://localhost:5173/login?setup=1 e ingresá el código que imprimió el primer comando para crear tu administrador. En los siguientes inicios alcanza con `npm.cmd run dev`.

La demo guarda PostgreSQL embebido (PGlite) en `.nexo/demo/postgres`. El inventario propio utiliza `.nexo/postgres`. Ambos se conservan al cerrar. Para respaldarlos, detené el proceso y copiá la carpeta `.nexo` a un lugar privado. Cada instalación local se usa con un solo proceso servidor.

## Estructura

| Carpeta | Responsabilidad |
|---|---|
| app | Páginas de Next y entrada HTTP de la API |
| src/ui | Vistas, formularios, navegación y estilos |
| src/modules | Inventario, identidad, pedidos, comercio e indicadores |
| src/shared | Tipos de dominio, formatos y contratos |
| src/infrastructure | Conexión PostgreSQL y transacciones |
| supabase/migrations | Esquema PostgreSQL nuevo y reglas de stock |
| tests y scripts | Pruebas, preparación local y datos de muestra |

Para verificar el código ejecutá `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:integration` y `npm run build`. Los archivos de drizzle y las pruebas Python documentan el esquema SQLite anterior. El servidor actual utiliza las migraciones PostgreSQL.

## Conectar el backend con Supabase

El navegador llama a la API de Next.js. Esta API valida la sesión de Nexo y el rol antes de operar sobre el esquema privado `nexo` de PostgreSQL. El acceso inicial y los usuarios continúan bajo la autenticación de Nexo. Supabase aloja la base y el servidor Next se ejecuta por separado.

1. Elegí un proyecto de desarrollo de Supabase. En **Connect** copiá la URI PostgreSQL y completá la contraseña con codificación URL cuando contenga caracteres especiales. En una PC que usa IPv4, elegí **Session pooler**. Para un servidor persistente con IPv6 podés usar la conexión directa. Para un despliegue serverless podés usar **Transaction pooler** para la aplicación y una URI directa o de sesión separada para las migraciones.
2. En la raíz de Nexo creá `.env.local` y guardá la URI como `DATABASE_URL`. Opcionalmente definí `MIGRATION_DATABASE_URL` para ejecutar los cambios de esquema con otra conexión al mismo proyecto. Las conexiones externas usan TLS con validación de certificado. Si el certificado del proyecto requiere una autoridad adicional, descargá el certificado CA del panel de Supabase y configurá `NODE_EXTRA_CA_CERTS` con la ruta al archivo antes de iniciar Node.
3. Para habilitar la primera alta, generá un código con `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` y guardalo como `NEXO_SETUP_TOKEN` en el mismo archivo. Conservá las credenciales solo en el entorno del servidor. En el hosting configurá también `PUBLIC_ORIGIN` con el origen HTTPS del sitio.
4. Desde PowerShell ejecutá los comandos de abajo dentro de Nexo. Abrí http://localhost:5173/login?setup=1 y creá tu administrador con el código. Desde **Equipo** podés dar de alta al dueño y probar la administración de revendedores. Luego podés retirar el token y reiniciar.

```powershell
npm.cmd ci
npm.cmd run db:migrate
npm.cmd run db:check
npm.cmd run dev
```

`db:migrate` usa una transacción, registra el contenido de los archivos aplicados y evita duplicar migraciones. Si detecta un esquema Nexo preexistente sin historial, se detiene antes de escribir. `db:check` es de solo lectura y usa la conexión de la aplicación. Mantené el esquema `nexo` fuera de los esquemas expuestos por la Data API. Los roles públicos de Supabase deben carecer de acceso a ese esquema. La demo local sigue disponible con `npm run demo` y tiene datos independientes.

Para publicar el servidor Next.js, configurá los secretos en tu hosting y ejecutá `npm run build` y `npm start`. Configurá la base antes de arrancar la aplicación. Las cuentas de demostración se crean únicamente en la demo local.

### Publicar en Vercel

Importá el repositorio `rfmorinigo/nexo-ventas` con el preset **Next.js**, la raíz del repositorio y Node.js 24. En **Environment Variables**, configurá `DATABASE_URL` para Production con la URI de **Transaction pooler** que figura en **Connect** del proyecto Supabase Nexo en São Paulo. Reemplazá el marcador de contraseña por la de PostgreSQL codificada para una URI. La contraseña de un usuario del panel de Nexo sirve únicamente para ingresar a la aplicación.

Definí `PUBLIC_ORIGIN` con la URL HTTPS definitiva del sitio, sin barra final. Si querés crear el administrador inicial, configurá también `NEXO_SETUP_TOKEN`. Para probar la cuenta de un dueño ya creado, alcanza con abrir `/login`. En Vercel, los cambios de variables requieren un nuevo deployment. Si activás previews, usá para ellas una base de desarrollo separada. Las migraciones se ejecutan una sola vez por versión, fuera del build. Podés comprobar el estado desde un entorno que tenga configurada la misma conexión con `npm run db:check`.
