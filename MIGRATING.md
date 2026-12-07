# Moving an app onto @ncku-hsulab/ui

Portal's dashboard moved first (portal branch `ui-lib`): its own copies of these components are
deleted and every import points at the package. This file is the checklist for the website's
workspace (`website/src/features/workspace`, routes under `src/routes/workspace`), which still has
its own versions. The public website does not use the package.

Owner decisions that apply (2026-12-06): Portal's style wins; the website's current list item
goes. The workspace keeps the iOS scroll bounce, uses Portal's rows, and gets the same nav
module, tab bar and title bar. No duplicate components may remain after the move.

## 1. Install

- `.npmrc` (see README), then `bun add @ncku-hsulab/ui@<version> --exact`.
- CI: `permissions: packages: read` on every job that runs `bun install`, and
  `NODE_AUTH_TOKEN: ${{ secrets.GITHUB_TOKEN }}` on that step. The package must list the
  website repo under **Manage Actions access**.
- Dockerfile: `RUN --mount=type=secret,id=node_auth_token,env=NODE_AUTH_TOKEN bun install
  --frozen-lockfile`; the workflow passes `secrets: node_auth_token=${{ secrets.GITHUB_TOKEN }}`
  to `docker/build-push-action`. Copy `.npmrc` before the install; it holds no token.
- Peers are already in the website at matching versions (React 19.3, Motion 13.4.4, Radix 1.6.7,
  Tailwind 4.3.3). TypeScript 7 reads the package's `.d.ts` without changes.

## 2. CSS

`src/features/workspace/styles/admin.css` keeps only what the workspace adds:

```css
@import "tailwindcss";
@import "tw-animate-css";
@import "@ncku-hsulab/ui/styles.css";
```

- Drop the duplicated `:root` tokens, `@theme inline`, `group-surface`, `no-scrollbar`, the
  dialog rules (`styles/dialog.css`) and keyboard rules; the package has them. Compare values
  first: anything the website changed on purpose goes into the package, not back into the app.
- **Overscroll.** Remove `html, body { overscroll-behavior: none }` from admin.css. The package's
  base sets the document to `none` (the page itself never moves) while the `AppShell` scroll area
  is `overscroll-y-contain`, which keeps iOS's rubber band inside the content. That is the bounce
  the owner wants kept.
- **Font.** The package's `--font-sans` is the system stack (SF / PingFang TC). The workspace now
  uses DM Sans. DESIGN.md §4.2 calls for the system font in signed-in apps; drop the override
  unless the owner decides otherwise (an open decision, listed in the release report).
- Keep the workspace stylesheet linked only from the `/workspace` route so Tailwind's preflight
  never reaches the public site.

## 3. Motion

Wrap the workspace layout in `<LazyMotion features={MotionFeatures} strict>`
(`@ncku-hsulab/ui/lib/motion-features`). Every `motion.*` in workspace code becomes `m.*`.

## 4. Navigation driver (TanStack Router)

Portal uses the package's default driver, which owns the History API. TanStack Router owns
history on the website, so the workspace installs the package's router driver once, in the
workspace layout (0.1.5):

```ts
import { installRouterNavigation } from "@ncku-hsulab/ui/navigation/router-driver";

installRouterNavigation(router); // the TanStack router, as is
```

It reports every push/replace/traverse, tells the app's ‹ from the browser's back and the iOS
edge swipe, and keeps scroll positions per entry. Turn TanStack's `scrollRestoration` off for the
pages it drives so two systems never move the same scroller. The first page of a load is still
by default: drop any `reportNavigation("initial", false, 0)` workaround and delete the app's own
driver (`features/workspace/lib/navigation-driver.ts`).

- Delete `features/workspace/lib/route-motion.ts` and the router's `defaultViewTransition`: the
  package's stages play every transition. Do not keep native View Transitions alongside them.
- `navigation/link` (`AppLink`) calls the app's navigate and prefetches on intent; inside the
  workspace use it, or keep TanStack's `<Link>` and let the driver report.

## 4a. Nested navigation (0.1.5)

One rule for every level (DESIGN.md §7 巢狀導覽, `navigation/stage-motion.ts`). Adopting it:

- **A level whose list and item never show together** (a list › an item at every width):
  `NavLevel` from `navigation/nav-level` with `open` = the item's key from the URL (null: the
  list), `list` = the level's own page, the item as children. Levels nest.
- **A section** (a list of sub-pages: drill-in on phones, tabs or a split view from 768 px):
  `SectionLayout`, unchanged API. Its sub-page is now a stage at every width (siblings rise).
