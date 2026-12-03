# EMILYY STORE — Tienda Online & Panel Admin

Proyecto full-stack listo para desarrollo local (con fallback JSON automático si aún no configuraste PostgreSQL) y despliegue en **Vercel** (Frontend + API Serverless) + **Neon / PostgreSQL** (Base de datos con Prisma).

## Estructura del Proyecto

- `src/App.tsx`: Tienda pública (catálogo por artistas y categorías, buscador, carrusel, carrito persistente en `localStorage` con envío y pedido por WhatsApp) + Panel Admin protegido por contraseña.
- `src/api/storeApi.ts`: Cliente tipado para consumir `/api/*`.
- `src/types/store.ts`: Tipados TypeScript compartidos.
- `prisma/schema.prisma` y `prisma/seed.ts`: Esquema PostgreSQL y seed inicial.
- `server/app.ts`, `server/index.ts` y `server/routes/store.ts`: API REST en Express con autenticación (`x-admin-pin`), validación de entradas y manejo de errores.
- `server/data/storeRepository.ts`: Capa de datos dual (usa PostgreSQL/Prisma cuando `DATABASE_URL` está configurada, o fallback local en `server/data/local-db.json` si no hay base conectada).
- `api/index.ts` y `vercel.json`: Entrypoint y configuración de rutas para Vercel.

## Desarrollo Local Rápido

1. Instalar dependencias:
   ```bash
   npm install
   ```
2. Copiar `.env.example` a `.env` y definir tu contraseña en `ADMIN_PIN` (si `DATABASE_URL` está vacía, usa almacenamiento local en JSON):
   ```env
   DATABASE_URL=""
   PORT=3001
   ADMIN_PIN="tu-contrasena-admin"
   ```
3. Iniciar backend (puerto `3001`) y frontend Vite (puerto `5173`) juntos:
   ```bash
   npm run dev:all
   ```
   - Tienda: `http://localhost:5173`
   - API Health: `http://localhost:3001/api/health`
   - Acceso al Panel Admin: botón en el pie de página usando la contraseña configurada en `ADMIN_PIN`.

## Conectar Neon / PostgreSQL

Cuando tengas tu cadena de conexión de Neon:

1. Pegala en `.env` en `DATABASE_URL="postgresql://..."`.
2. Sincronizá el esquema y cargá los datos iniciales:
   ```bash
   npm run db:generate
   npm run db:push
   npm run db:seed
   ```
3. Reiniciá el servidor (`npm run server` o `npm run dev:all`). El Panel Admin mostrará `Base de datos: PostgreSQL`.

## Despliegue en Vercel

1. Subí el repositorio a GitHub/GitLab/Bitbucket e importalo en Vercel (`vercel.json` ya configura `npx prisma generate && npm run build` y el enrutamiento de `/api/*`).
2. Configurá en Vercel las variables de entorno:
   - `DATABASE_URL`: URL de PostgreSQL/Neon (`?sslmode=require`).
   - `ADMIN_PIN`: contraseña segura para tu Panel Admin.
3. Antes o después del primer deploy, ejecutá `npx prisma db push` y `npm run db:seed` apuntando a tu `DATABASE_URL` de producción.
