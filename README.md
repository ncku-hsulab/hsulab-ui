# @ncku-hsulab/ui

HsuLab's shared UI for the signed-in apps: the Portal dashboard, the website's publishing workspace and
the internal docs site. The public website does not use it.

The signed-in apps are meant to feel like native apps, not web pages: grouped settings-style lists,
drill-in navigation on phones and split views on wider screens, large titles that collapse into a
fixed bar, and sticky toolbars. Apps compose their pages from these components instead of building
their own versions of them; a change goes into this package first and the apps then move their pin.

## Design language

[DESIGN.md](DESIGN.md) is the design language every component follows: principles, tokens, type,
lists, navigation, motion and copy. Page templates built from these components are in Portal's
`docs/UI-PATTERNS.md`. When they disagree, DESIGN.md wins and the lower layer is fixed.

## What is in it

| Area                 | Modules                                                                                                                                                                                                                                                                                 |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tokens and base CSS  | `styles.css` (tokens, native-feel base, dialog and keyboard rules), `tokens`                                                                                                                                                                                                            |
| Lists                | `list` (List, Section, Row), `swipe-row`, `drill-list`, `resource-list`, `virtual-list`, `auto-load-row`, `choice-rows`, `data-table`                                                                                                                                                   |
| Headers and bars     | `page-header` (large title that collapses into the bar), `list-toolbar`, `nav-actions` (＋ and ⋯), `phone-nav-bar`, `nav-bar-state`, `tab-intro`                                                                                                                                        |
| Shell and navigation | `app-shell`, `split-panes`, `section-layout`, `page-layout`, `scroll-indicator`, `tab-bar` (+ `tab-model`, `tab-bar-editor`), `navigation/*` (history driver, router driver, nested levels, `detail-pane` for a page below a tab, `nav-stack`, `link` with prefetch), `view-transition` |
| Controls             | `segmented`, `number-input`, `hold-button`, `button`, `input`, `switch`, `select`, `checkbox`, …                                                                                                                                                                                        |
| Text                 | `info-tip` (ⓘ), `status-text`, `status-badge`, `callout`, `value-text` (one-line values, middle cut), `lib/format` (dates and ranges)                                                                                                                                                   |
| Loading              | `loading` (`PageState`, `PendingIndicator`, `DelayedFallback`, timing hooks), `skeleton` (`ListSkeleton`, `StatSkeleton`, `DetailHeaderSkeleton`)                                                                                                                                       |
| Overlays             | `dialog`, `sheet` (`avoidKeyboard`), `flow-dialog`, `confirm-dialog`, `deletion-review`, `focus-screen`, `popover`, `dropdown-menu`, `tooltip`, `sonner`                                                                                                                                |

Import by path: `import { Row } from "@ncku-hsulab/ui/list"`.

## Using it in an app

1. `.npmrc` in the repo root:

   ```ini
   @ncku-hsulab:registry=https://npm.pkg.github.com
   //npm.pkg.github.com/:_authToken=${NODE_AUTH_TOKEN}
   ```

   Locally: `export NODE_AUTH_TOKEN=$(gh auth token)` (the token needs `read:packages`). CI:
   `NODE_AUTH_TOKEN: ${{ secrets.GITHUB_TOKEN }}` with `permissions: packages: read`. Docker:
   pass it as a BuildKit secret, never as a build arg or `ENV`:
   `RUN --mount=type=secret,id=node_auth_token,env=NODE_AUTH_TOKEN bun install`.

2. Pin an exact version, for example `"@ncku-hsulab/ui": "0.1.12"`.
3. CSS, after Tailwind and tw-animate-css: `@import "@ncku-hsulab/ui/styles.css";`. It carries
   an `@source` for its own `dist`, so Tailwind generates the classes the components use.
4. Wrap the app in Motion's `LazyMotion` with `MotionFeatures` (`@ncku-hsulab/ui/lib/motion-features`)
   and `strict`: components use `m.*`.
5. Peer dependencies: react, react-dom, motion, radix-ui, lucide-react, clsx, tailwind-merge,
   class-variance-authority, sonner, @tanstack/react-virtual, tailwindcss, tw-animate-css.

An app whose router owns history (TanStack Router) installs its own navigation driver; see
[MIGRATING.md](MIGRATING.md).

## Developing

```sh
bun install
bun run check        # format, lint, types, tests (bun test --isolate)
bun run build        # dist/ (ESM + .d.ts + CSS)
bun run sync ../portal/apps/dashboard   # try a build in an app without publishing
```

After `sync`, restart the app's Vite dev server with its dep cache cleared
(`rm -rf node_modules/.vite`): Vite pre-bundles the package and will not see the new build.

## Releasing

Bump `version` in package.json, commit, tag `v<version>` and push the tag. The Publish workflow
checks, builds and publishes to GitHub Packages with the workflow's own token. Then bump the pin
in each app.

Packages published from this repo inherit its access. Portal, the website and the docs site read
it through the package's **Manage Actions access** (read) setting.

## Security

Components render text, not HTML: nothing here takes markup from props or uses
`dangerouslySetInnerHTML`. Confirmation components (`confirm-dialog`, `deletion-review`,
`hold-button`) only present a decision; the server still authorizes every action. Report
vulnerabilities privately: see [SECURITY.md](SECURITY.md). The HsuLab system as a whole is
described in the [security whitepaper](https://github.com/ncku-hsulab/hsulab-connect/blob/main/docs/SECURITY-WHITEPAPER.en.md)
([繁體中文](https://github.com/ncku-hsulab/hsulab-connect/blob/main/docs/SECURITY-WHITEPAPER.md)).
