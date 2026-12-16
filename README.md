# ngx-floaty

[![npm](https://img.shields.io/npm/v/ngx-floaty/next)](https://www.npmjs.com/package/ngx-floaty)
[![CI](https://github.com/farengeyt451/ngx-floaty/actions/workflows/ci.yml/badge.svg)](https://github.com/farengeyt451/ngx-floaty/actions/workflows/ci.yml)

Accessible tooltips and popovers for Angular, built on [Floating UI](https://floating-ui.com/) and the browser Popover API. Successor of [ngx-tippy-wrapper](https://github.com/farengeyt451/ngx-tippy-wrapper).

```html
<button floatyTooltip="Save changes">Save</button>

<button [floatyPopover]="menu">Account</button>
<ng-template
  #menu
  let-close="close"
>
  <button (click)="close()">Sign out</button>
</ng-template>
```

**Usage docs:** [`projects/ngx-floaty/README.md`](projects/ngx-floaty/README.md) (also shown on [npm](https://www.npmjs.com/package/ngx-floaty)).

## Repository layout

| Path                                       | What                                                                           |
| ------------------------------------------ | ------------------------------------------------------------------------------ |
| `projects/ngx-floaty/core`                 | Engine: `FloatyService`, `FloatyRef`, `provideFloaty`, positioning, layers.    |
| `projects/ngx-floaty/tooltip`, `…/popover` | The directives, thin wrappers over the engine.                                 |
| `projects/ngx-floaty/src`                  | Primary entry point `ngx-floaty`, re-exports the three above.                  |
| `projects/demo`                            | SSR demo app with examples of every feature; also the e2e fixture.             |
| `e2e/`                                     | Playwright tests against the demo, with axe accessibility checks.              |
| `scripts/consumer-smoke/`                  | Installs the packed library into a fresh `ng new` app and builds and tests it. |

Unit tests live next to the code in `_tests/` folders. `*.spec.ts` run in jsdom; `*.browser.spec.ts` need real layout and run in headless Chromium.

## Development

Requires Node 24 (`nvm use`).

```bash
npm ci
npm start                  # demo at http://localhost:4200
npm test                   # unit tests (Vitest, jsdom), watch mode
npm run test:browser       # layout-dependent unit tests (Vitest browser mode, Chromium)
npm run e2e                # Playwright against the demo (Chromium, Firefox, WebKit)
npm run lint               # ESLint; Prettier runs on commit through lint-staged
npm run build:lib          # library into dist/ngx-floaty
npm run test:consumer -- --angular 22   # consumer smoke test; needs build:lib first
```

First e2e run: `npx playwright install chromium firefox webkit`.

CI ([`ci.yml`](.github/workflows/ci.yml)) runs lint, format check, unit and browser unit tests, e2e in all three browsers, the library build, and the consumer smoke test against Angular 21, 22 and `next` on Node 24 and 26 (`next` is allowed to fail).

## Releasing

Releases are published to npm by [`.github/workflows/release.yml`](.github/workflows/release.yml) when a GitHub release is published. It uses npm [trusted publishing](https://docs.npmjs.com/trusted-publishers/) (no npm token) and attaches provenance.

The published version lives in **`projects/ngx-floaty/package.json`**. The root `package.json` is the private dev workspace: keep it at `0.0.0`.

1. Bump the library version and push:

   ```bash
   (cd projects/ngx-floaty && npm version 0.1.0 --no-git-tag-version)   # or 0.1.0-alpha.1, 0.1.0-rc.0, ...
   git diff --stat   # only projects/ngx-floaty/package.json must change
   git commit -am "chore(release): 0.1.0"
   git push
   ```

2. Wait for CI on `master` to pass.
3. On GitHub: **Releases → Draft a new release**.
   - Tag: `v<version>` exactly, created on `master` (e.g. `v0.1.0`).
   - For a prerelease version (with `-`), tick **Set as a pre-release**.
   - **Publish release**.

4. Approve the deployment: **Actions → Release run → Review deployments → npm → Approve and deploy**. The `npm` environment only accepts `v*` tags and requires a reviewer.
5. The workflow checks that the tag matches the library version, runs lint, unit tests and the library build, then publishes `dist/ngx-floaty`.
6. Check: `npm view ngx-floaty dist-tags`. Right after publishing, npmjs.com shows the version as "Validating" and the registry returns 404 for it for about a minute; that is normal.

Dist-tags: versions with a `-` (`0.1.0-alpha.0`) go to `next`; stable versions go to `latest`.

If a release run fails, nothing was published. Fix the cause on `master`, then delete the GitHub release and its tag (`git push origin :refs/tags/v<version>`) and create the release again, so the tag points at the fixed commit. A version that was published can't be reused: bump to the next one.

One-time setup (done): the package exists on npm; the trusted publisher on npmjs.com points to `farengeyt451/ngx-floaty`, workflow `release.yml`, environment `npm`; publishing access is "Require two-factor authentication and disallow tokens"; the GitHub environment `npm` exists.
