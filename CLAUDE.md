# Energy Panel

FSANZ alcohol energy statement generator and label preflight, built by Komms-Haus from
**Build Brief 01** (25 September 2026). The tool turns a producer's values into the prescribed
`ENERGY INFORMATION` table as press-ready artwork. It formats the statement; the producer remains
responsible for compliance, and every screen must say so.

## Status

| Session | Work                                                                                        | State              |
| ------- | ------------------------------------------------------------------------------------------- | ------------------ |
| 1       | Monorepo, `rules/fsanz-energy-statement.json`, `packages/panel` SVG builder, golden fixture | Done (rules 1.1.0) |
| 2       | PDF export with pdf-lib, outlined text, PDF/X-4 metadata; proof sheet                       | Done               |
| 3       | SvelteKit generator, live preview, validation states, export bar; preview deploy            | Done (see Deploy)  |
| 4       | D1 migrations, magic-link auth (Resend), SKU records, exports to R2                         | Done (see Deploy)  |
| 5       | Stripe Checkout and Portal, webhooks, entitlements                                          | Done (see Billing) |
| 6       | Printer profiles, subdomain routing, branding, job history                                  | Next               |
| 7       | Checklist from `rules/anz-label-elements.json`, tick record, CSV export                     |                    |
| 8       | Accessibility pass, error copy, rate limiting, logging, production deploy                   | Part (see below)   |

Session 8's release work was started ahead of 6 and 7 (Kami, 26 December 2026), so that the
generator can sell: deleting SKUs and accounts, the storage period of exported files, rate limits
on sign-in, previews and exports, and an error page. Terms, privacy statement and the go-live
settings remain (see Open items).

**Rules status (1.1.0): all 25 rules verified.** Against the Code amendment (Gazette FSC 181,
Amendment No. 241), FSANZ's compilation of the Code (April 2026), the FSANZ guidance of February
2026 and the Wine Australia fact sheet v1.2; each source records the SHA-256 of the copy read and
each rule a locator (section, clause or page). `ethanol_density_g_per_ml` (0.789), which no
regulatory source states, was accepted by Komms-Haus as a physical constant on 30 September 2026.
Rules 1.1.0 (5 October 2026, after the repository audit) set `kj_per_cal` to the Code's 4.18
(Schedule 11, S11—2(4)) in place of 4.184, and add `package_standard_drinks` (Standard 2.7.1—4)
and `alcohol_energy_kj_per_g` (29, S11—2(2)). Should a rule ever lose its verification,
`pnpm rules:check --strict` fails and every `buildStatement` result carries a `RULES_UNVERIFIED`
note.

The sources corrected Build Brief 01 in three places, now reflected in code and rules:

- **Standard drinks sit in the serving-size line**, in brackets: `Serving size: 60 mL (1 standard
drink)`. There is no separate "Standard drinks per serving" line (Standard 2.7.1—4B(3)).
- **Standardised alcoholic beverages need the statement at any ABV**, including versions under
  0.5% (Standard 2.7.1—2; guidance p. 1). Below 0.5% ABV the input `standardised_beverage`
  decides: true renders, false blocks as not required, unset blocks until confirmed.
- **Existing duties**: only the separate statement of standard drinks in the package is required
  elsewhere, and it must not appear inside the energy statement (Standard 2.7.1—4(1A)). The
  brief's "alcohol content" is not in these sources and was dropped from the rule.

## Layout

