# Qveyra (Chowk) — Superadmin UX Handoff

## Project Context

- **Repo**: `/home/aarogya-ojha/Documents/Projects/personal/Chowk`
- **Monorepo**: `pnpm` (`apps/web` Next.js, `apps/api` NestJS, `packages/shared` `@chowk/shared`)
- **UI Kit**: Custom in `apps/web/src/components/ui` (NOT shadcn). Reuse it.
- **Branch**: `dev` (do not merge without confirmation)
- **Completed prior work**:
  - Superadmin shell and dashboard (`c95e101`)
  - Shop editor bugs & Phase 2 shared components (`c6c04ee`)
  - Phase 3 shop editor & catalog UX (`f749266`)
  - Small fixes: mobile tab fades, General shop header actions, field alignment, back guard (`c1db88d`)
- **Shared components**: `PageHeader`, `FormSection`, `LocalizedField`, `SaveBar`, `ImageUploadField`, `ConfirmDialog`, `PageLoader`, `admin-formatters`
- **Note**: Menu and Track SaaS features are built separately by the user — do not change their copy.

## Tasks

- [x] 1. Fix mobile tabs: active tab must be visible on first load and after refresh (`?tab=catalog`, `?tab=danger` at 375px).
- [x] 2. One loader: make `PageLoader` reusable and use it for every page-level load, including Settings. No layout jump. Buttons keep small inline spinner.
- [x] 3. Sidebar: during navigation the clicked item must get the full active style, and the old one must lose it.
- [x] 4. Shops, Users, Roles, Ads: use `PageHeader` and a shared filter bar and table. Stacked cards on mobile, readable labels (no `GENERAL`, `MENU_QR`, `PLATFORM`), small row actions with Delete in an overflow menu plus confirm, pagination from API, empty and error states, filters in URL.
- [x] 5. Users: block deleting yourself or the last superadmin, in UI and API (stop/report if API allows it).
- [x] 6. Modals (user, role, ad): shared form dialog with field errors, scroll on small screens, unsaved warning. Permissions get plain labels and "select all" per group. Ad title uses `LocalizedField`, and end date must not precede start date.
- [x] 7. Settings: use `FormSection` and `SaveBar`. Disable dependent switches with the reason (SMS needs phone numbers, OTP needs both). Move the `SMS_PROVIDER` note next to the SMS switch in plain words.
- [x] 8. Against the real API, not mocks: clear a Sections body, save, reload the public page. Old text must not return. Also check the Contact map preview actually renders.
- [x] 9. Replace native `<select>` everywhere with themed Radix `Select` (and `SearchableSelect` for server-searched shop pickers), plus split `test:responsive` per viewport to prevent 60s cumulative timeout.
- [x] 10. Global `ads.enabled` switch in Platform Settings (`AdsService.publicForShop` returns `[]` when off) + quick per-ad On/Off `Switch` in `/superadmin/ads`.
- [x] 10b. Instant click feedback & no double actions: `Button` loading/spinner/`aria-busy`/ref-guard + standardized size/radius scale, `ConfirmDialog`/`FormDialog`/`RowActionsMenu` promise guards, `NavigationProgress` top bar, and 200ms delayed `PageLoader`.
- [x] 11. Catalog UI overhaul: compact category rows with up/down reorder + rollback & overflow Rename/Delete, `DataTable`/`FilterBar` items with API pagination & mobile stacked cards, and `FormDialog` item modal (`LocalizedField`, `Rs.` price input, compact `ImageUploadField`, chip tags, help text).
- [x] 12. Standard tracking steps: remove per-shop “How tracking works” editor from Sections, always show the same bilingual EN/NE 3-step ticket flow on every `TRACKING` shop, and ignore saved heading/steps/visibility without deleting DB/API fields.

## Decisions

- Keep existing routes, API contracts, and theme tokens.
- One conventional commit per task; update `HANDOFF.md` with each task.

## Open Issues

- None yet.

## Next Step

- All tasks (1-12) complete on `dev`. Ready for user review before merging.
