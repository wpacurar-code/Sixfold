# Security headers and Content-Security-Policy

Sixfold is a static SPA with no backend, so its HTTP hardening is a set of response headers plus a
Content-Security-Policy. `vercel.json` sends all of them; `index.html` repeats the CSP in a
`<meta http-equiv>` (without `frame-ancestors`, which browsers ignore there), so the policy also
holds in a local preview.

`node scripts/csp-hash.ts` checks that the two agree, and `scripts/__tests__/csp-hash.test.ts` runs
the same check in CI. `e2e/security.spec.ts` serves the production build with the `vercel.json`
headers applied and fails on any CSP violation or console error, across every page and overlay
(including PNG export and clipboard).

## The policy

Header form (the meta form is identical except it has no `frame-ancestors`, which browsers ignore
in a meta tag):

```
default-src 'self';
script-src 'self' 'sha256-dZapDyQDm/cgpT9MTv2yhloGb/5Hs5dGfku2fxYqSVg=';
style-src 'self';
style-src-elem 'self' 'unsafe-inline';
img-src 'self' data: blob: https://raw.githubusercontent.com;
font-src 'self';
connect-src 'self' https://raw.githubusercontent.com;
object-src 'none';
base-uri 'self';
form-action 'self';
frame-ancestors 'none';
upgrade-insecure-requests
```

| Directive | Why |
| --- | --- |
| `default-src 'self'` | Deny by default; everything is served from our own origin. |
| `script-src 'self' 'sha256-…'` | Bundles from our origin, plus the one inline script (applies the saved theme before first paint, avoiding a flash) by hash. No `'unsafe-inline'`, no `'unsafe-eval'`: Zod runs with `jitless: true` (`src/app/zod-config.ts`) so it never probes `new Function`. |
| `style-src 'self'` | Stylesheets from our origin; inline `style=""` attributes are blocked (React sets styles through the CSSOM, which CSP does not restrict). |
| `style-src-elem 'self' 'unsafe-inline'` | `sonner` (toasts) and `react-remove-scroll` (dialogs) inject `<style>` elements at runtime. CSS cannot run script, and `script-src` stays strict, so the residual risk is CSS-based page defacement only. |
| `img-src … data: blob: https://raw.githubusercontent.com` | Sprites come from the PokeAPI sprites repository; `data:`/`blob:` are needed for the PNG card export (html-to-image renders through an SVG data URL and a canvas blob). |
| `font-src 'self'` | Self-hosted Geist fonts. |
| `connect-src 'self' https://raw.githubusercontent.com` | Data files from our origin; html-to-image fetches the sprites to inline them during PNG export. |
| `object-src 'none'` | No plugins. |
| `base-uri 'self'` | Stops an injected `<base>` from redirecting relative URLs. |
| `form-action 'self'` | Forms can only submit to us (the app has none that submit). |
| `frame-ancestors 'none'` | No framing (clickjacking). Header only. `X-Frame-Options: DENY` covers old browsers. |
| `upgrade-insecure-requests` | Defence in depth on HTTPS hosts. Verified harmless on `http://localhost`: `vite preview` and the e2e suite (Chromium) still load every resource with it in the meta tag. |

Other headers:

| Header | Value | Why |
| --- | --- | --- |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains` | HTTPS only for two years. Add `preload` and submit to hstspreload.org only once the final domain is settled: preload is hard to undo. |
| `X-Content-Type-Options` | `nosniff` | No MIME sniffing of data files or scripts. |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Cross-origin requests (sprites, external links) see only the origin, never a `/share?t=…` payload. Also set via `<meta name="referrer">`. |
| `Permissions-Policy` | every powerful feature `()`, clipboard `(self)` | The app needs only the clipboard (copy share link / Showdown export). |
| `Cross-Origin-Opener-Policy` | `same-origin` | Isolates the browsing context from cross-origin openers/popups. |
| `X-Frame-Options` | `DENY` | Legacy counterpart of `frame-ancestors`. |

Caching: `/assets/*` (Vite content-hashed) and hashed data files are `public, max-age=31536000,
immutable`; `/`, `/index.html` and `/data/manifest.json` (which name the hashed files) are
`no-cache`.

Every path except `/assets/*` and `/data/*` is rewritten to `/index.html`, so deep links load the app
while a missing hashed file is a real 404. Vercel checks the filesystem first.

## Updating the inline-script hash

The hash covers the inline `<script>` in `index.html` byte for byte, from the newline after
`<script>` to the indentation before `</script>`. Any edit, including reformatting, changes it.

```sh
node scripts/csp-hash.ts --write   # rewrites the hash in index.html and vercel.json
node scripts/csp-hash.ts           # checks; exits 1 with a hint if anything disagrees
```

To change another directive, edit the `<meta>` in `index.html` first, then make the same change in
`vercel.json`; the unit test fails until both agree (apart from `frame-ancestors` and
`upgrade-insecure-requests`, which only the header must carry).

The dev server (`npm run dev`) strips the CSP meta tag (see `vite.config.ts`), because Vite's
inline React Refresh preamble cannot be allowed by hash. `vite build` and `vite preview` keep it.

## Sourcemaps

`build.sourcemap` is `false`: production builds write no `.map` files, because the whole
`dist/` folder is deployed. Debug with the dev server, which keeps full sourcemaps. If an
error tracker is added later, emit `'hidden'` maps, upload them in CI and delete them before
deploying.
