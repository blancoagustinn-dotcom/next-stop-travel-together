# Next Stop Travel Together — Planner & Métricas

Plataforma de contenido para el emprendimiento familiar **Next Stop Travel Together**.
Reemplaza el Word mensual de planificación de redes por una herramienta propia, con
**backend real y acceso compartido** entre los dos usuarios (Agus y su hermano).

Es **una sola app** con dos módulos, tal como plantea el PRD:

| Módulo | Qué hace |
| --- | --- |
| 🗓️ **Planner** (Fase 1) | Planificación mensual de reels: CRUD de piezas, tablero por semana, filtros, indicadores de progreso e historial de cambios. |
| 📊 **Métricas** (Fase 2) | Importa los exports de Meta/TikTok (CSV/XLSX), los cruza con el planner y genera un **informe mensual con recomendaciones** usando la API de Claude. |

Ambos usuarios comparten la misma base de datos y ven exactamente los mismos datos.

---

## 🧱 Stack

- **Next.js 14** (App Router) + **React** + **Tailwind CSS**
- **Supabase** — Postgres (persistencia) + Auth (login de los 2 usuarios)
- **API de Anthropic (Claude)** — redacta el análisis del informe
- **papaparse** + **xlsx (SheetJS)** — leen los exports de métricas
- Deploy en **Vercel** (tier gratuito)

Todo pensado para el **tier gratuito**: no requiere infraestructura compleja.

---

## 🚀 Puesta en marcha (paso a paso)

> No hace falta saber programar. Seguí el orden. Toma ~20 minutos la primera vez.

### 1) Crear la base de datos en Supabase

1. Entrá a [supabase.com](https://supabase.com) → **New project** (elegí el plan Free).
2. Cuando termine de crearse, andá a **SQL Editor → New query**.
3. Copiá y pegá **todo** el contenido de [`supabase/schema.sql`](supabase/schema.sql) y ejecutá (**Run**).
4. (Opcional, recomendado) Repetí con [`supabase/seed.sql`](supabase/seed.sql) para cargar
   datos de ejemplo de Julio 2026 y ver todo funcionando.

### 2) Crear los 2 usuarios

En Supabase: **Authentication → Users → Add user → Create new user**.
Creá los dos accesos (podés usar cualquier email, no manda mail de confirmación si
marcás *Auto Confirm User*):

- `agus@next.travel` (o el email real de Agus) + una contraseña
- `hermano@next.travel` (o el email real del hermano) + una contraseña

> Si en el seed querés que los datos figuren como creados por estos usuarios, usá esos
> mismos emails. No es obligatorio.

### 3) Conseguir las claves

En Supabase: **Project Settings → API**. Vas a necesitar:

- **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
- **anon public** → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- **service_role** (secreta) → `SUPABASE_SERVICE_ROLE_KEY`

Y en [console.anthropic.com](https://console.anthropic.com) → **API Keys**:

- Una API key → `ANTHROPIC_API_KEY`
  *(Si no la ponés, la app igual genera el informe con un texto de reserva sin IA.)*

### 4) Desplegar en Vercel (para que entre tu familia)

1. Subí este repo a GitHub (ver [Publicar el repo](#-publicar-el-repo-en-github)).
2. Entrá a [vercel.com](https://vercel.com) → **Add New… → Project** → importá el repo.
3. En **Environment Variables**, cargá las 5 variables del punto 3
   (mirá [`.env.example`](.env.example) para los nombres exactos).
4. **Deploy**. Vercel compila la app y te da una URL pública
   (ej. `https://next-stop-travel.vercel.app`).
5. Pasale esa URL a tu familia. Entran con el email y contraseña del punto 2. ✅

> El **repo puede ser público** sin problema: las claves NO están en el código, van en
> las variables de entorno de Vercel. El archivo `.env.local` está ignorado por git.

---

## 💻 Correr en tu computadora (opcional)

Sólo si querés desarrollar localmente. Necesitás **Node.js 18+**.

```bash
npm install
cp .env.example .env.local   # y completá tus valores reales
npm run dev
```

Abrí http://localhost:3000

---

## 📖 Cómo se usa

### Planner
- Elegí el mes arriba a la derecha (o creá uno nuevo con **+ Mes**, con opción de
  duplicar la estructura del mes anterior).
- **+ Nueva pieza** abre el formulario con todos los campos (título, categoría, hook,
  guion, CTAs, estado, publicado en IG/TikTok, notas…).
- El tablero agrupa por semana. Tocá una fila para **expandir** y ver el guion completo.
- Filtrá por categoría, estado, red pendiente de publicar o buscá por texto.
- Los indicadores de arriba muestran total / publicadas / en proceso / sin empezar.
- Cada pieza guarda **quién la creó y quién la editó último** (historial básico).

### Métricas
1. **Cargar métricas**: elegí plataforma (Instagram/TikTok), subí el CSV/XLSX exportado
   de Meta Business Suite (o TikTok) y apretá **Importar**. La app matchea cada fila con
   la pieza del planner por fecha + título.
   *(Hay un CSV de ejemplo en [`docs/ejemplo-metricas-instagram.csv`](docs/ejemplo-metricas-instagram.csv).)*
2. **Generar informe**: calcula los números en el servidor (rankings por categoría y por
   día, mejores/peores piezas, tasa de interacción) y Claude redacta el análisis con
   3-5 recomendaciones accionables.
3. **Exportar PDF**: botón que abre el diálogo de impresión del navegador (Guardar como PDF).
4. Si hay informe del mes anterior, se muestra la **comparación mes a mes**.

---

## 🐙 Publicar el repo en GitHub

Este proyecto ya está inicializado como repo git local. Para publicarlo:

1. Creá un repo **público** vacío en [github.com/new](https://github.com/new)
   (sin README, sin .gitignore — este proyecto ya los trae).
2. En una terminal, dentro de la carpeta del proyecto:

   ```bash
   git remote add origin https://github.com/TU-USUARIO/TU-REPO.git
   git branch -M main
   git push -u origin main
   ```

> ⚠️ **Nunca** subas tu archivo `.env.local` ni las claves. Ya están protegidas por
> `.gitignore`. Las claves reales van sólo en Vercel.

---

## 🔐 Seguridad

- Las tablas usan **Row Level Security**: sólo usuarios autenticados leen/escriben, y
  ambos comparten toda la data (no multi-tenant), como pide el PRD.
- La `service_role` key y la `ANTHROPIC_API_KEY` sólo se usan en el servidor, nunca en
  el navegador.
- No hay registro público: los usuarios se crean a mano en Supabase.

---

## 🗺️ Fuera de alcance (Fase 3, futuro)

Conexión automática vía API a Instagram Graph / TikTok Business, notificaciones de
publicación y generación de guiones con IA dentro del planner. Hoy el import es manual.

---

## 📁 Estructura del proyecto

```
supabase/
  schema.sql        Tablas, enums y RLS
  seed.sql          Datos de ejemplo (Julio 2026)
src/
  app/
    login/          Pantalla de login
    (app)/
      planner/      Módulo Planner (Fase 1)
      metrics/      Módulo Métricas (Fase 2)
    api/            Endpoints (reels, months, metrics, report)
  components/       UI (planner, metrics, nav, badges)
  lib/
    analysis.ts     Cálculos determinísticos de métricas
    anthropic.ts    Narrativa del informe (Claude) + fallback
    csv.ts          Importador tolerante de CSV/XLSX
    supabase/       Clientes de Supabase (browser/server/middleware)
docs/               CSV de ejemplo para probar el importador
```
