# Global Supply Chain Cloud — Design Style Guide

Dark mode: **NOT supported in this project.**

## 1. Visual Reference
The anchor reference is a premium enterprise supply-chain control tower in the spirit of Oracle Fusion Cloud SCM, SAP and Microsoft Dynamics — an original design language, not a copy of any of them. Deep navy/royal-blue command-center chrome (header + sidebar), a cool near-white `#F5F7FB` canvas for content, white cards with subtle borders and soft shadows, and a restrained but real semantic-color system (not monochromatic pale-on-pale). Bold geometric sans-serif headings (Inter Tight), tabular-nums KPI figures, a docked AI chat panel with its own violet identity. Roughly 70% neutral/white/gray, 20% navy/blue, 10% semantic accent color — color communicates status and module identity, it never floods a whole card.

## 2. Brand Identity
**Product:** Global Supply Chain Cloud
**Personality:** Powerful, global, intelligent, premium — a command center, not a basic CRUD app. Deep navy is the app's dark identity color; Royal Blue is the primary interactive color; every module (Procurement, Suppliers, Logistics, Inventory, Manufacturing, Maintenance, Quality, Finance, Risk, Customs, AI) carries its own recognizable accent color, applied through icons/borders/charts/badges — never as a full page-background wash.
**Logo mark:** A simple rounded-square icon in Deep Navy (`#111B3A`) with a white glyph.

## 3. Color Palette

**Single source of truth:** `app/globals.css` (`:root` block). Every color in the app resolves to one of these tokens via the Tailwind utilities generated in the `@theme inline` block right above it — never a one-off hex in a component. Chart colors specifically are sourced from `lib/chart-colors.ts`; module identity colors from `lib/module-colors.ts`.

```css
:root {
  /* Primary brand — dark enterprise navy identity */
  --brand: #111B3A;          /* Deep Navy — sidebar, header identity */
  --brand-navy: #172554;     /* Navy — secondary dark surface (selected sidebar row) */
  --secondary-blue: #2563EB; /* Royal Blue — primary actions app-wide */
  --bright-blue: #3B82F6;    /* lighter blue accent — active/in-transit states */
  --accent-teal: #0891B2;    /* Teal — logistics, live states */
  --highlight: #EA580C;      /* Orange — manufacturing, secondary emphasis */
  --emerald: #059669;        /* positive states, inventory */
  --green: #16A34A;          /* finance-specific positive accent */
  --amber: #D97706;          /* warning states, customs */
  --crimson: #DC2626;        /* critical states */
  --maroon: #9F1239;         /* restrained: maintenance, asset failures, high-risk suppliers, escalations */
  --purple: #7C3AED;         /* AI & automation identity */
  --violet: #9333EA;         /* AI gradient partner */
  --indigo: #4F46E5;         /* quality module */

  /* Neutrals */
  --ink: #111827;
  --ink-muted: #5B6472;
  --ink-faint: #94A0AF;
  --background: #F5F7FB;

  /* Universal status system — every badge/alert/table indicator maps to one of these five */
  --success: var(--emerald);
  --warning: var(--amber);
  --danger: var(--crimson);
  --info: var(--secondary-blue);
  --special: var(--purple);
}
```

Every color above has a `-tint` companion (e.g. `--purple-tint`) for light badge/card backgrounds — never fill a whole card with the saturated color. Maroon is deliberately rare: maintenance/asset-failure/high-risk/escalation only, never a general "danger" — that's crimson's job. Purple/Violet are exclusively the AI Advisor and chat panel's identity; they don't leak into general UI. See `lib/module-colors.ts` for the full module → color assignment (Procurement=Purple, Suppliers=Bright Blue, Logistics=Teal, Warehouses=Royal Blue, Inventory=Emerald, Manufacturing=Orange, Maintenance=Maroon, Quality=Indigo, Finance=Green, Risk=Crimson, Customs=Amber, AI=Violet).

## 4. Typography
- **Font family:** Inter Tight (or Inter if unavailable) — a bold geometric sans matching the reference's confident, slightly condensed display type.
- **Display / headings:** weight 700, tight letter-spacing (-0.01em). H1 32px, H2 24px, H3 18px.
- **Body:** weight 400–500, 14–15px, line-height 1.5.
- **Numeric/KPI figures:** weight 700, tabular-nums, sized up (28–36px) to read like the reference's bold stat cards (e.g. "92%", "22°C").
- **Labels/eyebrows:** weight 600, 11–12px, uppercase, letter-spacing 0.04em, color `--color-ink-muted`.

## 5. Spacing & Layout
- Base unit: 4px. Card padding: 20–24px. Section gaps: 24–32px.
- Layout: fixed left icon-rail sidebar (72px, black icons on white/ink background per reference), main content area, optional docked right panel (AI Assistant) at ~380px wide on desktop — collapsible on smaller viewports.
- Generous whitespace between cards; avoid dense, bordered grids — let shadow and spacing separate content, not heavy rules.

## 6. Iconography
- Line icons (Lucide), 20px default, 1.5px stroke, `--color-ink` by default, `--color-brand` when representing an active/AI-related element.
- Icons that head a stat card sit inside a small 36px rounded-square chip with a subtle tinted background matching the card's semantic color.

