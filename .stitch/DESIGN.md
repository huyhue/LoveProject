---
name: Nocturne Rose (Yêu Mỗi Ngày)
colors:
  background: '#150b0f'
  on-background: '#fddde8'
  surface: '#150b0f'
  surface-dim: '#150b0f'
  surface-bright: '#3a272f'
  surface-container-lowest: '#0d0609'
  surface-container-low: '#1c1015'
  surface-container: '#24151b'
  surface-container-high: '#2b1b22'
  surface-container-highest: '#332028'
  surface-variant: '#332028'
  on-surface: '#fff8f2'
  on-surface-variant: '#c8b0b8'
  outline: '#886f78'
  outline-variant: '#58424b'
  surface-tint: '#ffb3af'
  primary: '#f4a29e'
  primary-bright: '#ffb3af'
  primary-dim: '#e58e8a'
  on-primary: '#2d1214'
  primary-container: '#7e403e'
  on-primary-container: '#ffdbd8'
  secondary: '#f6c28b'
  secondary-dim: '#e1af7a'
  on-secondary: '#3b2406'
  secondary-container: '#553409'
  on-secondary-container: '#ffddbb'
  tertiary: '#fff8f2'
  mint-soft: '#a7d7c5'
  error: '#f97758'
  error-container: '#85230a'
  on-error-container: '#ff9b82'
typography:
  display-lg:
    fontFamily: Playfair Display
    fontSize: 72px
    fontWeight: '600'
    lineHeight: 76px
    letterSpacing: -0.02em
  display-sm:
    fontFamily: Playfair Display
    fontSize: 48px
    fontWeight: '600'
    lineHeight: 54px
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Playfair Display
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  body-md:
    fontFamily: Be Vietnam Pro
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-sm:
    fontFamily: Be Vietnam Pro
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  label-md:
    fontFamily: Be Vietnam Pro
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
  label-sm:
    fontFamily: Be Vietnam Pro
    fontSize: 11px
    fontWeight: '500'
    lineHeight: 16px
rounded:
  card: 1.25rem
  modal: 1.5rem
  full: 9999px
---

# Design System: Yêu Mỗi Ngày — Gia Huy & Thanh Yên
**Project ID:** `5498110590204740628`

## 1. Visual Theme & Atmosphere
**Warm Glassmorphism & Cozy Editorial.** An intimate, quiet, romantic web space for two (`Gia Huy` & `Thanh Yên`). Full-viewport scenic ambient backgrounds (`main.jpg`, sunset, evening sea, pine forest, warm room, or custom photo with selectable focus position `top`/`center`/`bottom`) sit behind GPU-optimized particle effects (`snow`, `petals`, `fireflies`, `rain_stars`) and translucent espresso glass surfaces (`backdrop-filter: blur(16px–20px)`).

Every surface balances legibility and calm: hero typography carries soft shadow protection (`.hero-text-shadow`), custom wallpapers enforce a minimum warm dark scrim (`0.28`), and a **Ngắm ảnh (Zen Mode)** toggle lets users temporarily collapse secondary cards so both partners' faces remain unobstructed.

## 2. Color Palette & Roles
### Primary Foundation
- **Deep Espresso Canvas** (`#150b0f`) — Root viewport background and dark gradient base.
- **Elevated Glass Panel** (`rgba(36, 21, 27, 0.72)`) — Floating navigation bars and bottom-sheet modal containers (`20px` blur).
- **Translucent Glass Card** (`rgba(30, 20, 24, 0.48)`) — Pinned notes, milestone cards, reminders, and settings sections (`16px` blur).
- **Warm Ivory Pill** (`rgba(255, 248, 243, 0.14)`) — Compact status pills, Zen Mode toggle, and upcoming reminder chip (`14px` blur).

### Accent & Interactive
- **Warm Peach Blossom** (`#f4a29e` / bright `#ffb3af`) — Primary CTAs, day counter numerals, active navigation highlights, and switch toggles.
- **Soft Amber Glow** (`#f6c28b`) — Secondary badges, milestone countdowns, repeating reminder tags, and sync badge (`400 triệu cưới`).

### Typography & Text Hierarchy
- **Warm Cream Ink** (`#fff8f2`) — Headings, primary content, and active controls.
- **Soft Rose Muted** (`#c8b0b8`) — Subtitles, timestamps, author metadata, and secondary labels.

### Functional States
- **Soft Sage Mint** (`#a7d7c5`) — Active reminder state, synced indicator dot, and completion badges.
- **Warm Coral Alert** (`#f97758`) — Validation warnings and destructive actions.

## 3. Typography Rules
### Hierarchy & Weights
- **Display & Editorial (`Playfair Display`, fallback `Noto Serif`):** Hero day counter (`text-5xl` / `text-7xl`), modal headings, pinned quotes, and reminder clocks with `tabular-nums`.
- **UI & Body (`Be Vietnam Pro`, fallback `Plus Jakarta Sans`):** Full Vietnamese diacritics support across `11px` badges, `12px–14px` controls, and `14px–16px` body text.

### Spacing Principles
- Centered hero focus with `max-w-4xl` / `max-w-5xl` shells, `12px–24px` container gaps, and `env(safe-area-inset-top/bottom)` edge padding for installed Android & iPhone PWAs.

## 4. Component Stylings
### Buttons & Switches
- Primary actions use full pills (`9999px`) with `#f4a29e` → `#f6c28b` gradient and `#2d1214` text; secondary actions use frosted hairline borders (`rgba(255, 255, 255, 0.15)`).
- Reminder cards provide inline repeat toggles (`Lặp: Bật` / `Lặp: Tắt`) and active state switches (`Đang bật` / `Đã tắt`).

### Navigation (`TopBar` & `FloatingDock`)
- **TopBar:** Floating frosted pill showing brand title, mobile sync indicator dot, `Chế độ xem` / `Mở khóa viết` (or `Gia Huy | Thanh Yên` switcher + `Khóa lại`), and Settings gear.
- **Desktop Dock:** Centered pill housing YouTube mini-player (`Play/Pause` + `SkipForward`) and 5 quick triggers (`Lời nhắn & Checklist`, `Nhắc nhở`, `Âm nhạc`, `Kỷ niệm & Love Jar`, `Không gian`).
- **Mobile Dock:** Slim 1-line mini-player above a 4-column bottom bar (`Lời nhắn`, `Nhắc nhở`, `Nhạc & Nền`, `Love Jar`).

### Modals (`GlassModal`)
- Mobile bottom-sheet (`rounded-t-3xl`) with top drag handle, body scroll lock, sticky header with close button, and warm custom scrollbars.

## 5. Layout Principles
- Mobile-first vertical stack (`justify-end pb-4 sm:justify-center`) keeping upper portrait area clear, transitioning to centered hero + 3-column milestone grid on `sm:` / `md:` viewports.

## 6. Design System Notes for Stitch Generation
- Maintain Nocturne Rose dark-warm espresso glassmorphism (`#150b0f`, `#24151b`), `#f4a29e` dusty rose accents, `#f6c28b` amber highlights, `Playfair Display` + `Be Vietnam Pro` Vietnamese copy, pill navigation, and uncluttered romantic imagery.
