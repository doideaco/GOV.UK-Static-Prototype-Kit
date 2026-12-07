# December 2026 security update

## Upstream changes reviewed

GOV.UK Prototype Kit [14.0.4](https://github.com/alphagov/govuk-prototype-kit/releases/tag/v14.0.4) fixes URL traversal and session tampering. We reviewed the code in [2769](https://github.com/alphagov/govuk-prototype-kit/pull/2769) and the corresponding [2770](https://github.com/alphagov/govuk-prototype-kit/pull/2770).

The upstream fix restricts request-time template rendering to the application's views directory and encodes strings when writing server-side session JSON files. Those subsystems do not exist here: Eleventy generates pages at build time, hosting serves static files, and prototype answers live in the browser. No Express migration, server session store or upstream package installation is needed. Encoding strings as Base64 is not encryption and is not a replacement for this kit's encrypted export.

This architectural difference means the specific upstream rendering/session-file chain is absent. It is not a general assertion that the static kit is immune to vulnerabilities or that an incident cannot affect its users.

## Changes in this patch

- The static preview/test server rejects malformed encodings, NUL/control characters, backslashes and parent/dot path segments. It checks real paths as well as directory boundaries so symlinks cannot serve files outside the selected output folder. Invalid requests return an error without crashing the server.
- Preview accepts GET/HEAD only and binds to localhost. Both `npm run preview` and `npm run preview:encrypted` use this server. `npm run dev` still uses Eleventy's development server; deployed Pages sites use GitHub's servers.
- Form serialization and answer storage reject `__proto__`, `prototype` and `constructor`. Storage sanitizes both reads and writes. Restoration and routing ignore inherited properties. Ordinary text remains ordinary text; it is not executed as a template.
- `ws` is updated within its existing dependency range from 8.22.0 to 8.23.1. The separate [GHSA-37g9-w4hg-h9qr](https://github.com/advisories/GHSA-37g9-w4hg-h9qr) affects versions below 8.23.0 in the 8.x line. It is a WebSocket memory-exhaustion issue; the browser prototype still has no WebSocket booking backend.

Encryption format, key derivation, passphrases and publishing mode are unchanged. No session passwords need rotating solely because of these source changes; follow any separate incident instructions if your environment or credentials were affected.

## Applying the update to an existing prototype

Apply the patch or merge its release, preserving authored pages and unrelated changes. Run `npm ci` from the updated lockfile. Run `npm run check`, `npm run test:e2e`, `npm run test:subpath`, `npm run test:gate` and `npm run test:encrypted`. The encrypted suite includes Chromium desktop/mobile and WebKit. Pick unused test ports via `TEST_PORT` if necessary.

Check changed form field names: the three reserved property names above are now ignored and should be renamed if previously used. Existing normal fictional answers are retained. Browser answers remain user-editable prototype data and must never authorize a real action.

Existing deployments and demo snapshots do not update themselves. Rebuild/redeploy the updated source through required CI checks, keeping encrypted publishing and the existing secret. Refresh the kit source snapshots separately after accepting the patch. Do not copy unrelated CMS work into this security update.

## Verification

Regression tests cover raw/encoded traversal, file/directory symlink escapes, malformed requests followed by a healthy request, ignored query parameters, rejected write methods, storage sanitization, inherited rule properties, and browser form serialization/restoration. The normal root/subpath, demo gate, encrypted journeys and accessibility checks remain in place.

A clean install and `npm audit` on 3 December 2026 reported zero known vulnerabilities after the targeted `ws` update. This is a point-in-time dependency check, not a full security audit.
