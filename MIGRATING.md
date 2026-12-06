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
workspace layout (0.2):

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

## 4a. Nested navigation (0.2)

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
