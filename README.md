# Gestión Comercial — Angular Inventory & Commerce

Admin demo built with **Angular 20** (standalone components + signals) and **Angular Material**:
products, multi-warehouse inventory with transfers, a sales cart that decrements stock, and an
order pipeline — the public front-end companion of my ERP work (aiPreswin runs Angular 18 +
Angular Material in production).

> 🔗 **Live demo:** <https://faguilarc.github.io/angular-inventory-commerce/>

## What you can try in the demo

- **Dashboard** — KPIs (products, warehouses, inventory value at cost, orders), low-stock alerts
  and recent movements.
- **Ventas** — filter the catalog by category, add items to the cart and place an order from a
  chosen warehouse; stock is validated and decremented automatically (out-of-stock guard).
- **Pedidos** — order pipeline `NUEVO → PAGADO → ENVIADO → ENTREGADO` with detail view.
- **Inventario** — stock per warehouse, plus `IN / OUT / TRANSFER` movements with business-rule
  validation (no negative stock, transfer requires two different warehouses).
- **Productos / Almacenes** — full CRUD with dialogs and delete confirmations.

## Architecture notes

| Decision | Detail |
|---|---|
| Standalone components | No NgModules; every page is a standalone component |
| Signals for state | `signal` + `computed` for cart, filters, KPIs and low-stock derivation |
| Lazy routes | Every page is `loadComponent` — separate chunks per route |
| Responsive shell | CDK `BreakpointObserver` switches the sidenav between `side` and `over` |
| Persistence | `localStorage` behind `DataService` — the single seam to swap for a REST API |
| Business rules | Stock validation, transfers and order sourcing live in `DataService`, not in components |

## Run it locally

```bash
npm install
npm start          # http://localhost:4200
```

Demo data is seeded on first run and persisted in `localStorage` (key
`gestion-comercial-demo-v1`); clear it from DevTools → Application → Local Storage to reset.

## Why localStorage?

It keeps the demo zero-backend and deployable as a static site (GitHub Pages). All mutation
logic is already centralized in `DataService`, so replacing persistence with `HttpClient`
against a NestJS/Prisma backend only touches that file.

## Author

Frank Aguilar Caraballo — [github.com/faguilarc](https://github.com/faguilarc) ·
Full-Stack Developer · Odoo ERP · AI & Automation

MIT licensed.
