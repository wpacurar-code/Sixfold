# Security headers and Content-Security-Policy

Sixfold is a static SPA with no backend, so its HTTP hardening is a set of response headers plus a
Content-Security-Policy. The host is not chosen yet, so the same policy ships in three forms:

| File                                       | Used by                          | Carries                                    |
| ------------------------------------------ | -------------------------------- | ------------------------------------------ |
| `index.html` `<meta http-equiv>`           | every host, incl. GitHub Pages   | CSP only (no `frame-ancestors`)            |
| `public/_headers` (+ `public/_redirects`)  | Netlify, Cloudflare Pages        | full header set, caching                   |
| `vercel.json`                              | Vercel                           | full header set, caching, SPA rewrite      |

`node scripts/csp-hash.ts` checks that the three agree, and `scripts/__tests__/csp-hash.test.ts`
runs the same check in CI. `e2e/security.spec.ts` serves the production build with the
`public/_headers` set applied and fails on any CSP violation or console error, across every page
and overlay (including PNG export and clipboard).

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

Other headers (`public/_headers`, `vercel.json`):

| Header | Value | Why |
| --- | --- | --- |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains` | HTTPS only for two years. Add `preload` and submit to hstspreload.org only once the final domain is settled: preload is hard to undo. |
| `X-Content-Type-Options` | `nosniff` | No MIME sniffing of data files or scripts. |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Cross-origin requests (sprites, external links) see only the origin, never a `/share?t=…` payload. Also set via `<meta name="referrer">` for hosts without headers. |
| `Permissions-Policy` | every powerful feature `()`, clipboard `(self)` | The app needs only the clipboard (copy share link / Showdown export). |
| `Cross-Origin-Opener-Policy` | `same-origin` | Isolates the browsing context from cross-origin openers/popups. |
| `X-Frame-Options` | `DENY` | Legacy counterpart of `frame-ancestors`. |

Caching: `/assets/*` (Vite content-hashed) and hashed data files are `public, max-age=31536000,
immutable`; `/`, `/index.html` and `/data/manifest.json` (which name the hashed files) are
`no-cache`. On Netlify and Cloudflare Pages, a header set by several matching `_headers` rules has
its values **combined**, so the rules there never overlap: `/data/vg/*` is immutable, while the
seven top-level `/data/*.<hash>.json` files keep the host's default revalidation (cheap `304`s)
because no `_headers` pattern can match them without also matching `manifest.json`. `vercel.json`
uses a regex that excludes `manifest.json`, so all hashed data is immutable there.

## Updating the inline-script hash

The hash covers the inline `<script>` in `index.html` byte for byte, from the newline after
`<script>` to the indentation before `</script>`. Any edit, including reformatting, changes it.

```sh
node scripts/csp-hash.ts --write   # rewrites the hash in index.html, public/_headers, vercel.json
node scripts/csp-hash.ts           # checks; exits 1 with a hint if anything disagrees
```

To change another directive, edit the `<meta>` in `index.html` first, then make the same change in
`public/_headers` and `vercel.json`; the unit test fails until all three agree (apart from
`frame-ancestors` and `upgrade-insecure-requests`, which only the headers must carry).

The dev server (`npm run dev`) strips the CSP meta tag (see `vite.config.ts`), because Vite's
inline React Refresh preamble cannot be allowed by hash. `vite build` and `vite preview` keep it.

## Per host

### Netlify

`public/_headers` and `public/_redirects` are copied into `dist/` by the build and picked up
automatically. Build command `npm run build`, publish directory `dist`. `_redirects` holds the SPA
fallback (`/* /index.html 200`); static files still take precedence.

### Cloudflare Pages

Same `public/_headers`. Cloudflare Pages serves `index.html` for unknown paths on its own when the
project has no top-level `404.html`; it may warn about the `_redirects` fallback rule as a redirect loop and skip it, which is harmless.

Caveat: that automatic fallback also answers missing `/assets/*` and `/data/*` files with
`index.html` (status 200), which the `_headers` caching rules would then mark `immutable`. The
`/assets/*` and `/data/*` 404 rules in `_redirects` are Netlify-only. On Cloudflare Pages, add a
top-level `public/404.html` (disabling the automatic fallback) and keep the `/* /index.html 200`
rule for client routes, or verify before launch that a missing chunk returns 404.

### Vercel

`vercel.json` at the repository root: headers, caching and a rewrite of every path except
`/assets/*` and `/data/*` to `/index.html` (the filesystem is checked first, so assets and data
are served as is, and a missing hashed file is a real 404 instead of a cached `index.html`). Framework
preset "Vite", output directory `dist`.

### GitHub Pages

GitHub Pages cannot set response headers. What still applies:

- The `<meta>` CSP (everything except `frame-ancestors`) and `<meta name="referrer">`.
- HTTPS: enable *Enforce HTTPS*. GitHub sends its own HSTS for `*.github.io`; a custom domain gets
  none.

What is lost: `frame-ancestors` / `X-Frame-Options` (the app can be framed), `Permissions-Policy`,
`Cross-Origin-Opener-Policy`, `nosniff` and cache control (GitHub uses a fixed 10-minute cache).
SPA routes need the `404.html` trick: copy `dist/index.html` to `dist/404.html` in the deploy job,
so deep links like `/teams/<id>/build` load the app (served with status 404, which is harmless for
the app but not ideal for crawlers). Prefer one of the hosts above for production.

## Sourcemaps

`build.sourcemap` is `false`: production builds write no `.map` files, because every host above
deploys the whole `dist/` folder. Debug with the dev server, which keeps full sourcemaps. If an
error tracker is added later, emit `'hidden'` maps, upload them in CI and delete them before
deploying.