## 7. Card Components
- Radius: 16px. Border: 1px solid `--color-border`. Shadow: `0 1px 2px rgba(0,0,0,0.04), 0 4px 12px rgba(0,0,0,0.03)` (soft, low-contrast — matches reference's subtle card lift).
- Background: `--color-surface` on `--color-bg` canvas.
- Stat cards: icon chip top-left, small "↗" affordance top-right for drill-down, big bold number, small muted label beneath (mirrors "Container Health / 92% / AI Monitored" pattern from the reference).

## 8. Button Components
- **Primary:** solid black pill (`--color-ink` background, white text), `rounded-full`, `px-6 py-3`, weight 600. Matches the reference's black pill CTA pattern.
- **Secondary:** white background, 1px `--color-border`, `--color-ink` text, same pill shape.
- **Brand/AI action:** solid `--color-brand` background, white text — reserved for AI-related actions (e.g. "Ask AI", "Run AI Optimization") to keep orange meaningful.
- **Destructive:** `--color-danger` text on `--color-danger-tint` background, pill shape, used for reject/delete actions.
- All buttons: no heavy shadows, instant color transition (150ms ease).

## 9. Form Inputs
- Radius: 10px. Border: 1px `--color-border`, background white. Focus: 2px `--color-brand` ring at 20% opacity, border becomes `--color-brand`.
- Labels: 13px weight 600, `--color-ink-muted`, positioned above the field.
- Error state: border `--color-danger`, helper text 12px `--color-danger` below field.

## 10. Data Tables
- Header row: 12px uppercase weight 600 `--color-ink-muted`, bottom border only (no vertical rules).
- Rows: 1px bottom border `--color-border`, generous 14px vertical padding, hover state = very light `--color-bg` tint.
- Status column always rendered as a pill badge (see §12), never plain text.
- Pagination and filters live in a toolbar above the table using the same pill button language.

## 11. Navigation
- Left icon rail (dark, matches reference): Dashboard, Procurement, Suppliers, Products, Logistics, Warehouses, Inventory, Manufacturing, Maintenance, Quality, Finance, Risk, Reports, Documents, Administration — icon-only, tooltip on hover, active item gets an `--color-brand` filled rounded-square background (as in the reference's active home icon).
- Top bar: global AI search input (pill-shaped, subtle gradient icon prefix, mic icon suffix — directly mirroring the reference's "AI Search..." bar), notifications, org switcher, user menu.

## 12. Status Badge Colors
Supply-chain entity statuses map to the palette above:
- **Requisition/PO:** Draft `ink-faint`/tint, Pending Approval `warning`, Approved `success`, Rejected `danger`.
- **RFQ:** Open `info`, Quotes Received `brand-tint` text `brand-dark`, Awarded `success`, Closed `ink-faint`.
- **Shipment:** Planned/Booked `info`, In Transit `warning`, At Customs `warning` (with a small flag icon), Delivered `success`, Delayed `danger`.
- **Inventory:** In Stock `success`, Low Stock `warning`, Out of Stock `danger`, In Transit `info`.
- **Maintenance Work Order:** Scheduled `info`, In Progress `warning`, Completed `success`, Overdue `danger`.
- **Risk Register:** Low `success`, Medium `warning`, High `--color-brand`, Critical `danger` (bold, filled pill, not tinted).

## 13. Charts & KPIs
- Line/bar charts use `--color-brand` for the primary series, `--color-ink-faint` for secondary/comparison series, status colors only when the chart is explicitly about status mix (e.g. shipment status breakdown).
- KPI cards on the Control Tower follow the stat-card spec in §7; drill-down click opens a side drawer with the underlying filtered table, not a full page navigation.

## 14. Motion (Framer Motion only)
- Page/section entrance: fade + 8px translate-Y, 200ms ease-out.
- Card hover: shadow lift only (`translateY(-2px)`, shadow intensifies slightly), 150ms.
- AI panel responses: stream text in; new message bubbles fade+slide in from the bottom, matching the reference's chat panel feel.
- Animate `transform`/`opacity` only, per the performance budget in master_prompt.md.

## 15. Landing Page Guidance
- Hero: bold Inter Tight headline on `--color-bg`, a single black pill "Get Started" CTA plus a secondary "See it in action" link, and a large product screenshot/mockup of the Control Tower dashboard framed with the same 16px-radius card styling as the app itself, so the marketing site and product feel identical.
- Section on **usage-based pricing** should show a simple calculator-style card (pill toggle for est. POs/shipments per month → est. monthly cost) rather than a generic pricing table, since billing is metered, not tiered.
- Social proof / logos row in muted grayscale; testimonials in the same card style as in-app stat cards, for visual consistency.

## 16. PDF & Email Template Notes
- **PDF (via @react-pdf/renderer):** Purchase Orders, Commercial Invoices, and Reports use a clean letterhead: small orange logo mark top-left, document title + reference number top-right, `--color-ink` text on white, thin `--color-border` rules between line-item rows, totals block bottom-right in bold. No orange fills on printed documents — orange is reserved for the logo mark and one accent rule under the header only.
- **Email (via Resend + React Email):** White canvas, `--color-bg` outer wrapper, single card matching the in-app card spec, black pill CTA button for primary action (e.g. "Review PO", "Approve Requisition"), status badges rendered as colored text (not background pills, for email client compatibility). Footer: muted gray text, unsubscribe/notification-preferences link.
