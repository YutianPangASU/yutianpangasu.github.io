# Site operations — yutianpang.com

Live site: https://yutianpang.com — GitHub Pages (branch `main`, root),
built automatically with Jekyll from the Academic Pages template.
Domain: GoDaddy DNS → 4 GitHub Pages A records on `@`, `www` CNAME →
`yutianpangasu.github.io`. HTTPS enforced. The `CNAME` file keeps the
custom domain across pushes — do not delete it.

Previous custom single-page design: branch `custom-site`.

## Everyday updates

- **News / about**: `_pages/about.md`
- **Publications**: one Markdown file per paper in `_publications/`
  (front matter: title, category, venue, date, excerpt = the one-sentence
  intro shown in lists and on the paper's page, citation). Categories:
  manuscripts (Journal Articles), underreview, workingpapers, conferences,
  patents.
  Paper pages use `_layouts/publication.html` (styles in
  `_sass/layout/_publication.scss`). Optional front matter: `doi`, `volume`,
  `pages`, `code`, `data`, `slides` (link buttons), `highlights` (a list of
  `value` and `label`, shown as the strip of key numbers), `figure_caption`,
  `figure_alt`, and `pub_year` when the issue year differs from `date`. Figures
  in the body: `{% include pubfig.html src="/images/publications/x.webp"
  alt="..." caption="..." %}`; numbering is automatic. When a paper is accepted,
  change `category`, `venue`, `doi`, `volume`, `pages`, `citation` and `bibtex`.
- **Talks**: `_talks/`
- **CV**: `_pages/cv.md` + replace `files/Yutian_Pang_CV.pdf`; the Chinese twin `_pages/zh/cv.md` links `files/Yutian_Pang_CV_zh.pdf` (built with XeLaTeX from `academic-resume-zh.tex`, kept next to the English source)
- **Photo**: `images/profile.jpg` (square-cropped headshot; replace to update)
- **Footprint page** (`/footprint/`, travel log with maps and park photos):
  - Parks and photos: add the park to `_data/travel.yml`, drop resized photos
    (~1600px long edge) into `images/travel/<slug>/` (folders for all 63
    national parks already exist; see `images/travel/README.md`). States on
    the US map shade automatically from each park's `state` field; states
    visited without a park entry go in `_data/visited_states.yml`.
  - Everything is pickable at `/footprint/?edit`: click Interstates on the
    highway map (paste into `_data/highways.yml`), click states on the state
    map (paste into `_data/visited_states.yml`; park-derived states are
    locked), and tick national parks in the panel checklist (paste the
    generated entries into `_data/travel.yml`, then fill in visited dates).
- Push to deploy: `git add -A && git commit -m "update" && git push`
  (live in ~1 minute).

## Bilingual content (中文 / ENG)

Every reader-facing page exists twice: English at the root (`/`, `/cv/`, …)
and Chinese under `/zh/` with the same path (`/zh/`, `/zh/cv/`, …). English is
the default simply because it is what the root URLs serve; nothing is stored in
the browser and nothing redirects. The switch in the upper right of the
masthead is a plain link to the same page in the other language, computed by
`_includes/lang-switch-url.html`; on an English page that has no Chinese
counterpart (publication and talk pages) it links to the Chinese homepage. Each
page also carries `hreflang` alternates in its head.

Where things live:

- **Chinese pages**: `_pages/zh/` — `about.md` (→ `/zh/`), `cv.md`,
  `software.md`, `publications.html`, `footprint.html`. Each has `lang: zh` and
  a `/zh/…` permalink; `lang` is what flips the nav links to `/zh/…`, sets
  `<html lang="zh-Hans" data-lang="zh">`, and picks the Chinese strings in the
  shared templates. English pages need nothing extra.
- **Blog posts** are English. A post with a Chinese version keeps the post in
  `_posts/` and adds a *page* at `_pages/zh/<slug>.html` with the permalink
  `/zh` + the post's URL, so the masthead switch pairs the two; the post's
  `zh:` front matter (title, url, excerpt) makes the Chinese Blog list show the
  Chinese entry. The learning-route guide is the example:
  `assets/js/llm-guide.js` (English) and `assets/js/llm-guide-zh.js` (Chinese)
  share `assets/css/llm-guide.css` and the reader's progress.
- **Pages with heavy Liquid** (Research, Footprint) keep one body include —
  `_includes/publications-body.html`, `_includes/footprint-body.html` — used by
  both language pages, with the prose branched on `page.lang`. The selected
  publications list on the homepage is `_includes/selected-publications.md`,
  shared by both homepages because titles and venues stay in English.
- **Short strings in shared templates** (nav, sidebar, footer, contact panel,
  visitor map, publication lines): `{% include t.html en="Research" zh="科研" %}`
  renders one language at build time; leave `zh` off to fall back to English.
  Nav labels take `title_zh` in `_data/navigation.yml`; site title, author
  fields and the `publication_area` titles/descriptions/topics take `*_zh`
  fields beside the English ones in `_config.yml`.
- Chinese text is set in SimSun (`_sass/layout/_i18n.scss`), with the nearest
  Song faces as fallbacks on machines that lack it.

Adding a page: write the English one as usual, then a `_pages/zh/` twin with
`lang: zh` and the `/zh/` permalink — the switch finds it by URL. Updating the
homepage news means editing both `_pages/about.md` and `_pages/zh/about.md`.

Deliberately left in English: paper titles, author lists, journal names, and
the publication pages themselves; the US state names in the Footprint map
tooltips; the owner-only edit panel at `/footprint/?edit`; and the 404 and
sitemap pages.

## Reach-out panel (message form)

A folded "Reach out" tab sits on the right edge of every page
(`_includes/contact-panel.html`, included from `_layouts/default.html`).
Clicking it slides out a panel with name, email, a category (meeting
request, code request, other) and a message. Any link to `#contact`,
`#contact-code` or `#contact-meeting` also opens it with that category
preselected (the Software tab's "reach out" link does this), and
`/contact/` redirects to the homepage with the panel open. The panel POSTs
to the visitor worker (`worker/visitor-worker.js`, endpoint `/contact`),
which stores the message in D1 and emails it to you through Resend with
Reply-To set to the sender, so replying from Outlook goes straight back to
them. Subjects look like `[Website] [Code request] Jane Doe`, handy for an
Outlook rule. To change the categories, edit the `<select>` and `hints` in
the include and the `TOPICS` table in the worker (then re-paste the worker).

Private inbox with every message and a "mark handled" toggle:
`<worker-url>/inbox` (same admin key/cookie as the visit log; also linked from
the visit log header). Messages are kept there even if the email fails to send.

One-time setup (worker → Settings → Variables and Secrets):

1. https://resend.com account (created 2026-09-03 with `yutian.pang@outlook.com`)
   → API Keys. Add the key as secret `RESEND_API_KEY`.
2. Add variable `CONTACT_TO` = `yutian.pang@outlook.com`. It must be the
   Resend account's own address: the default sender `onboarding@resend.dev`
   delivers only there (a UT address would be rejected until the domain is
   verified, see below). No DNS change is required for this.
3. Paste the current `worker/visitor-worker.js` into the worker and Deploy.
4. Test: open https://yutianpang.com/#contact, send yourself a message, check
   Outlook (and spam) and `<worker-url>/inbox`.

Optional later:

- **Send from your own domain** (nicer sender, lets `CONTACT_TO` be any
  address such as the UT one, and needed before the worker could ever email
  visitors): Resend → Domains → Add `yutianpang.com`, add the TXT records it
  lists at GoDaddy, then set variable `MAIL_FROM` to
  `yutianpang.com <contact@yutianpang.com>`.
- **Captcha** if spam gets through the honeypot and rate limits (5 per IP per
  hour, 100 per day): Cloudflare → Turnstile → Add widget (hostname
  `yutianpang.com`, Managed). Put the secret key in the worker as
  `TURNSTILE_SECRET` and the site key in `_config.yml` under
  `contact.turnstile_site_key`, then push.

## Analytics (Google Analytics 4)

Create a GA4 property for https://yutianpang.com at
https://analytics.google.com, copy the Measurement ID (G-XXXXXXXXXX), then in
`_config.yml` set:

    analytics:
      provider: "google-analytics-4"
      google:
        tracking_id: "G-XXXXXXXXXX"

Geography reports (country / state / city): GA4 → Reports → User →
User attributes → Demographic details.

## Visitor map (bottom of the homepage)

`_includes/visitor-map.html` shows the MapMyVisitors widget
(dashboard with per-visitor IP/time/location: mapmyvisitors.com account).

Optional upgrade to a full interactive on-page map: deploy
`worker/visitor-worker.js` on Cloudflare (setup steps in that file), then set
`visitor.api` in `_config.yml` to the worker URL. Anyone can
then click dots to see visit time/city/state/country; your private IP log is
at `<worker-url>/admin?key=ADMIN_KEY`.

The per-page beacon itself lives in `_includes/visit-beacon.html` and is pulled
in sitewide from `_includes/scripts.html`, so every page counts, not only the
homepage. The worker drops repeat hits from the same IP inside 30 minutes, so
one reader browsing several pages is still one visit.

## Authenticator (one-time codes on the visit log)

The visit log at https://visits.yutianpang.com/admin can show the same
six-digit codes as a phone authenticator app. One-time setup (worker →
Settings → Variables and Secrets, both of type **Secret**):

1. `TOTP_SECRETS`: one account per line, `GitHub: SETUPKEY`, where SETUPKEY is
   the text key a site shows beside its 2FA QR code. Add a line per account.
2. `TOTP_KEY`: a passphrase of at least 8 characters, different from the
   admin key. The page asks for it before showing any code.
3. Optional, `RECOVERY_CODES`: the recovery codes the site hands out when 2FA
   is switched on, separated by spaces or new lines.
4. Optional, `RECOVERY_QA`: the security questions that unlock those codes,
   one per line as `Question | answer`, at least two. Answers ignore case,
   spaces and punctuation, so `10/25/1990` and `10251990` match, but
   `1/2/1990` and `01/02/1990` do not. The questions appear on the page, the
   answers never do.
5. Paste the current `worker/visitor-worker.js` into the worker and Deploy.

None of these values goes in this repository (it is public) or in `_config.yml`.
Codes lock again on reload and after five minutes; five wrong passphrases
from one IP lock it out for an hour. Keep each site's recovery codes somewhere
else, since this page is the only copy of the second factor unless the same
setup key is also added to a phone app.

## Counting readers in mainland China

Visitors in mainland China load the site normally, because GitHub Pages is
reachable there, and then vanish: the beacon they send goes to
`visitor-log.yutian-pang.workers.dev`, and the `*.workers.dev` domain is
blocked. The request dies with no error anywhere on the page, so a blocked
visit and no visit look identical. Confirmed on both ends: friends in China
report reaching the site without a VPN, and the log holds zero CN rows out of
532 while showing Hong Kong, which sits outside the firewall.

The fix is to give the worker a custom domain. The site's own hosting does not
change at all, so the reachability your Chinese readers already have is
untouched. **Done 2026-09-08**; the steps below are kept as a record.
`visits.yutianpang.com` is a proxied AAAA record at `100::` plus the worker
route `visits.yutianpang.com/*`, because the Add-domain dialog would not
register the hostname. The apex stays DNS-only on GitHub Pages.

1. Cloudflare → Add a site → `yutianpang.com`, free plan. Let it import the
   existing records, then change the nameservers at GoDaddy to the two
   Cloudflare gives you.
2. In Cloudflare DNS, leave the four GitHub Pages A records
   (185.199.108–111.153) set to **DNS only**, the grey cloud. This is what
   keeps the site byte-for-byte as reachable as it is today. Do not proxy the
   apex; Cloudflare's free edge is slower from China than GitHub Pages is.
3. Worker → Settings → Domains & Routes → Add → Custom domain →
   `visits.yutianpang.com`. Cloudflare creates the proxied record and the
   certificate on its own.
4. In `_config.yml`, swap the two `visitor` lines:

       visitor:
         api          : "https://visits.yutianpang.com"
         api_fallback : "https://visitor-log.yutian-pang.workers.dev"

   The fallback is only tried when the primary fails, and the worker tags the
   visits that needed it, so `/china` shows how much blocking is still
   happening.
5. Set `contact.api` to `https://visits.yutianpang.com` as well. The reach-out
   panel POSTs to the same worker, so today a Chinese reader cannot send you a
   message either. Do this step only after the custom domain resolves: the
   contact form has no fallback.

### Reading `/china`

`<worker-url>/china` (same admin key as `/admin`) splits visits into three
tiers, deliberately kept separate rather than summed:

- **In mainland China** — Cloudflare placed the IP in CN. Certain, and a
  floor: networks that cannot reach the worker never appear.
- **China-linked, VPN or overseas** — a Chinese carrier or cloud network, or a
  `zh-CN` browser running on an `Asia/Shanghai` clock. Language and timezone
  are set by the browser rather than the network, so a VPN does not hide them.
  This is the tier that matters most: mainland academics reaching an overseas
  site are usually on a VPN, and their IP says Los Angeles.
- **Possibly China** — one weak signal only. An upper bound; includes Chinese
  speakers anywhere.

The network table flags education networks. A hit carried by CERNET (AS4538),
the Chinese university backbone, is almost certainly an academic reader, which
is the signal worth watching on the faculty market.

No self-hosted tracker can give complete mainland numbers. Only analytics
hosted inside China (Baidu Tongji) would, at the cost of handing the visitor
log to Baidu.

## Tarmac demo (Software tab)

`/tarmac/` is the hosted copy of Tarmac, the live 3D airport viewer listed on
the Software tab (`_data/software.yml`, `_includes/software-list.html`). The
folder is generated, so do not edit it by hand. The source lives outside this
repository in `~/research/tarmac`; rebuild the folder from there:

    cd ~/research/tarmac
    python3 tools/build_site.py --out ../webpage/tarmac \
        --relay https://tarmac-api.yutianpang.com/api \
        --swim KDFW,KSFO,KLAX,KATL,KJFK \
        --airports KAUS,KSFO,KLAX,KJFK,KORD,KATL,KDFW,KDEN,KSEA,KBOS,KPHX,KLAS,KOKC \
        --home-label "Yutian Pang" --home-url /software/

Building heights, trees and the city within 12 km come from `cache/overture/`,
`cache/city/` and `cache/roads_far/` in the Tarmac project, fetched by its
`tools/far_roads.py` and then `tools/overture.py` (see its README). Run both first
for a new airport or after a fresh OpenStreetMap extract, then build.

`--swim` names the airports the FAA SWIM subscription covers, so the airport
list groups them; `--relay` is the live backend (see below).

Imagery, terrain and flight routes are fetched by the visitor's browser straight
from their public sources. Aircraft positions and weather cannot be: those
services send no CORS headers, and they refuse Cloudflare Workers (adsb.lol
answers 429 and adsb.fi 403, checked 2026-12-04 with `/tarmac/diag`). So since
2026-12-04 the page reads them from the Tarmac server running on the
workstation, published as `https://tarmac-api.yutianpang.com` through a
Cloudflare Tunnel named `tarmac` (CNAME created by `cloudflared tunnel route
dns`). Only `/api/aircraft` and `/api/metar` are exposed. The same machine runs
the FAA SWIM consumer. Start, stop and move it with
`~/research/tarmac/deploy/run-backend.sh`; `~/research/tarmac/deploy/README.md`
covers the setup and how to move it to a cloud VM. When that backend is down the
demo plays recorded traffic.

The worker still has `/tarmac/aircraft`, `/tarmac/metar` and `/tarmac/diag`
routes from the first attempt. They are unused and can be deleted.

- After any change to the worker file, paste it into the worker and Deploy, as
  for the contact form. Until the relay routes are deployed the demo still
  opens, but plays the recorded traffic in `tarmac/data/replay/` and labels it
  as recorded.
- To check the relay, open the demo and look at the feed status in the top
  right: `adsb.lol` means live through the relay, `recorded` means the relay
  did not answer. From a terminal, request
  `https://visits.yutianpang.com/tarmac/aircraft?icao=KAUS&lat=30.19&lon=-97.67`
  with the header `Origin: https://yutianpang.com`; it should return JSON with
  a `sources` list and an `ac` array.
- Each open demo tab asks the relay once every 3 seconds, and stops while the
  tab is hidden or after 20 minutes without input. Cloudflare's free plan allows
  100,000 worker requests a day across the whole account, shared with the visit
  beacon and the contact form: roughly 80 viewer-hours a day.
- To add an airport, open it once in the local viewer (`python3 server.py` in
  `~/research/tarmac`) so its data is cached, add its code to `--airports`, and
  rebuild. `python3 tools/record.py ICAO` records its fallback traffic.