```
rules/fsanz-energy-statement.json   regulatory values, each with sources and verified_at
packages/rules/                     schema (zod), loader, verification status, rules:check CLI
packages/panel/                     buildStatement(): compute, validate, lay out, outline, SVG
  src/export.ts, pdf.ts, proof.ts   artwork exports (SVG, PDF) and the A4 proof sheet
  src/raster.ts, png.ts, preview.ts server-side preview: watermarked greyscale PNG
  src/settings.ts                   product settings the browser may load (@energy-panel/panel/settings)
  fonts/                            pinned IBM Plex Sans Regular OTF (v3.005) + OFL licence
  src/font/*.generated.ts           glyph outlines and kerning (pnpm glyphs:build; never edit)
  scripts/check-pdfs.ts             Poppler preflight of the exports (pnpm pdf:check)
test/fixtures/                      golden inputs (*.json) and reviewed artwork (*.svg, *.pdf)
apps/api/                           Hono API under /api; routes in src/routes (statement, auth, skus, billing)
  src/spots.ts                      where the entered values stand on the statement; an unfinished one
  src/retention.ts                  storage periods and the clean-up that applies them
  src/store.ts, export-files.ts     D1 queries (always scoped to the account); export rendering, hash, replay
  src/billing/                      products (lookup keys), Stripe client and signatures, entitlements, stand-in
  test/                             Vitest against a local D1 and R2 (wrangler getPlatformProxy)
apps/web/                           SvelteKit: generator, sign-in, SKU list; one Worker with static assets
  src/app.css                       colours, type and the shapes every screen uses
  src/lib/steps.ts                  the three steps: what each asks for, what is missing, the checks
  src/lib/drinks.ts                 an example for each drink; what a panel width covers of the package
  src/lib/screen.svelte.ts          how many CSS pixels make a millimetre on this screen
  tests/                            Playwright: generate flow, sign-in, SKUs, payments, axe-core
migrations/                         D1 schema, applied in order by wrangler d1 migrations apply
scripts/                            secrets check, rules-change guard (node:test tests beside them)
```

## Commands

```
pnpm install            also points git at .githooks (pre-commit secrets check)
pnpm check              everything CI's check job runs, in order (the web job is pnpm build + e2e)
pnpm dev                the generator at http://localhost:5173 (Vite; API included)
pnpm build              build the Worker (apps/web/.svelte-kit/cloudflare)
pnpm db:migrate:local   apply migrations/ to the local D1 database that dev, preview and e2e use
pnpm e2e                Playwright against the built Worker in workerd (wrangler dev on :8787)
pnpm test               Vitest in packages, node:test for scripts
pnpm typecheck          tsc (TypeScript 7), package source checked without Node types
pnpm rules:check        validate the rules file; list unverified rules (--strict to fail on them)
pnpm fixtures:update    regenerate test/fixtures/*.svg and *.pdf; review the renders before committing
pnpm glyphs:build       regenerate glyph data after changing the charset or fonts
pnpm pdf:check          pdffonts and pdfinfo over every PDF variant (needs poppler-utils)
```

## How the panel works

`buildStatement(inputs, options, rules) -> { svg, warnings, exportable, values, metrics, options }`
in `packages/panel/src/build-statement.ts` is pure and deterministic: the same inputs, options and
rules give byte-identical SVG.

- **Inputs and options are snake_case** to match the D1 `skus` columns and `exports.inputs_json`,
  so a stored record replays unchanged. Store the returned (resolved) `options`, not the request.
- **`svg` is null whenever a finding has severity `block`.** `values` and `metrics` are still
  returned when computable, for the preview. Findings use the codes in `src/types.ts`; messages
  are user-facing copy.
- **Formulas** (brief section 7) live in `src/compute.ts`; every constant comes from the rules file.
- **Rounding** (`src/decimal.ts`) works on the decimal value, half up: 84.85 → 84.9, and 39.45 →
  39.5. Energy is reduced to at most three significant figures and never gains trailing zeros
  (12.04 → 12, not 12.0). Standard drinks per serving are accurate to one decimal; whole numbers
  drop the ".0" as in the FSANZ example (`standard_drinks_trim_trailing_zero`), and exactly 1
  takes the singular "standard drink". The reminder of standard drinks in the package (never in
  the panel) follows Standard 2.7.1—4(2): one decimal place up to 10, the nearest whole number
  above (a 30 L keg at 5% is 118.35 → 118), and none at 0.5% ABV or less.
- **Energy plausibility**: alcohol alone gives ABV × 0.789 × 29 kJ per 100 mL, so a kJ value more
  than 3% below that is flagged `ENERGY_BELOW_ALCOHOL` (a warning): usually a per-serving or Cal
  figure typed into the kJ per 100 mL field. The generator never calculates energy itself.