- **Any other place whose view changes with the URL**: `ViewTransition` keyed by what is shown,
  with the depth of that view in this stage. Key by the page that is shown, never by loading
  state, and never one key for several depths (a machine's tabs and the pages below them).
- **Drill-in inside a sheet or side panel** (not history entries): `useNavStack` + `StackPanel`
  (bar with ‹ and the page title, pages, height following) or `StackStage` (pages only, for a
  surface that draws its own bar). Same motion; each page keeps its scroll position.
- **Breakpoints**: `SPLIT_QUERY` / `PANES_QUERY` from `navigation/breakpoints`; no literal
  `(min-width: 768px)` for nested layouts.
- **Every view change must come from a navigation** (`pushUrl`, `replaceUrl`, `appBack`, the
  app's router through its driver). A view changed by local state without one now shows still;
  raw `history.replaceState`/`pushState` is not seen at all. Route such changes through the
  module, or use `useNavStack` when they are not pages.
- Remove per-page transition code that duplicates this: `m.div key={view}` page swaps,
  `AnimatePresence` page stacks, local `direction` state.

## 5. Shell, bars and tabs

- `workspace-shell.tsx` → `AppShell` (`sidebar`, `topBar` = `PhoneNavBar`, `tabBar`), as Portal's
  `app/components/app-shell.tsx` does. `sidebar.tsx` stays the website's (its own nav tree).
- `mobile-tab-bar.tsx` → `TabBar` + `MoreSheet` from `@ncku-hsulab/ui/tab-bar`, with
  `pickTabs`/`tabsToSave` from `tab-model`. The four tabs are stored per person in the database
  (Portal: `User.workspaceTabs String[]`, `[]` = default order). Add the same column to the
  website's member table and a server function to save it (validate against the routes that
  person may open). Read it during SSR, in the workspace layout's loader, so the bar is right at
  first paint — never a default bar that changes after hydration. Long-press a tab opens editing.
- `DeletionReview` (0.1.2): `changed` lists what is updated along with the deletion (「會一起更新」), and `notice` shows a warning above the lists, e.g. that the impact changed since the last read. `PopoverAnchor` is exported for a popover placed by something other than its trigger. `PageHeader`'s actions now end with the content, not at the title's reading width.
- `PhoneNavBar`: the bell goes in `trailing`, the account menu in `account` (0.1.1). Below the
  tablet breakpoint the account menu leaves the bar; the 個人 tab is the way to the account.
- `PageHeader` everywhere a page has a title; actions go in `actions` as `NavAddButton` (＋,
  「新增…」 named for what it adds) and `NavMoreMenu` (⋯). No FAB, no text buttons in the header.
- `list-toolbar.tsx` → `ListToolbar` (search on its own row, filter icon at its end with a count,
  tokens only when a filter is on, scopes as a `Segmented` below).

## 6. Components to replace (then delete the website copies)

| Website file | Package module |
| --- | --- |
| `workspace/components/segmented.tsx` (17 users) | `segmented` |
| `workspace/components/list-toolbar.tsx` | `list-toolbar` |
| `workspace/components/drill-list.tsx`, `settings-stack.tsx` | `drill-list`, `list`, `settings-page` |
| `workspace/components/page-layout.tsx`, `section-workspace.tsx` | `page-layout`, `section-layout`, `split-panes` |
| `workspace/components/hold-button.tsx` | `hold-button` |
| `workspace/components/status-badge.tsx` | `status-badge` / `status-text` |
| `workspace/components/confirm.tsx`, `deletion-wizard.tsx` | `confirm-dialog`, `deletion-review`, `flow-dialog` |
| `workspace/components/view-transition.tsx`, `route-view.tsx` | `view-transition` |
| `workspace/components/workspace-toaster.tsx` | `sonner` |
| `components/focus-screen.tsx` | `focus-screen` |
| `components/ui/*` (alert-dialog, button, dialog, dropdown-menu, input, label, popover, select, sheet, skeleton, sonner, switch, textarea, tooltip, auto-load-row) | same names in the package |

`components/ui/command.tsx`, `radio-group.tsx` and `tabs.tsx` have no package version: check each
use; a segmented choice becomes `Segmented`, a list of options becomes `choice-rows`. Anything
the website still needs after that and Portal could use moves into the package first.

Rows: every workspace list uses `List`/`Section`/`Row` (or `SwipeRow` where a row can be deleted)
— the website's current list item is gone. The news list (實驗室公告) follows Portal's announcement
rows: title, one or two lines of excerpt, the time; author and category only in the detail.

## 7. Check

`bun run check`, `bun run build` (server-only imports must not reach the client bundle), the
node tests, and the browser walk in DESIGN.md §11 at 375 (touch), 820, 1180 and 1440: rapid taps,
back, interrupted transitions, swipe rows, the tab bar at first paint (SSR, JavaScript off too),
the scroll indicator under sticky bars, ⓘ within 1 px of the title's centre.

---

# Loading, rows and selection (0.1.5)

DESIGN.md §4.7 (first paint), §4.8 (rows), §6.1 (loading) and §8 (selection) are the rules.
This section is the adoption checklist for Portal and the website; apply it with the version
that carries these changes.

## What the package now does

| Area | API | Notes |
| --- | --- | --- |
| Timing | `LOADING_DELAY_MS` = 300, `LOADING_MIN_MS` = 300, `INTENT_HOVER_MS` = 80 (`loading`, `lib/pending`) | Use these numbers in router config too; do not invent others. |
| Page body | `PageState({ status, skeleton, message?, onRetry?, label? }, children)` (`loading`, re-exported from `page-layout`) | Children only when `status === "ready"`. Nothing for 300 ms, then `skeleton`, held ≥ 300 ms, then the content fades in (CSS, instant with reduced motion). Cached data is `ready` at once: no placeholder, no fade. Error = one §6 row + 再試一次 (`LoadError`). |
| Placeholders | `ListSkeleton({ rows, variant, shape?, caption?, groups? })`, `RowSkeleton`, `StatSkeleton({ count, meter? })`, `DetailHeaderSkeleton({ leading })` (`skeleton`) | Built from `row.*` tokens, so they match the rows. Variants: `navigation` (icon · title · subtitle · ›), `profile` (avatar · two lines · ›), `value` (label · value), `two-line`, `toggle`, `plain`. Rows clamp to 1–8. New token `--placeholder` / `bg-placeholder`; `Skeleton` no longer pulses. |
| Counts | `useRememberedCount(key, count, fallback)` | Last count seen this page load (memory only). |
| Hooks | `usePendingPhase(pending)`, `useDelayedPending(pending)` | For anything custom (a calendar grid, a button). |
| Ceremonies | `PendingIndicator({ pending, label })` | A reserved 16 px spot; spinner only after 300 ms. The only loading mark on sign-in/SSO/ceremony screens. |
| Lazy code | `DelayedFallback` | Suspense fallback that shows its children after 300 ms (no minimum: Suspense removes it). |
| Prefetch | `prefetch` module: `setPrefetch(fn)` (each app registers how it loads a page ahead), `prefetchUrl(url)`, `useIntentPrefetch(href)` (handlers: pointer down, touch start, Enter at once; mouse hover or keyboard focus after 80 ms) | Every in-app `Row`/`NavigationRow href` uses it (not with `onNavigate` or `external`). `AppLink` does too (`prefetch={false}` turns it off), so tabs, the sidebar and crumbs prefetch. |
| `DataState` | deprecated | Same timing and error row as `PageState`, with a `navigation` skeleton. Replace page by page. |
| First paint | `FocusScreen` and `Row appear` use CSS entrances (`hsl-focus-in`, `hsl-fade`, `hsl-rise`) that play from server HTML; never `opacity: 0` inline. | `ViewTransition` shows the first page of a load still (no entrance on server HTML). |
| Rows | `Row`: `truncate` (`auto`/`end`/`middle`), `detailLines` (1 default, 2); label clamps to 2 lines; values are one line; `stack="auto"` now uses a 28rem container query instead of the viewport; trailing controls never wrap. `CopyRow`: `stack` (`auto` puts long values and identifiers under the label as one mono line with the copy button). `ValueText` (`value-text`) for a cut value anywhere else; `Detail` for a row-style second line. | Middle cut keeps `@domain`, an extension or the last 8 characters. Selecting a cut value copies all of it. On a non-interactive row, tapping a cut value opens it in full with 複製. |
| Selection | base.css: chrome stays unselectable; `p`, `td`, `dd`, `[role=alert]`, mono, `[data-selectable]` are selectable; row values and second lines are marked. Row links and row buttons ignore a click that ends a text selection; row links are `draggable={false}` so dragging selects. | |

## Portal (`portal/apps/dashboard`)

**Query defaults** (`src/lib/query-client.ts`): keep `staleTime: 30_000`; set `gcTime: 60 * 60_000`
(pages visited this session come back instantly; memory only; `queryClient.clear()` on sign-out
already drops it). Mail bodies keep a short life: `gcTime: 5 * 60_000` on
`["mailbox","message",id]`. Do not add a persister.

**Prefetch.** In `Dashboard`, call `setPrefetch((url) => { const next = routeOf(url.split("?")[0]!);
void prepareRouteData(next, canOpenRoute(next, me.roles)); void prepareRouteComponent(next); })`
(and `setPrefetch(undefined)` on unmount). Rows then prefetch on their own. The shell's
`warmLink` (`app/components/app-shell.tsx`) fires on every `pointerover` with no dwell: drop
`onPointerOver` now (keep `onPointerDown`/`onFocusCapture` for the sidebar and tab bar), and
remove `warmLink` entirely once `AppLink` spreads `useIntentPrefetch` (navigation rework). Fill the `route-data.ts` gaps: `/` also `["me","directory-settings"]`
(the list waits for it); add `/admin`, `/announcements`, `/notifications`, `/security/tokens`,
`/admin/tokens`, `/admin/system`, `/connect`, `/admin/connect`, `/account`,
`/account/notifications`.

**Shell states** (`app/app.tsx`):
- `RoutePending` (three 80 px blocks at once): render the real `PageHeader` (title is known from
  the route) at once and `<DelayedFallback>{routeSkeleton[route]}</DelayedFallback>` under it,
  with `routeSkeleton` from the table below. Recovery screen: `PendingIndicator` only.
- Session check (「正在確認登入狀態…」): the background only for 300 ms, then the `BrandMark` with
  a `PendingIndicator`, no sentence. Guest/ceremony `Suspense fallback={null}` stay `null`.
- `useResource` callers: replace `DataState` with `PageState` as listed. `refreshing` shows
  nothing (level 0).

**Per page** (skeleton = what to pass to `PageState`/`DelayedFallback`; N = `useRememberedCount`
with the fallback given):

| Route | File | Skeleton |
| --- | --- | --- |
| `/` | `features/apps/pages/apps-page.tsx:157` | toolbar real; `ListSkeleton variant="navigation" caption groups={3} rows={N\|4}` |
| `/admin` | `features/overview/console-overview.tsx` (`overview/parts.tsx:113`) | per card: `ListSkeleton variant="value" rows={2–5}` inside the real card caption; grid stays |
| `/status` (+ `cluster-view.tsx:35`, `incidents-view.tsx:103`, `service-view.tsx:94`) | `features/operations/pages/status-page.tsx:74` | tabs real; `ListSkeleton variant="two-line" caption groups={2} rows={N\|4}` with a dot-sized leading → `shape={{ leading: "none", detail: true, chevron: true }}`; service detail: `StatSkeleton count={2}` + `ListSkeleton variant="value"` |
| `/cli` | `features/cli/cli-page.tsx` | static: no skeleton; the one row that waits renders when ready (no layout shift: it is last in its group) |
| `/cli/devices` | `features/cli/cli-devices-page.tsx:85` | `ListSkeleton variant="navigation" rows={N\|2}` |
| `/mailbox` | `features/mailbox/pages/mailbox-page.tsx:341` | list pane: `ListSkeleton variant="two-line" rows={8}` (replace the hand-made bars); reader: nothing (`PaneEmpty` until chosen) |
| `/announcements` | `features/announcements/announcements-page.tsx:282` (list), `:245` (reader), `:159` (compose) | list `ListSkeleton variant="two-line" caption rows={N\|5}`; reader `DetailHeaderSkeleton leading="none"` + `ListSkeleton variant="value" rows={3}`; compose `ListSkeleton variant="value" rows={4}` |
| `/account` (profile) | `features/account/pages/account-page.tsx` | none (uses `me`) |
| `/account/notifications` | `features/notifications/settings-page.tsx:61` | `ListSkeleton variant="toggle" caption groups={3} rows={4}` |
| `/account/nas` | `features/nas/account-page.tsx:35` | `ListSkeleton variant="value" rows={3}` + `ListSkeleton variant="navigation" caption rows={2}` |
| `/notifications` | `features/notifications/inbox-page.tsx:334` (list), `:245` (item) | toolbar real; `ListSkeleton variant="navigation" rows={N\|8}`; item `ListSkeleton variant="value" rows={2}` |
| `/security` | `features/account/pages/security-overview-page.tsx:81` | `ListSkeleton variant="navigation" caption groups={2} rows={3}` (replace the two 144 px blocks) |
| `/security/passkeys` | `pages/passkeys-page.tsx:148` | `ListSkeleton variant="navigation" rows={N\|2}` |
| `/security/authenticator` | `pages/authenticator-page.tsx:95` | `ListSkeleton variant="value" groups={2} rows={2}`; recovery: `PendingIndicator` |
| `/security/linked` | `pages/linked-accounts-page.tsx:89` | `ListSkeleton variant="profile" rows={N\|2}` |
| `/security/sessions` | `pages/sessions-page.tsx:101` | `ListSkeleton variant="navigation" caption groups={2} rows={N\|2}` |
| `/security/tokens`, `/admin/tokens` | `features/access-tokens/tokens-page.tsx:161` | `ListSkeleton variant="navigation" caption rows={N\|3}` |
| `/security/devices` | `features/connect/signing-devices/device-link-page.tsx:138`, `:302` | ceremony: real frame + `PendingIndicator`; drop the 「正在讀取…」 title and the `DataState rows=1` |
| `/services/apps`, `/admin/apps` | `features/catalog/catalog-page.tsx:310`, `:459`; `entry-screen.tsx:206` | list `ListSkeleton variant="navigation" caption groups={3} rows={N\|4}`; entry `DetailHeaderSkeleton leading="icon"` + `ListSkeleton variant="value" rows={3}` |
| `/admin/users` | `features/users/pages/users-page.tsx:217`; detail `users/components/user-screen.tsx:123` | `ListSkeleton variant="profile" rows={N\|8}`; detail `DetailHeaderSkeleton leading="avatar"` + `ListSkeleton variant="value" groups={2} rows={3}`; `automation-account.tsx:50` same as detail |
| `/connect`, `/admin/connect` | `features/connect/connect-gate.tsx:18`, `machines/list.tsx:61` | gate: tabs real + `ListSkeleton variant="navigation" rows={N\|3}`; one placeholder, not gate then list; enroll/approve: ceremony |
| `/admin/mailboxes` | `features/mailbox-admin/pages/mailbox-admin-page.tsx:44` | `ListSkeleton variant="navigation" rows={N\|5}` |
| `/admin/system` | `features/operations/pages/system-page.tsx:253`, `:279`; `roles-view.tsx:46,129`; `sign-in-protection-view.tsx:56` | replace the 「正在檢查…」/「正在讀取…」 rows with `ListSkeleton variant="value" caption rows={3}`; sub-pages `ListSkeleton variant="navigation"` / `"value"` |
| `/admin/nas` | `features/nas/admin-page.tsx:55`, `admin-settings.tsx:204` | `ListSkeleton variant="profile" rows={N\|5}`; settings `ListSkeleton variant="value" rows={3}` |
| `/admin/sync` | `features/operations/pages/sync-page.tsx:100`, `sync/github-people.tsx:23` | `ListSkeleton variant="value" caption groups={2} rows={3}`; people `ListSkeleton variant="profile" rows={N\|8}` |
| `/admin/audit` | `features/operations/pages/audit-page.tsx:76`; `audit/activity.tsx:39` | `ListSkeleton variant="two-line" rows={8}` |
| `/docs` | `features/docs/docs-section.tsx` | static: Suspense only |
| route history, externals | `features/app-routes/components/route-history.tsx:214`, `externals-pages.tsx:217,557,810` | `ListSkeleton variant="two-line" rows={3}`; externals `variant="profile"` |
| entry activity | `features/catalog/entry-activity.tsx:95` | `ListSkeleton variant="two-line" rows={N\|5}` |
| machine picker | `features/app-routes/components/machine-picker.tsx:116` | `ListSkeleton variant="navigation" rows={2}` (replace the 96 px block) |

Sign-in, guest sign-in, guest link, reauth and every `FocusScreen`/`Ceremony`: no list
skeleton; existing in-button `Loader2`s become `PendingIndicator` (or `useDelayedPending` on the
button's spinner) so a fast request never flashes a spinner.

## Website workspace

The website has no TanStack Query; the router's loader cache is the session cache.

**Router** (`src/router.tsx`):

```ts
createRouter({
  routeTree,
  scrollRestoration: …,              // unchanged
  defaultPreload: "intent",          // hover/focus/touch on <Link>
  defaultPreloadDelay: 80,           // INTENT_HOVER_MS
  defaultPreloadStaleTime: 30_000,   // a preload counts as fresh for a click soon after
  defaultStaleTime: 30_000,          // revisits show the cached page, reload in the background
  defaultGcTime: 30 * 60_000,        // was 0; memory only
  defaultPendingMs: 300,             // LOADING_DELAY_MS
  defaultPendingMinMs: 300,          // LOADING_MIN_MS
  defaultPendingComponent: WorkspacePending, // see below
});
```

- Next to `installNavigation` (`features/workspace/lib/navigation-driver.ts`):
  `setPrefetch((url) => void router.preloadRoute({ href: url }).catch(() => undefined))`
  (`@ncku-hsulab/ui/prefetch`), so every `NavigationRow href` preloads. **Remove the
  first-page-still workaround** there once the package carries `ea3812a` (navigation rework):
  the first page of a load is then still by default.
- `workspaceLinkProps()` (`features/workspace/lib/nav.ts:245`) can drop its own
  `preload: "intent"` once `defaultPreload` is set; the bare `<Link>`s
  (`workspace-shell.tsx:160,187`, `calendar-settings.tsx:191`, `member-calendar.tsx:303`,
  `publications-admin-page.tsx:115`, `content-list.tsx:148`, `docs-page.tsx:124,164`,
  `doc-link.tsx:37`, `cli-page.tsx:285`, `capability-grid.tsx:21`) get it from the default.
- Remove the thin top progress bar (`workspace-shell.tsx:126,239-252`): the pending component
  replaces it.
- Each workspace route sets `pendingComponent`: its real `PageHeader` (title from the route)
  plus the skeleton below, inside the shell (no `DelayedFallback` needed: the router applies
  `pendingMs`/`pendingMinMs`). `WorkspacePending` (header from `staticData`, `ListSkeleton
  variant="navigation"`) is the fallback for routes without one.

**Pages that copy loader data into state** must take the background reload, or a revisit keeps
the old copy forever. Re-seed when the loader data changes and nothing is being edited (key the
stateful part on the loader's `updatedAt` while clean, or sync in an effect guarded by "not
dirty"); never overwrite an unsaved edit:
`features/content/hooks/use-content-studio.ts:148`, `features/members/hooks/use-member-admin.ts:45`,
`features/members/components/directory-board.tsx:452-460`,
`features/publications/hooks/use-publication-admin.ts:121-157`,
`features/members/components/profile-form.tsx:121` (+ `profile-sections.tsx:27,79`),
`features/site/pages/seo-settings-page.tsx:31` (+ `seo-home-section.tsx:29`,
`seo-keywords-section.tsx:19`, `seo-affiliation-section.tsx:76`),
`features/booking/hooks/use-calendar.ts:59-67`, `features/analytics/components/realtime.tsx:15`,
`features/workspace/hooks/use-workspace-badges.ts:21`. Update the comment in `router.tsx`
that justified `defaultGcTime: 0`.

**Per page:**

| Route | File | Skeleton / change |
| --- | --- | --- |
| `/workspace/` | `features/workspace/pages/dashboard-page.tsx` | pending: `ListSkeleton variant="navigation" caption groups={4} rows={3}` |
| `/workspace/activity` | `features/workspace/pages/activity-page.tsx` | `ListSkeleton variant="two-line" rows={8}` |
| `/workspace/analytics` | `features/analytics/pages/analytics-page.tsx`; `traffic-section.tsx:70` | `StatSkeleton count={3} className="sm:grid-cols-3"` + a chart-height block; keep the in-place dim for filter changes but only after 300 ms (`useDelayedPending`) |
| `/workspace/calendar` | `features/booking/components/calendar-app.tsx:773`, `:765`; `booking-center.tsx:291` | grid: keep the grid frame (time axis, day headers) and delay the fill with `useDelayedPending`; history `ListSkeleton variant="two-line" rows={4}`; error `LoadError`. Move `preloadCalendar` into the loader on the server too if possible. |
| `/workspace/calendar/members` | `features/booking/components/member-calendar.tsx:515`, `:376`, `:314` | people `ListSkeleton variant="profile" caption groups={2} rows={N\|5}`; grid as above |
| `/workspace/cli`, `/cli/content`, `/cli/publications`, `/docs/*` | static | no skeleton |
| `/workspace/content` | `features/content/components/content-list.tsx:153`, `:205`; `rich-text/components/content-editor.tsx:16` | `ListSkeleton variant="two-line" rows={N\|8}`; editor: its toolbar real, body empty until ready |
| `/workspace/members` | `features/members/pages/members-admin-page.tsx:123`; `member-list.tsx:107`; `directory-board.tsx:629` | `ListSkeleton variant="profile" rows={N\|8}`; board `ListSkeleton variant="profile" caption groups={2} rows={4}` |
| `/workspace/profile` | `features/members/pages/profile-page.tsx:30` | `ListSkeleton variant="profile" rows={1}` + `ListSkeleton variant="value" caption rows={3}` |
| `/workspace/publications` | `features/publications/pages/publications-admin-page.tsx:125`; `publication-list.tsx:196` | `ListSkeleton variant="two-line" rows={N\|8}` |
| `/workspace/publish` | `features/content/pages/content-hub-page.tsx` | `ListSkeleton variant="navigation" caption groups={2} rows={2}` |
| `/workspace/seo` | `features/site/pages/seo-settings-page.tsx` | segmented real; `ListSkeleton variant="value" rows={4}` |
| `/workspace/settings` | `features/settings/components/settings-sections.tsx:32,48`; `booking/components/calendar-preferences.tsx:92`; `calendar-feed-settings.tsx:103`; `booking-policy-settings.tsx:47` | notifications `ListSkeleton variant="toggle" caption groups={2} rows={4}`; calendar prefs `ListSkeleton variant="value" rows={4}`; feeds `ListSkeleton variant="navigation" rows={2}`; policy `ListSkeleton variant="value" rows={2}` (replace the bare bar) |
| `/workspace/system` | `features/workspace/pages/system-page.tsx` | `ListSkeleton variant="navigation" rows={3}` |
| `/workspace/sign-in`, `/workspace/access`, `/login`, `/auth/*` | `features/auth/pages/*` | no skeleton, no pending component (`pendingComponent: () => null` if needed); status text in place + `PendingIndicator` after 300 ms |

## Long values in rows

The package now keeps every row value on one line. Where a page passes a long value, pick the
right form (a: trailing, middle cut, automatic for identifiers; b: `CopyRow` under the label;
c: trailing, end cut, automatic for text; d: second line, 1 line, `detailLines={2}` only where
two are needed). Remove the page-level hacks listed after.

**Website**
- (b) `booking/components/calendar-feed-settings.tsx:189` feed URL (`CopyRow`, now under the label automatically) — the reported case.
- (b) `content/components/settings-navigator.tsx:301` public path (drop `break-all`, use `CopyRow` or `ValueRow` with `stack`).
- (a) `publications/components/publication-settings.tsx:137` slug; `content/components/settings-navigator.tsx:157` slug; `content/components/content-list.tsx:298` page path (subtitle: `Detail` cuts at the end; pass the path as `value` or wrap it in `ValueText truncate="middle"`); `content/components/taxonomy-manager.tsx:139` `/{slug}`; `publications/components/paper-source.tsx:158-165,198` DOI part; `members/components/account-binding.tsx:93` email part.
- (c) automatic now: `booking/components/event-details.tsx:115,127,347,389`, `member-calendar.tsx:471,474`, `booking-center.tsx:247,308`, `activity-feed.tsx:261,286`, `notification-settings.tsx:252`, `dashboard-page.tsx:102,118,160,211`, `account-binding.tsx:92`, `member-list.tsx:147`, `profile-form.tsx:89`, `profile-parts.tsx:254,269`, `publication-row.tsx:129` (title, 2 lines), `authors-editor.tsx:91`, `content-list.tsx:311`, `taxonomy-manager.tsx:138`, `post-settings.tsx:171`, `settings-navigator.tsx:200`. Remove `line-clamp-1` wrappers inside values: `publication-settings.tsx:111,118`, `settings-navigator.tsx:188,207,216`.
- (d) `detailLines={2}`: `event-details.tsx:384,390` and `member-calendar.tsx:476` (participants), `publication-row.tsx:136-152` (authors), `paper-source.tsx:158` (venue + authors), `activity-feed.tsx:262` (drop its own `line-clamp-2`), `docs-page.tsx:106` (drop its own clamp), `content-list.tsx:302` (excerpt; drop its own clamp). 1 line (default, nothing to do): `member-calendar.tsx:542`, `activity-list.tsx:51`, `system-page.tsx:40`, `docs-page.tsx:82`, `booking-center.tsx:310`, `calendar-preferences.tsx:494`.
- Hacks to remove: `paper-source.tsx:157,197` (`[overflow-wrap:anywhere]`), `settings-navigator.tsx:302` (`break-all`), `event-details.tsx:363` (`block truncate`, now built in).

**Portal**
- (b) automatic now (`CopyRow`): `applications/components/sso-settings-panel.tsx:282-293,318-326,342-351`, `app-routes/components/service-tokens-page.tsx:97`, `access-tokens/new-token.tsx:247`, `api-tokens/views.tsx:353`, `nas/account-page.tsx:176`, `catalog/entry-tabs.tsx:277-278`, `users/components/automation-account.tsx:84`, `connect/machines/services.tsx:126`, `connect/machines/addresses.tsx:123`.
- (e) multi-line copy values: redirect and post-logout URI lists (`applications/components/app-shared.tsx:51-61`, `whitespace-pre-wrap`) become one `CopyRow` per URI; example commands (`access-tokens/new-token.tsx:253-256`, `api-tokens/views.tsx:367-370`, `cli/cli-page.tsx:44-55`) become a code block (`pre`), not a row value.
- (a) automatic now: `nas/admin-settings.tsx:59,151,172`, `catalog/route-sso.tsx:135`, `account/pages/account-page.tsx:69`, `connect/machines/overview.tsx:69`, `connect/machines/settings.tsx:181`, `connect/machines/account-confirm.tsx:117,119`, `connect/enroll/enroll-page.tsx:600`, `operations/sign-in-protection/sign-in-protection-view.tsx:149-153,212`, `api-tokens/views.tsx:466`. Needs a string, not an element: `connect/machines/addresses.tsx:83-90` (pass the address as `value` and the 「+N」 as `badges`/`detail`); `app-routes/components/route-view.tsx:246` IP list (first item as value, count in `detail`).
- (a) identifiers in labels/subtitles: `route-view.tsx:165,177`, `access-tokens/new-token.tsx:140`, `token-detail.tsx:236`, `connect/machines/services.tsx:169`, `networks-view.tsx:107`, `sign-in-protection-view.tsx:124,179` (drop `break-all`), `externals-pages.tsx:229,423-425,582-583,758-759`, `users/components/user-email.tsx:79` and `mailbox-admin/components/mailbox-views.tsx:309-316` (labels with `wrap-anywhere`: make the address the `value`/`CopyRow`).
- (c) automatic: `catalog/entry-tabs.tsx:142`, `operations/sync/sources.tsx:58`, `route-history.tsx:223` (drop `[overflow-wrap:anywhere]`), `access-tokens/token-rows.tsx:63` and `api-tokens/views.tsx:106` (drop `break-all`), `sessions-page.tsx:74`, `push-devices.tsx:129`, `signers.tsx:389,432,760`, `nas/admin-account-detail.tsx:182`, `connect/machines/ssh.tsx:159`, `ssh-accounts.tsx:78`, `account-confirm.tsx:123`, `route-view.tsx:199`.
- (d) `detailLines={2}`: `operations/sync/details.tsx:153`, `docs/docs-section.tsx:128,143`, `announcements/compose.tsx:250-266`, `announcement-detail.tsx:167`. 1 line (default): `token-rows.tsx:67-74`, `api-tokens/views.tsx:110`, `catalog/directory-list.tsx:270-273`, `applications/components/app-links.tsx:67`, `mailbox-views.tsx:186-195` (drop `Breakable`), `user-mailboxes.tsx:64`, `user-email.tsx:84`, `externals-pages.tsx:600`, `nas/admin-settings.tsx:74`, `nas/admin-accounts.tsx:116-121`, `cli/cli-devices-page.tsx:104-110`, `connect/machines/history.tsx:53-62`, `connect/machines/access.tsx:81,113`, `connect/requests/inbox.tsx:107-115`, `audit-page.tsx:273-297`, `catalog/entry-activity.tsx:110`, `connect/machines/list.tsx:235`, `remove-machine.tsx:363`, and the `@username` subtitles (`token-detail.tsx:205`, `api-tokens/views.tsx:441`, `grants.tsx:190`, `audience-picker.tsx:119`, `share-sheet.tsx:127`, `users-page.tsx:300`, `account-page.tsx:50`).
- `Breakable` (`resource-list`) adds break points on purpose; keep it only outside rows (`operations/status/service-view.tsx:146-155`, page subtitle).

## Selection

The package's base now makes data selectable and keeps chrome unselectable. Remove manual
overrides that fight it:

- Portal: `data-selectable` in `mailbox/components/message-reader.tsx:315` and
  `notifications/notification-view.tsx:113` (keep: reading content is not inside `p`/row
  values); `select-all` in `getting-started/getting-started-screen.tsx:546` and
  `mailbox/components/mailbox-addresses.tsx:67` (fine: one-click select of a value); `select-none`
  on chrome-like parts is fine: `components/app-tile.tsx:45`, `connect/lib/ceremony-stage.tsx:289`,
  `connect/lib/ui.tsx:48`, `integration-docs/toc.tsx:89`, `operations/status/charts.tsx:96`.
  Check `cli/cli-page.tsx:49,85,112`: `select-none` on command text must go (commands are data).
- Website: `admin.css:46-47` (`user-select: text` block), `:202`, `:283`, `:408-409`
  (`user-select: none !important`) duplicate the package base; delete them and rely on
  `@ncku-hsulab/ui/styles.css`. `data-selectable` in `booking/components/event-details.tsx:149`,
  `content/components/settings-navigator.tsx:302`, `notifications/components/notification-settings.tsx:82`
  are now redundant on row values (keep elsewhere). `select-none` on prompts and terminals in
  `cli/components/agent-prompt-block.tsx:38`, `step-terminal.tsx:20`, `guide-parts.tsx:12`,
  `capability-grid.tsx:67`: remove where it covers commands or prompt text people copy. Drag
  surfaces (`hours-painter.tsx:87`, `time-grid.tsx:291`, `photo-editor.tsx:438`,
  `block-grip.tsx:82`, `components/ui/command.tsx:131`) keep theirs.

## Check after adoption

DESIGN.md §11 at 375 (touch), 820, 1180, 1440, plus: throttle the network ("Fast 4G") and open
each page cold (placeholder appears only after 300 ms and matches the page), then revisit
(instant, no placeholder); fast taps between pages never flash; JavaScript off on a website
workspace page shows the page (not blank); long values stay one line and open in full on tap;
drag-select a value on desktop and long-press it on iOS; a selection inside a row does not open it.

---

# Focus and tables (0.1.5)

- **Focus is drawn inside** (DESIGN.md §10.1). Base CSS now draws every `:focus-visible` as a
  2 px inset outline. In app code, remove `focus-visible:ring-*`, `ring-offset-*`, focus
  `box-shadow` and positive `outline-offset`; use `focus-inset` (controls), `focus-inset-row`
  (rows in a rounded group), `focus-inset-within` (a label around a hidden input) and
  `focus-on-fill` (accent or danger fills). Drop `focus-visible:outline-none` where it hid the
  default: it now hides the only focus mark.
- **`DataTable`** (`data-table`) replaces hand-built log tables: one grid for the header and
  rows on wide containers, list rows (`compact`) below 672 px, with table roles for screen
  readers.

---

# Delayed button spinners (0.1.6)

DESIGN.md §6.1 (按鈕裡的轉圈也等 300 ms) and §8. Same `LOADING_DELAY_MS` / `LOADING_MIN_MS` as
`PageState`.

- **`Button`** takes `pending`. While it is set the button ignores presses at once (it stays
  focusable and keeps its look; `aria-busy`, `aria-disabled`), and shows a spinner before its
  label only after 300 ms. An `onClick` that returns a promise makes the button pending until
  it settles, so a double press runs the action once even before the app re-renders. Replace
  `disabled={busy}` + `{busy && <Loader2 …/>}` with `pending={busy}`: `disabled` still dims at
  once, which is a flash for a fast action.
- **`PageHeader` `refreshing`** waits the same 300 ms: a cached page revisited no longer
  flashes its background-refresh spinner. Nothing to change in apps.
- **`DelayedSpinner({ pending, fallback?, label?, className? })`** (`loading`) for a control that
  is not a `Button`; `fallback` is the control's own icon until the spinner shows. Sized by its
  container; pass `size-4` outside a `Button`.
- Now delayed inside the package: `ConfirmDialog`, `EditSheet`, `SaveBar`, `NavButton`, `Row`,
  `RowButton`, `ToggleRow` (`busy`), `DeletionReview`, `HoldButton`. Their `busy` blocks presses
  at once; the dimmed state and the spinner wait 300 ms. `AutoLoadRow` drops 「載入中…」 for a
  delayed spinner.
- Delete an app's own copy of a delayed spinner (Portal: `features/auth/components/delayed-spinner.tsx`).
- **`PageState` inside a `Section`**: part of a group that loads on its own (a sheet's member
  list, an overview's group) goes through `PageState` too, with `RowSkeleton`s as `skeleton` and
  rows as children. The caption and surface stay; it renders only `li`s; each row fades itself
  (`Row`, `CopyRow`, `ToggleRow`, `ChoiceRows`, `CheckRows`, `RowSkeleton` read the fade from
  `PageState`). An error is a
  row (`LoadError row`). Replace hand-made `isPending ? <RowSkeleton/> : rows` and
  「正在讀取…」 rows with it.
- **`useContentSwap(pending)`** (`loading`) for a page whose loading and ready states are
  different components, so one `PageState` cannot span both (a loading frame, then a
  `SectionLayout` with its own header): keep the loading state while `hold`, and put `fade` on
  the ready content's wrapper. Same timing as `PageState`.
- **Code then data**: a `PageState` that mounts while a `DelayedFallback` placeholder is on screen
  (the lazy page that just arrived) takes over at once: its own placeholder with no blank gap
  while the data loads, the minimum counted from the fallback's, then the fade. Nothing to change
  in apps that already use `DelayedFallback` for route code.
