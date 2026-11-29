# Design System: Yêu Mỗi Ngày — Gia Huy & Thanh Yên
**Project ID:** `5498110590204740628`

## 1. Visual Theme & Atmosphere
**Warm Glassmorphism & Cozy Editorial.** An intimate, quiet, romantic web space for two (`Gia Huy` & `Thanh Yên`). Full-viewport scenic ambient backgrounds (golden sunset, evening sea, misty pine, cozy room) sit behind frosted warm glass surfaces and subtle drifting firefly light particles. Density is gallery-airy and calm — never cluttered like a productivity SaaS dashboard. Every text layer is protected by calibrated warm scrims and `16px` backdrop-blurred glass so content stays legible and serene day or night.

## 2. Color Palette & Roles
- **Deep Espresso Glass** (`#1E1418`, translucent `rgba(30, 20, 24, 0.45)`) — Primary dark frosted glass surface for drawers, modals, dock, and pinned note cards (`backdrop-filter: blur(16px)`).
- **Warm Ivory Mist** (`#FFF8F3`, translucent `rgba(255, 248, 243, 0.16)`) — Light translucent pill surfaces, subtle active tabs, and hover highlights.
- **Warm Cream Ink** (`#FFF8F2`) — Primary typography, display numerals, and icon strokes on glass surfaces (WCAG AA contrast ≥ 4.5:1).
- **Soft Rose Muted** (`rgba(255, 248, 242, 0.72)`) — Secondary metadata, timestamps, author captions (`Từ Gia Huy`, `Thanh Yên đã tick`), and sub-labels.
- **Warm Peach Blossom** (`#F4A29E`) — Primary accent for primary CTAs, active navigation states, pinned Love Note badge, and Love Jar *Lý do yêu* slips.
- **Soft Amber Glow** (`#F6C28B`) — Secondary warm accent for milestone countdown badges, firefly particles, active audio indicators, and Love Jar *Dỗ dành & Xin lỗi* slips.
- **Soft Sage Mint** (`#A7D7C5`) — Supporting calm accent for completed checklist states and Love Jar *Lời hứa nhỏ* slips.
- **Frosted Hairline Border** (`rgba(255, 255, 255, 0.25)`) — 1px luminous border framing every glass card, pill, and dock.
- **Shadow Depth** (`0 24px 60px -12px rgba(18, 10, 14, 0.45)`) — Diffused warm ambient shadow for floating drawers and modals.

## 3. Typography Rules (Full Vietnamese Diacritics Support)
- **Display / Editorial Headlines & Day Counter:** `Playfair Display` (fallback `Fraunces`) — Romantic editorial serif with full Vietnamese glyph support (`ă, â, đ, ê, ô, ơ, ư` and all 5 tone marks). Used for the hero day counter (`365 Ngày`), app title, and Love Jar slip quotes. Tight tracking (`-0.02em`), line-height `1.1`.
- **Body / UI Controls / Forms / Navigation:** `Be Vietnam Pro` (fallback `Plus Jakarta Sans`) — Clean geometric-humanist sans-serif crafted specifically for Vietnamese legibility at small sizes (`12px–16px`). Relaxed line-height `1.55`.
- **Tabular Numerals:** `font-variant-numeric: tabular-nums` on day counters, milestone countdowns, audio timers, and storage quota meters.
- **Banned Fonts:** `Inter`, generic system serifs (`Times New Roman`, `Georgia`).

## 4. Component Stylings
- **Glass Cards & Panels:** Softly rounded (`24px` for modals/drawers, `20px` for inner cards), `rgba(30, 20, 24, 0.45)` fill with `backdrop-filter: blur(16px)`, `1px` Frosted Hairline Border (`rgba(255, 255, 255, 0.25)`).
- **Primary Buttons:** Pill-shaped (`9999px`), Warm Peach Blossom (`#F4A29E`) fill with Deep Espresso (`#1E1418`) semibold text, subtle tactile press (`scale(0.98)`), no neon outer glows.
- **Secondary / Ghost Buttons:** Pill-shaped (`9999px`), Warm Ivory Mist (`rgba(255, 248, 243, 0.16)`) fill, `1px` Frosted Hairline Border, Warm Cream Ink (`#FFF8F2`) text.
- **Badges & Persona Switcher:** Compact pill chips (`9999px`) distinguishing Read-only (`Chế độ xem`) vs Unlocked author (`Gia Huy` / `Thanh Yên`).
- **Inputs & Sliders:** Deep translucent input wells (`rgba(18, 10, 14, 0.50)`), `12px` radius, `1px` Frosted Hairline Border, Warm Peach Blossom focus ring, clear labels positioned above inputs.
- **Floating Dock:** Centered bottom floating glass bar on Desktop (`rounded-full` / `24px`) combining mini-player status and 4 quick-action buttons; sticky bottom navigation bar on Mobile (`44px+` tap targets).

## 5. Layout & Responsive Principles
- **Ambient Focus Architecture:** Full-bleed `min-h-[100dvh]` scenic background with an adjustable warm dark gradient scrim (`dimmerOpacity`) ensuring text readability at all times.
- **Desktop (`1440×900`):** Minimal Top Bar (`64px` height), generous breathing space around the Centerpiece Counter, bottom-centered Floating Dock; feature panels open as focused glass drawers/modals (`max-width: 560px–880px`) with soft backdrop scrim.
- **Mobile (`390×844`):** Single-column layout, zero horizontal scroll, centered condensed counter, full-height or bottom-sheet glass drawers (`rounded-t-3xl`), single-row bottom bar with clear icons and short Vietnamese labels.

## 6. Anti-Patterns (Banned)
- No pure black (`#000000`) backgrounds or harsh neon purple/blue gradients.
- No `Inter` font or broken Vietnamese diacritic fallbacks.
- No dense enterprise SaaS tables, sidebar clutter, or fabricated analytics KPIs.
- No English placeholder copy in final UI screens — all visible labels must use warm, natural Vietnamese tailored to **Gia Huy & Thanh Yên**.