- **Layout** (`src/layout.ts`) follows the prescribed format (Standard 2.7.1—4B(3)): a bordered
  box, heading centred and not bold, servings and serving-size lines, a rule, the column
  headings, a rule, the Energy row; no rule under the heading, no rules between columns. "kJ
  (Cal)" sits on one line when both cells fit, otherwise Cal goes under kJ in both. Proportions
  are ours: type = width ÷ 22 (larger than the FSANZ example's, for small labels), rules 0.5 pt
  at 50 mm and never below the rules minimum (0.25 pt), drawn as filled rectangles so they scale
  with the artwork. Lines never break inside brackets or between a number and its unit.
- **Text is outlined** from glyph data generated from the pinned OTF; no font reaches the
  artwork. Characters outside `src/font/charset.ts` are rejected, never dropped.
- **SVG**: 1 user unit = 1 mm, `width`/`height` in mm, viewBox equal to the panel bounds, only
  `path` elements with M/L/C/H/V/Z. Colour variants: black `#000000`, white `#FFFFFF`, spot
  (previews black, tagged `data-spot-colour="Panel"`; the PDF export makes the separation).

## How the exports work

`exportArtwork(inputs, options, rules, { format, issuedOn, org, sku, outputIntent? })` in
`packages/panel/src/export.ts` returns `{ fileName, mediaType, bytes }`, or throws
`ExportBlockedError` carrying the blocking findings. `buildProofSheet(inputs, options, rules,
details)` in `src/proof.ts` does the same for the A4 proof. Both are deterministic: the same
arguments give byte-identical files, and the golden tests compare `test/fixtures/*.pdf` byte for
byte.

- **Formats**: `svg` (the `buildStatement` SVG), `pdf` (PDF 1.6 prepared to PDF/X-4 rules) and
  `pdf14` (PDF 1.4, for workflows that ask for EPS). The page is the panel: MediaBox, TrimBox and
  BleedBox all equal its bounds, so a 35 mm panel is 99.2126 pt wide.
- **Free previews are pixels only** (decision D3): `exportPreviewImage` gives a 300 dpi greyscale
  PNG with the PREVIEW mark burned in, and a preview proof (`{ watermark: true }`) draws both
  panels as 300 dpi images. Vector artwork is never watermarked, so there is no mark to delete
  and no vector panel to lift out of a free file.
- **No fonts, same geometry as the SVG.** `src/pdf.ts` writes the content streams itself; pdf-lib
  only assembles the document, because its drawing API adds font resources. One matrix maps
  layout millimetres (y down) to points (y up), so the PDF paths carry the SVG's exact numbers,
  and the tests compare them.
- **Colour**: black is CMYK 0/0/0/100; white is CMYK 0/0/0/0, which knocks out to the substrate
  (a job printed with white ink needs the spot variant, mapped to the printer's white); spot is
  100% of the Separation "Panel", whose alternate previews black.
- **Reproducible**: every date comes from `issuedOn`, the document ID is a fingerprint of the
  content, object streams are off, and pdf-lib's fixed `%PDF-1.7` header is patched to the
  declared version (one byte, so no cross-reference offset moves).
- **PDF/X-4 is claimed only with an output intent.** `GTS_PDFXVersion` and `/OutputIntents` are
  written when the request carries an `OutputIntent` (condition identifier, description,
  registry and the CMYK ICC profile). A PDF/X-4 file must embed its printing condition, so
  without one (the default until D7 is decided) the file follows the X-4 rules but claims nothing.
- **Proof sheet** (brief section 8): A4 with the panel at actual size and enlarged 2× (1.5× for
  wide panels, none when neither fits); white panels sit on a 0.8 K backdrop. Then the values
  table (entered, chosen and calculated), the findings as notes, rules version, issue date,
  producer, the printer's name and footer when given, and the responsibility statement. Its text
  is outlined like the artwork, so it needs no fonts but cannot be searched.
- **`pnpm pdf:check`** runs Poppler over both PDF flavours and the proof of every golden fixture
  (all three colours and a 35 mm panel among them): `pdffonts` must list no fonts, and `pdfinfo`
  must read one page of the declared version whose boxes measure the panel. CI installs
  poppler-utils; locally the check skips with a notice when Poppler is missing.

## How the screens look

The interface follows the direction "Printed size" that Kami chose on 27 December 2026 (decision
D14, in place of the drawn containers of D13).

- **The idea**: the statement is the subject of every screen, at the size it prints. On the first
  screen, the Print step and the Files step it lies on red as a white sheet between crop marks
  (`Sheet.svelte`, one millimetre is `--mm`).
- **Printed size** (`TrueSize.svelte`, `src/lib/screen.svelte.ts`): browsers do not know how large a
  screen is, so the scale is set by matching a bracket with the short side of a bank card (53.98 mm,
  ISO/IEC 7810) and remembered in the browser. Until then it starts from what is usual.
- **The red line**: each number field leads to the place its number prints at (`follow` and
  `drawLine` in `+page.svelte`). The places are elements with `data-spot`, set from the `spots` of
  `/api/preview`, or in `Blank.svelte` while numbers are missing.
- **Colour**: white, black and one red (`--red` in `src/app.css`, dark enough for white text by WCAG
  AA). `--tint` marks a box to type in; `--block` is for a value to correct.
- **Typefaces**: Bodoni Moda for headings and typed numbers, Instrument Sans for everything else,
  served from `static/fonts` (the policy in `svelte.config.js` allows no other origin). The statement
  keeps IBM Plex Sans (D4), also in `Blank.svelte`.
- **Shapes, one meaning each**: a black bar with an arrow (`.primary`) leads on; an outlined bar
  (`.secondary`) and underlined text (`.link`) are other actions; a tinted box with a red line under
  it (`Field.svelte`) takes a typed value; round pills (`Choice.svelte`) offer a choice.
- **Steps**: Numbers, Print, Files, in the header while a label is made; the navigation is then in
  the menu. The address names the step (`/#numbers`), so Back and Forward move between them, and the
  names of the earlier four steps still open. The values stay in the tab (`sessionStorage`) across a
  reload. The button of a step says what is still to enter; it checks the step from the form alone
  (`gaps`), and the API's findings then have the last word.
- **Phones** (under 900 px): the statement stands above the questions, the navigation is in the menu
  and the step's button stands at the bottom. `static/manifest.webmanifest` and the icons beside it
  let the app be installed; there is no service worker, so it needs a connection.
- **Words**: a SKU is called a label on screen. Servings per package and Cal are worked out, never
  asked for; a label saved with typed ones says so and offers the calculated figures.
- **The standard** (`/standard`) explains the statement line by line from the rules file, on the same
  example image as the first screen. **Prices** (`/billing`) reads Stripe's prices and shows the
  listed ones (D2) until they are set up.

## How the generator works

One Cloudflare Worker (decision D9) serves the prerendered generator page from static assets and
the API under `/api`, where `apps/web/src/routes/api/[...path]/+server.ts` hands every request to
the Hono app in `apps/api`. The page is built from the rules file at build time; the browser never
loads the rules loader or the renderer.

- **The live preview is pixels, never vector artwork** (decision D8). The page posts its inputs to
  `POST /api/preview`, which returns the statement's values and findings (without the SVG) and a
  greyscale PNG with the PREVIEW mark burned in, rendered at the screen's density
  (`src/raster.ts`: exact-area anti-aliasing, non-zero winding). It also returns `spots`, the place
  of each entered value on the image in per cent, and `partial`, the lines an unfinished statement
  can already fill in (`src/spots.ts`). The example on the first screen has fixed values
  (`generatorExample`) and is the only image without the mark.
- **Free tier (D3)**: `POST /api/export` returns the watermarked PNG and preview proof, once per
  browser (cookie `ep_free_export`, HttpOnly), to visitors who are not signed in, and at most 3 a
  minute per IP (the `FREE_EXPORT_LIMIT` rate-limit binding; not on localhost). The files exist
  only in the page, so it offers them as one zip and asks before the visitor leaves without them.
  Signed in, the export goes through the account instead (see accounts), and print-ready files
  are bought (see billing).
- **Validation states** come from the panel's findings: field messages appear once a field has
  been left (or its step asked to go on), the button of the step says what is missing, and
  the list above it shows what blocks and what to look at. Asking for files too early opens the
  step with the gap.
- **API hygiene**: JSON only (415 otherwise), cross-site `Origin` refused, 16 KB body limit,
  `Cache-Control: no-store`, and logs carry the event name and export id only.
- **CPU**: a preview costs about 6–20 ms of CPU and a free export about 140 ms, above the Workers
  Free plan's 10 ms per request, so the account needs Workers Paid.

## How accounts work

- **Sign-in** (brief section 5): `POST /api/auth/request` emails a single-use link valid for 15
  minutes, at most 5 an hour per address. The token rides in the URL fragment
  (`/sign-in/confirm#token=…`), which never reaches a server or its logs, and the confirm page
  posts it only when its button is pressed, so a mail scanner that opens links cannot use it up.
  Only SHA-256 hashes of tokens and session ids are stored. The session is the `ep_session`
  cookie (HttpOnly, Secure, SameSite=Lax, 30 days); `GET /api/auth/me` answers `{ account: null }`
  for visitors. Values entered before signing in wait in the browser for an hour and fill the
  generator once signed in (`src/lib/draft.ts`).
- **Mail**: Resend when `RESEND_API_KEY` (a secret) and `MAIL_FROM` are set. `MAIL_TRANSPORT=outbox`
  keeps messages in memory for local work and the browser tests, readable at
  `/api/dev/outbox?to=<email>` on localhost only. With neither, sign-in answers "not available
  yet" (503). Locally: `pnpm db:migrate:local`, then put `MAIL_TRANSPORT=outbox` in
  `apps/web/.dev.vars` (git-ignored) for `pnpm dev`, or pass `--var MAIL_TRANSPORT:outbox` to
  `wrangler dev`.
- **SKU records** (brief section 3): a SKU holds the inputs as entered (drafts may be incomplete),
  the panel options, product name, producer and vintage or batch. The producer is per SKU, so a
  designer or printer can work for several producers; the account's organisation fills it in for
  new SKUs. Every query takes the account id, so no account reaches another's rows. The generator
  saves SKUs and opens them from the list at `/?sku=<id>`.
- **Exports**: exporting a signed-in SKU saves it first, renders its files (print-ready: SVG, PDF,
  PDF 1.4 and proof; preview: PNG and proof), stores them in R2 under
  `exports/<account>/<export>/<file name>` and writes an `exports` row: inputs, resolved options,
  names, rules version, issue date and output hash. The output hash is SHA-256 over each file's
  name and SHA-256; `replayExport(record, rules)` renders a record again and must reproduce it
  (brief section 9). An account has one free watermarked export (D3); print-ready exports are
  paid for (see billing). What pays is checked first and spent only in the D1 batch that writes
  the row (`commitExport`), so a failed export costs nothing, two at once cannot both use the last
  credit, and the files of an export that was not recorded are deleted.
- **SKU list** (`/skus`, "My labels" on screen): each SKU's last export date and rules version, with CSV
  downloads of the list (`/api/skus.csv`) and of every export (`/api/exports.csv`). Text cells a
  spreadsheet would read as a formula are prefixed with an apostrophe. Checklist completion joins
  the list in session 7.
- **Deleting** (`DELETE /api/skus/:id`, `POST /api/account/delete`): a SKU goes with its exports
  and files; an account goes with everything stored for it, once its email address is typed. Files
  are deleted before the rows, so a failure can be repeated and leaves no file without a record. An
  account whose plan would still be charged is refused (Stripe is asked first); one cancelled at
  the end of its period may go. Unused bought exports go with it. Stripe keeps its customer and
  invoices. A Checkout page left open while the account is deleted can still be paid: its event
  logs `stripe_unmatched`, and the payment needs refunding in Stripe.
- **Storage period** (`src/retention.ts`): files of free previews are kept 90 days and print-ready
  files seven years; the export record stays. The date is shown with each export and enforced when
  a file is asked for (410). The clean-up deletes the files, old sign-in links, ended sessions and
  old Stripe event ids. It follows an API request, at most hourly per Worker instance, because the
  SvelteKit Worker has no scheduled handler; with no traffic nothing is removed until the next
  request.
- **Logs** carry event names and ids only: no email addresses and no input values.

## How billing works

- **What is sold** (D2, `apps/api/src/billing/products.ts`): one print-ready export (A$12), the
  Producer plan (A$24 a month) and the Printer plan (A$240 a month, on sale from session 6), GST
  included. Amounts live in Stripe on prices found by lookup key (`energy_panel_export`,
  `energy_panel_producer_monthly`, `energy_panel_printer_monthly`); `GET /api/billing` shows them
  as Stripe has them, and nothing is for sale while a price is missing.
- **Stripe** (`src/billing/stripe.ts`): seven REST calls through fetch, pinned to API version
  `2026-09-30.endive`, no SDK. A subscription's period is read from its first item (the API moved
  it there in 2025). Checkout is hosted by Stripe; payment methods come from the dashboard, since
  the pinned version takes no `payment_method_types`. A single export asks Checkout for a tax
  invoice; a plan gets one with every payment. `STRIPE_TAX_RATE_GST` adds the GST rate to each
  line, so receipts and invoices show the GST part.
- **Checkout** (`POST /api/billing/checkout`): signed in only. One Stripe customer per account
  (idempotency key per account). A single export bought from the generator returns to its SKU
  (`/?sku=…&checkout=complete`); a plan returns to `/billing`. The page waits for the webhook,
  which can trail the redirect by seconds, and offers nothing more to buy meanwhile. Before a
  plan's checkout the account's subscriptions are read from Stripe, so a plan paid in another tab
  is found before its webhook arrives; a plan's session expires after 31 minutes.
- **Webhook** (`POST /api/stripe/webhook`): the raw body's `Stripe-Signature` is checked (HMAC-SHA256,
  five minutes' tolerance, constant-time) before anything is read. Each event names an object that
  is fetched from Stripe again, so a late or repeated event acts on the current state. A paid
  Checkout Session is recorded once in `purchases` (keyed by session); a single export's credit is
  granted in the same D1 batch and marked by `credited_at`, so a failure leaves neither and
  Stripe's retry grants it. Subscription events set `accounts.plan` and the status, period end and
  cancellation. News about an earlier subscription never undoes the current one; a second live
  plan on one account is logged as `stripe_second_subscription`. Handled event ids are kept in
  `stripe_events`. Body limit 512 KB here, 16 KB elsewhere.
- **Entitlements** (`src/billing/entitlements.ts`): a print-ready export (`edition: "print"`) is paid
  for by an active, trialing or past-due plan, or by one credit, spent with the export row (see
  accounts); otherwise 402. A plan whose period ended more than two days ago without news is
  checked with Stripe before refusing. Each export records its `entitlement` (free, credit,
  subscription), also in the export CSV.
- **Portal** (`POST /api/billing/portal`): Stripe's Customer Portal for changing or cancelling the
  plan, the card and invoices; it needs the portal settings saved in the Stripe dashboard.
- **Locally**: `STRIPE_TRANSPORT=fake` (localhost only) puts a stand-in in Stripe's place, with
  checkout and portal pages at `/api/dev/stripe/…` and the same events through the same handler.
  The browser tests use it; put it in `apps/web/.dev.vars` for `pnpm dev`.

## Deploy

The Worker is `energy-panel` (`apps/web/wrangler.jsonc`). Workers Builds deploys `main` and gives
every other branch a preview URL once the repository is connected in the Cloudflare dashboard
(Workers & Pages → Create → Import a repository), with these settings:

```
Root directory     apps/web
Build variables    NODE_VERSION=22  PNPM_VERSION=10.33.0  SKIP_DEPENDENCY_INSTALL=1
Build command      cd ../.. && pnpm install --frozen-lockfile && pnpm --filter @energy-panel/web build
Deploy command     npx wrangler d1 migrations apply DB --remote && npx wrangler deploy
Preview command    npx wrangler d1 migrations apply DB --remote --config wrangler.preview-migrations.jsonc && npx wrangler preview
```

- **D1**: `energy-panel` for production and `energy-panel-preview` for branch previews (created
  30 September 2026, Oceania). The `previews` block in `wrangler.jsonc` gives previews their own
  database and bucket, so a branch never touches production data;
  `wrangler.preview-migrations.jsonc` points the migrations command at the preview database.
  Migrations are tracked in each database's `d1_migrations` table and applied on every deploy,
  which needs the Workers Builds API token to carry **D1 Edit**.
- **R2**: buckets `energy-panel-exports-oc` and `energy-panel-exports-oc-preview`, created on
  5 October 2026 with the Oceania location hint (`wrangler r2 bucket create <name> --location oc`),
  beside the D1 databases. A hint is honoured only the first time a name is used, so the earlier
  `energy-panel-exports` and `energy-panel-exports-preview`, placed in eastern North America, could
  not be moved; they are empty and can be deleted once nothing deploys with them. A location hint
  is best effort, not a residency guarantee. R2 must be enabled on the account and both buckets
  must exist before a deploy, or `wrangler deploy` fails, as the Workers Builds of `main` up to
  097cc14 did. Migrations 0001 to 0003 were applied to both databases on 5 October 2026 through
  the Cloudflare API and recorded in `d1_migrations`; since then the deploy command carries the
  migrations step and the build token D1 Edit.
- **Rate limiting**: the `ratelimits` bindings need no setup beyond the deploy. A minute allows, per
  IP address, 3 free exports (`FREE_EXPORT_LIMIT`), 10 sign-in requests (`SIGN_IN_LIMIT`: links
  asked for and followed) and 240 previews (`PREVIEW_LIMIT`), and per account 20 exports
  (`ACCOUNT_EXPORT_LIMIT`). Branch previews and localhost are not limited.
- **Mail**: `RESEND_API_KEY` as a secret (dashboard or `wrangler secret put`). `MAIL_FROM` goes in
  `vars` in `wrangler.jsonc` once the sender is decided (D10), because a deploy replaces
  variables set only in the dashboard; the sending domain must be verified in Resend.
- **Stripe**: three secret-type variables on the Worker, set by Kami in the dashboard:
  `STRIPE_SECRET_KEY` (a restricted key: Customers write, Checkout Sessions write, Customer portal
  write, Prices and Products read, Subscriptions read), `STRIPE_WEBHOOK_SECRET` (the endpoint's
  signing secret) and `STRIPE_TAX_RATE_GST` (not secret, but it differs between test and live mode,
  and secrets survive deploys). The webhook endpoint is `https://<worker>/api/stripe/webhook` on
  API version `2026-09-30.endive` with the events `checkout.session.completed`,
  `checkout.session.async_payment_succeeded` and `customer.subscription.created`, `.updated`,
  `.deleted`, `.paused` and `.resumed`. Test-mode keys until go-live; branch previews get no
  webhook, so purchases there are not confirmed.

## Conventions (brief section 11)

- TypeScript throughout; Australian English in copy and comments.
- Nothing regulatory is hard-coded: wording, thresholds and constants come from the rules file.
  Product settings (widths, layout proportions, package-word length) live in `packages/panel`.
- A PR that changes any `rules/*.json` must bump `version`, add a `versions[]` entry and set a new
  `verified_at` on each changed rule. CI enforces this (`scripts/check-rules-change.mjs`).
- Secrets: Wrangler secrets and the Cloudflare dashboard only. `.dev.vars` is git-ignored and the
  pre-commit hook plus CI block secret files and key-shaped strings.
- Generated files: `YYYYMMDD-<org>-<sku>-energy-panel-<width>mm.<ext>`, with org and SKU slugged
  to lower-case ASCII (`Château Lune` → `chateau-lune`). Where the convention alone would give two
  files one name, suffixes follow the width: `-white`, `-spot`, `-pdf14`, `-proof`.
- Logging: no input values in logs beyond the export id.
- Golden fixtures change only on purpose: rerun `pnpm fixtures:update`, render and compare.

## Decisions (brief section 12)

Defaults apply until Kami records otherwise.

| #   | Decision                | Applied default                                         | Needed by |
| --- | ----------------------- | ------------------------------------------------------- | --------- |
| D1  | Working name and domain | "Energy Panel" (repository is `energy-label`)           | session 3 |
| D2  | Pricing                 | A$12 export; A$24, A$240 a month; GST in (Kami, 1 Oct)  | session 5 |
| D3  | Free tier               | one watermarked export per browser, and per account     | session 3 |
| D4  | Typeface in exports     | IBM Plex Sans, outlined (applied)                       | session 1 |
| D5  | New Zealand rules       | same rules file, `jurisdictions: ["AU","NZ"]` (applied) | session 1 |
| D6  | Printer white-label     | subdomain only                                          | session 6 |
| D7  | PDF/X-4 output intent   | none: X-4 rules followed, no X-4 claim (see exports)    | session 4 |
| D8  | Live preview            | server-rendered, watermarked PNG (Kami, 30 Sep 2026)    | session 3 |
| D9  | Hosting                 | one Worker with static assets, not Pages (Kami, 30 Sep) | session 3 |
| D10 | Sign-in email sender    | to be decided; sign-in shows "not available yet" (Kami) | go-live   |
| D11 | Plans                   | unlimited exports; Printer plan from session 6 (Kami)   | session 5 |
| D12 | Storage of files        | previews 90 days, print-ready seven years (default)     | go-live   |
| D13 | Interface               | bands as servings, colour by drink (replaced by D14)    | go-live   |
| D14 | Interface               | Printed size (Kami, 27 Dec 2026)                        | go-live   |

## Open items

- Connect the repository to Workers Builds (see Deploy) for the preview URL, and move the
  account to Workers Paid (see CPU above). Before session 4 deploys: enable R2, create both
  buckets, give the build token D1 Edit and set the deploy and preview commands above.
- Sign-in stays unavailable until D10: a verified sending domain in Resend, `RESEND_API_KEY`
  and `MAIL_FROM`.
- Payments stay unavailable until Stripe is set up (test mode first): products with the lookup
  keys, the GST tax rate, Customer Portal settings, the webhook endpoint, and the three secrets
  (see Deploy). Live mode needs the Stripe account activated and live keys at go-live.
- Refunds are made in the Stripe dashboard; a refunded single export's credit is not taken back
  (no `charge.refunded` handling), so check unused credits when refunding.
- Whether sales to New Zealand buyers should carry Australian GST is a question for Komms-Haus's
  accountant: the GST rate applies to every checkout as configured. Stripe charges for each
  invoice it creates for a single export.
- Print-ready exports follow the PDF/X-4 rules but claim nothing until D7 is decided.
- The free export has a per-IP burst limit (3 a minute), not a daily one, and no Turnstile; with
  its files pixels only, it no longer protects paid exports.
- Terms of use and a privacy statement are not written; both are needed before selling, with the
  seller's name, ABN and contact address. The privacy statement must give the storage periods in
  `src/retention.ts`.
- Beverage presets set the package word; "can" for beer and "bottle" for cider are guesses to confirm.
- D7 needs a printing condition and a CMYK ICC profile licensed for embedding (printer profiles
  could supply their own from session 6). Once chosen, run an X-4 export through a preflight
  such as Acrobat or callas pdfToolbox; the tests only use a stand-in profile.
- Print a 35 mm panel at 100% and measure it: 35 mm ± 0.2 mm (brief acceptance). The file side
  is checked by `pnpm pdf:check`; the printer side needs paper.
- The FSANZ example states no ABV; the golden fixture uses 21.1% (1.0 standard drink per 60 mL).
- Optional Code features not offered yet: expressing under 40 kJ as "LESS THAN 40 kJ"
  (Standard 2.7.1—4C(4)) and percentage daily intake (2.7.1—4D).
- No minimum type size applies beyond general legibility (guidance p. 6; fact sheet p. 7), so
  `min_type_size` is null by design; the check stays in place should that change.
- Session 3 presets: the fact sheet (p. 5) cites Department of Health serves of 100 mL
  (standard) and 150 mL (restaurant) for wine and 60 mL for fortified wine.
