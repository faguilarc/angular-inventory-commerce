# Gestión Comercial — Angular POS, Inventory & Commerce

Admin demo built with **Angular 20** (standalone components + signals) and **Angular Material**:
a **point-of-sale cash register**, multi-warehouse inventory with transfers, a sales cart that
decrements stock, an order pipeline, a **role-based access control** layer (login + 13
permissions across 4 roles), a **financial reports module** (Excel exports + sales analytics)
and a **notification center** — the public front-end companion of my ERP work (aiPreswin runs
Angular 18 + Angular Material in production).

> 🔗 **Live demo:** <https://faguilarc.github.io/angular-inventory-commerce/>
>
> 📱 **Installable PWA:** open the demo on Android → *“Add to home screen”*. A service worker
> caches the app shell **and the fonts are self-hosted**, so it opens fully offline after the
> first visit.

## Demo accounts (roles & permissions)

| User | Password | Role | Can see |
|---|---|---|---|
| `admin` | `admin123` | Administrador | Everything |
| `gerente` | `gerente123` | Gerente | All modules except user management |
| `cajero` | `cajero123` | Cajero | POS, sales, orders, dashboard |
| `almacen` | `almacen123` | Almacenista | Inventory + movements, read-only catalog |

Quick-login buttons are on the login screen. This is a demo: passwords are stored in plain text
by design — `AuthService` is the single seam to swap for a real backend with hashed credentials.

## Modules

- **Punto de venta (POS)** — cashier UI built for speed: tap-to-add product tiles **with
  category artwork**, instant search by name/SKU, category chips, a live ticket panel, a cash
  keypad that types cents (`1 2 5 0` → `$12.50`), automatic change calculation, payment methods
  (cash / transfer / card) and a printable-style receipt dialog. A POS sale is stored as an
  order in `PAGADO` status and decrements the selected warehouse's stock with a no-oversell guard.
- **Ventas** — visual catalog (Square-style cards) + cart + checkout dialog; orders start as `NUEVO`.
- **Pedidos** — pipeline `NUEVO → PAGADO → ENVIADO → ENTREGADO` (permission-gated) and a
  **printable vale PDF per order** generated in the browser with jsPDF.
- **Inventario** — stock per warehouse plus `IN / OUT / TRANSFER` movements with business rules
  and full history (paginated).
- **Productos** — CRUD with **supplier**, auto-assigned category artwork, stock alerts; editing
  is hidden for roles without `productos:edit`.
- **Almacenes** — CRUD with per-warehouse stats (products, units, value).
- **Reportes (Básico / Plus)** —
  - *Básico · financiero*: daily / monthly / quarterly KPI cards (revenue, COGS, gross margin,
    order count, average ticket) + orders-of-period table and a **real `.xlsx` export**
    (SheetJS) with Resumen / Pedidos / Detalle-productos sheets.
  - *Plus · análisis de ventas*: top products by revenue and by units, **products with declining
    sales** (current month vs. same span last month), a 6-month revenue trend chart (SVG) with
    month-over-month growth, and its own Excel export.
- **Usuarios & Roles** — user CRUD with activate/deactivate (and a "last active admin" lock),
  plus a per-role permission matrix (13 permissions). The Administrador role is locked.
- **Notificaciones** — bell with unread badge: business events (stock-below-minimum alerts with
  supplier hint, new orders, POS sales, order status changes) and system events (session start),
  persisted in localStorage with dedupe and "mark all read".

## Architecture notes

| Decision | Detail |
|---|---|
| Standalone components | No NgModules; every page is a standalone component |
| Signals for state | `signal` + `computed` for cart, ticket, filters, KPIs, pagination, rankings |
| Lazy routes | Every page is `loadComponent` — separate chunks per route (xlsx/jsPDF are dynamically imported inside the handlers) |
| Route guards | `permissionGuard` reads `route.data.permission`; the menu filters itself by role |
| Responsive | Tables scroll horizontally inside their block, dialogs cap at `95vw`, sidenav switches `side`/`over` via CDK breakpoints — verified at 375px |
| Pagination | `MatPaginator` wired to signals, labels in Spanish |
| Product images | Generated SVG artwork per category (data URIs) — zero external requests, crisp on any screen |
| Fonts | Roboto + Material Icons **self-hosted** (`src/fonts`), no Google Fonts CDN dependency |
| Persistence | `localStorage` behind `DataService` — the single seam to swap for a REST API |

## Run it locally

```bash
npm install
npm start          # http://localhost:4200  (login: admin / admin123)
```

Demo data is seeded on first run (products, three warehouses, stock, movements and ~4 months of
historical orders so the reports and trends have something to analyze). To reset: DevTools →
Application → Local Storage → delete `gestion-comercial-demo-v3`,
`gestion-comercial-notificaciones-v1` and `gestion-comercial-session-v1`.

## PWA → APK path

The app ships as a **PWA** (`ngsw-config.json` + `manifest.webmanifest` + generated icons),
which is the zero-store path to "an app on the phone". From there:

1. **Install as PWA (already live)** — Android Chrome → *Add to home screen*; iOS Safari →
   *Add to Home Screen*. Standalone window, own icon, offline shell.
2. **Signed APK/AAB without Android Studio** — run the demo URL through
   [PWABuilder](https://www.pwabuilder.com/): it validates the manifest + service worker and
   generates a Trusted Web Activity (TWA) package ready for the Play Store.
3. **Full APK via Capacitor** (needs Android SDK / Android Studio):

   ```bash
   npm i @capacitor/core @capacitor/cli
   npx cap init "Gestión Comercial" com.faguilarc.gestion --web-dir=dist/angular-inventory-commerce/browser
   npx cap add android
   npx cap sync
   cd android && ./gradlew assembleDebug   # APK en android/app/build/outputs/apk/debug/
   ```

   The app has no server dependency and all routing is hash-based, so the WebView wrapper
   works without changes.

## Author

Frank Aguilar Caraballo — [github.com/faguilarc](https://github.com/faguilarc) ·
Full-Stack Developer · Odoo ERP · AI & Automation

MIT licensed.
