/**
 * Visitor logger + contact form backend for yutianpang.com — Cloudflare Worker
 *
 * Endpoints:
 *   GET  /hit     — called by the homepage on each page load; records the visit
 *                   (time, geolocation from Cloudflare, IP, network owner) into
 *                   D1. Skips bots, browsers signed in to /admin, and repeat
 *                   hits from the same IP within 30 minutes. The network
 *                   owner (Cloudflare's asOrganization) explains most "unknown
 *                   location" rows: VPNs, Apple Private Relay, mobile carriers,
 *                   and cloud hosts.
 *   GET  /visits  — public JSON of recent visits (time, country, region, city,
 *                   lat/lon). NO IP addresses — this feeds the public map.
 *   GET  /china   — owner-only breakdown of visits carrying a Chinese signal
 *                   (mainland IP, Chinese carrier or university network, or a
 *                   zh-CN browser on an Asia/Shanghai clock). Same key/cookie
 *                   as /admin. Read it as a floor: mainland networks that
 *                   cannot reach this worker leave no trace at all.
 *   GET  /admin?key=YOUR_ADMIN_KEY
 *                 — owner-only HTML table of the full log, including IPs.
 *                   A correct key sets a year-long cookie, after which plain
 *                   /admin opens directly in that browser; without key or
 *                   cookie the page shows a key prompt.
 *   POST /contact — receives messages from the site's reach-out panel
 *                   (_includes/contact-panel.html) as JSON {name, email,
 *                   topic, message}; topic is one of the TOPICS keys below.
 *                   Each message is stored in D1 and emailed to CONTACT_TO
 *                   through Resend with
 *                   Reply-To set to the sender, so replying from Outlook goes
 *                   straight back to them. Spam defences: a honeypot field, at
 *                   most 5 messages per IP per hour, at most 100 per day in
 *                   total, and Cloudflare Turnstile when TURNSTILE_SECRET is set.
 *   GET  /inbox   — owner-only list of received messages (same key/cookie as
 *                   /admin), newest first, with a "mark handled" toggle
 *                   (POST /inbox/toggle). Shows whether the email went out.
 *   POST /totp    — owner-only one-time codes for the Authenticator card on
 *                   /admin. Needs the admin cookie and the TOTP_KEY passphrase
 *                   in the JSON body; wrong passphrases are counted and locked
 *                   out (5 per IP per hour, 50 per day).
 *   POST /recovery — owner-only 2FA recovery codes for the same card, released
 *                   when every security question in RECOVERY_QA is answered
 *                   correctly. Wrong answers count toward the same lockout.
 *
 * Setup (Cloudflare dashboard, ~5 minutes):
 *   1. Workers & Pages → Create → Worker ("visitor-log"), paste this file,
 *      Deploy.
 *   2. Storage & Databases → D1 → Create database ("visitors").
 *   3. Worker → Settings → Bindings → Add → D1 database:
 *      variable name DB, database "visitors".
 *   4. Worker → Settings → Variables and Secrets → Add secret:
 *      name ADMIN_KEY, value = any long random string you keep private.
 *   5. Done. The worker URL looks like https://visitor-log.<account>.workers.dev
 *      — paste it into VISITOR_API in _includes/visitor-map.html and into
 *      contact.api in _config.yml.
 *
 * Contact form (same Variables and Secrets page):
 *   6. Secret RESEND_API_KEY — from https://resend.com → API Keys. The default
 *      sender onboarding@resend.dev can deliver only to the Resend account
 *      owner's own address, so no DNS changes are required to start.
 *   7. Variable CONTACT_TO — the receiving address. Must be the Resend account
 *      email (yutian.pang@outlook.com) until the domain is verified; after
 *      that it can be any address, e.g. the UT one.
 *   8. Optional variable MAIL_FROM — after verifying yutianpang.com in Resend
 *      (Domains → Add, then add the TXT records it shows at GoDaddy), e.g.
 *      "yutianpang.com <contact@yutianpang.com>". Defaults to
 *      onboarding@resend.dev.
 *   9. Optional secret TURNSTILE_SECRET — Cloudflare → Turnstile → Add widget
 *      (hostname yutianpang.com, mode Managed). Put the matching site key in
 *      _config.yml under contact.turnstile_site_key. Leave both unset to skip
 *      the captcha; the honeypot and rate limits still apply.
 *
 * Authenticator (same Variables and Secrets page; both of type Secret, and
 * neither value belongs in this repository, which is public):
 *  10. Secret TOTP_SECRETS — one account per line, "GitHub: SETUPKEY", where
 *      SETUPKEY is the text key a site shows beside its 2FA QR code. A full
 *      otpauth:// URI also works.
 *  11. Secret TOTP_KEY — a passphrase of at least 8 characters, different
 *      from ADMIN_KEY. /admin asks for it before showing any code. The card
 *      stays hidden until TOTP_SECRETS exists.
 *  12. Optional secret RECOVERY_CODES — the recovery codes a site hands out
 *      when 2FA is switched on, separated by spaces or new lines.
 *  13. Optional secret RECOVERY_QA — the security questions that unlock them,
 *      one per line as "Question | answer", at least two. Answers ignore case,
 *      spaces and punctuation. The questions are shown on /admin, the answers
 *      never are.
 *
 * Messages are stored in D1 even when the email fails to send, so nothing is
 * lost if a key is missing or wrong; /inbox flags undelivered ones.
 */

const SCHEMA = `CREATE TABLE IF NOT EXISTS visits (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  ts      TEXT NOT NULL,
  ip      TEXT,
  country TEXT,
  region  TEXT,
  city    TEXT,
  lat     REAL,
  lon     REAL,
  ua      TEXT,
  asn     INTEGER,
  org     TEXT
)`;

const MESSAGES_SCHEMA = `CREATE TABLE IF NOT EXISTS messages (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  ts        TEXT NOT NULL,
  name      TEXT NOT NULL,
  email     TEXT NOT NULL,
  topic     TEXT,
  message   TEXT NOT NULL,
  ip        TEXT,
  country   TEXT,
  city      TEXT,
  delivered INTEGER NOT NULL DEFAULT 0,
  handled   INTEGER NOT NULL DEFAULT 0
)`;

// Columns added after the first deployment; the ALTER fails harmlessly when
// the column already exists.
const MIGRATIONS = [
  "ALTER TABLE visits ADD COLUMN asn INTEGER",
  "ALTER TABLE visits ADD COLUMN org TEXT",
  "ALTER TABLE visits ADD COLUMN lang TEXT",
  "ALTER TABLE visits ADD COLUMN tz TEXT",
  "ALTER TABLE visits ADD COLUMN colo TEXT",
  "ALTER TABLE visits ADD COLUMN via TEXT",
];

async function ensureSchema(db) {
  await db.prepare(SCHEMA).run();
  await db.prepare(MESSAGES_SCHEMA).run();
  for (const sql of MIGRATIONS) {
    try { await db.prepare(sql).run(); } catch (_) { /* already migrated */ }
  }
}

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

// The page sends /hit with cookies so the owner can be recognised, and browsers
// refuse a "*" answer to such a request: the site has to be named.
const SITE_ORIGIN = /^https:\/\/(www\.)?yutianpang\.com$/;

function siteCors(request) {
  const origin = request.headers.get("Origin") || "";
  return SITE_ORIGIN.test(origin)
    ? { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Credentials": "true", "Vary": "Origin" }
    : {};
}

const BOT_RE = /bot|crawl|spider|slurp|preview|curl|wget|python|httpx|monitor|pingdom|lighthouse|headless/i;

// Contact-form topics; the key is what the page sends, the value is the label
// used in email subjects and the inbox.
const TOPICS = {
  meeting: "Meeting request",
  code: "Code request",
  other: "Other",
};
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_PER_IP_PER_HOUR = 5;
const MAX_PER_DAY = 100;

function json(data, extra = {}, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...CORS, ...extra },
  });
}

const esc = v => String(v == null ? "" : v)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// ---------------------------------------------------------------------------
// Owner login shared by /admin and /inbox
// ---------------------------------------------------------------------------

function adminKeys(request, url) {
  const qKey = url.searchParams.get("key") || "";
  const cookieKey = ((request.headers.get("Cookie") || "")
    .match(/(?:^|;\s*)adminkey=([^;]*)/) || [])[1] || "";
  return { qKey, cookieKey };
}

function isAdmin(env, { qKey, cookieKey }) {
  return !!env.ADMIN_KEY && (qKey === env.ADMIN_KEY || cookieKey === env.ADMIN_KEY);
}

function loginPage(title, action) {
  return new Response(`<!doctype html><meta charset="utf-8"><title>${esc(title)}</title>
<style>body{font:14px/1.6 sans-serif;margin:4rem auto;max-width:22rem;color:#182430}
input{width:100%;padding:6px;margin:6px 0}button{padding:6px 16px}</style>
<h3>${esc(title)}</h3><p>This page is for the site owner.</p>
<form method="GET" action="${esc(action)}"><input type="password" name="key" placeholder="admin key" autofocus>
<button>Open</button></form>`, {
    status: 401, headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}

function adminHeaders(env, { qKey }) {
  const headers = { "Content-Type": "text/html; charset=utf-8" };
  if (qKey && qKey === env.ADMIN_KEY) {
    headers["Set-Cookie"] =
      `adminkey=${qKey}; HttpOnly; Secure; Path=/; Max-Age=31536000; SameSite=Lax`;
  }
  return headers;
}

// ---------------------------------------------------------------------------
// Authenticator (one-time codes on the visitor log page)
// ---------------------------------------------------------------------------
//
// Standard TOTP (RFC 6238), the same codes a phone authenticator app shows.
// The setup keys live only in the TOTP_SECRETS secret. Codes are released for
// the admin cookie plus a second, longer passphrase (TOTP_KEY): the admin key
// travels in URLs and guards nothing worse than a visit log, while these codes
// are the second factor of real accounts.

const TOTP_KEY_MIN = 8;
const TOTP_FAILS_PER_IP_PER_HOUR = 5;
const TOTP_FAILS_PER_DAY = 50;
const TOTP_HASHES = { SHA1: "SHA-1", SHA256: "SHA-256", SHA512: "SHA-512" };

function base32Decode(text) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const out = [];
  let bits = 0, value = 0;
  for (const ch of String(text).toUpperCase().replace(/[\s=-]/g, "")) {
    const i = alphabet.indexOf(ch);
    if (i < 0) throw new Error("not base32");
    value = (value << 5) | i;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      out.push((value >>> bits) & 255);
      value &= (1 << bits) - 1;
    }
  }
  return new Uint8Array(out);
}

async function totpCode(secret, seconds, { digits = 6, period = 30, hash = "SHA-1" } = {}) {
  const counter = Math.floor(seconds / period);
  const msg = new DataView(new ArrayBuffer(8));
  msg.setUint32(0, Math.floor(counter / 2 ** 32));
  msg.setUint32(4, counter >>> 0);
  const key = await crypto.subtle.importKey("raw", base32Decode(secret), { name: "HMAC", hash }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, msg));
  const at = mac[mac.length - 1] & 15;
  const num = ((mac[at] & 127) << 24) | (mac[at + 1] << 16) | (mac[at + 2] << 8) | mac[at + 3];
  return String(num % 10 ** digits).padStart(digits, "0");
}

// TOTP_SECRETS holds one account per line (or comma separated), each either
// "Label: SETUPKEY" or a full otpauth:// URI as encoded in the setup QR code.
function totpAccounts(env) {
  return String(env.TOTP_SECRETS || "").split(/[\n,]+/).map(s => s.trim()).filter(Boolean).map((entry, i) => {
    if (/^otpauth:\/\//i.test(entry)) {
      const u = new URL(entry);
      const p = u.searchParams;
      let label = u.pathname.replace(/^\/+/, "");
      try { label = decodeURIComponent(label); } catch (_) { /* keep it raw */ }
      return {
        label: label || p.get("issuer") || "Account " + (i + 1),
        secret: p.get("secret") || "",
        digits: Number(p.get("digits")) || 6,
        period: Number(p.get("period")) || 30,
        hash: TOTP_HASHES[(p.get("algorithm") || "SHA1").toUpperCase()] || "SHA-1",
      };
    }
    const m = entry.match(/^(.+?)\s*[:=]\s*([A-Za-z2-7\s-]+=*)$/);
    return m ? { label: m[1], secret: m[2] } : { label: "Account " + (i + 1), secret: entry };
  });
}

// Compares digests so the time taken says nothing about where two strings differ.
async function sameSecret(a, b) {
  const enc = new TextEncoder();
  const [x, y] = await Promise.all(
    [a, b].map(async s => new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(String(s))))));
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

const ownerReply = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
});

// Wrong passphrases and wrong recovery answers share one counter, so the two
// doors cannot be tried in turn.
async function guessesLocked(env, ip) {
  await env.DB.prepare(
    "CREATE TABLE IF NOT EXISTS totp_fails (id INTEGER PRIMARY KEY AUTOINCREMENT, ts TEXT NOT NULL, ip TEXT)").run();
  const hourAgo = new Date(Date.now() - 3600e3).toISOString();
  const dayAgo = new Date(Date.now() - 86400e3).toISOString();
  const fails = await env.DB.prepare(
    "SELECT SUM(ip = ? AND ts > ?) AS mine, COUNT(*) AS total FROM totp_fails WHERE ts > ?")
    .bind(ip, hourAgo, dayAgo).first();
  return (fails.mine || 0) >= TOTP_FAILS_PER_IP_PER_HOUR || (fails.total || 0) >= TOTP_FAILS_PER_DAY;
}

function recordWrongGuess(env, ip) {
  return env.DB.prepare("INSERT INTO totp_fails (ts, ip) VALUES (?, ?)")
    .bind(new Date().toISOString(), ip).run();
}

async function handleTotp(request, env, url) {
  const reply = ownerReply;
  if (!isAdmin(env, adminKeys(request, url))) return reply({ ok: false, error: "Not signed in." }, 401);
  const accounts = totpAccounts(env);
  if (!accounts.length) return reply({ ok: false, error: "TOTP_SECRETS is not set." }, 503);
  if (String(env.TOTP_KEY || "").length < TOTP_KEY_MIN) {
    return reply({ ok: false, error: `Set a TOTP_KEY secret of at least ${TOTP_KEY_MIN} characters.` }, 503);
  }

  const ip = request.headers.get("CF-Connecting-IP") || "";
  if (await guessesLocked(env, ip)) return reply({ ok: false, error: "Too many wrong tries. Try again later." }, 429);

  let body = {};
  try { body = await request.json(); } catch (_) { /* treated as a wrong passphrase */ }
  if (!(await sameSecret((body && body.key) || "", env.TOTP_KEY))) {
    await recordWrongGuess(env, ip);
    return reply({ ok: false, error: "Wrong passphrase." }, 403);
  }

  const now = Date.now() / 1000;
  const codes = [];
  for (const a of accounts) {
    const period = a.period || 30;
    try {
      codes.push({ label: a.label, code: await totpCode(a.secret, now, a), remaining: period - (now % period) });
    } catch (_) {
      codes.push({ label: a.label, error: "This setup key is not valid base32." });
    }
  }
  return reply({ ok: true, codes });
}

// ---------------------------------------------------------------------------
// Recovery codes behind security questions (same card on /admin)
// ---------------------------------------------------------------------------
//
// The way back in when the TOTP_KEY passphrase is forgotten. Every question
// must be answered correctly in one go, and the reply never says which answer
// was wrong. Answers people can look up (a birthday) are weak one at a time,
// which is why at least two questions are required.

const RECOVERY_MIN_QUESTIONS = 2;

// Answers are compared without case, spaces or punctuation, so "1960-03-05"
// and "1960 03 05" are the same answer.
const plainAnswer = v => String(v == null ? "" : v).normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

// RECOVERY_QA holds one question per line (or separated by ";"), written as
// "Question | answer".
function recoveryQuestions(env) {
  return String(env.RECOVERY_QA || "").split(/[\n;]+/).map(line => {
    const cut = line.lastIndexOf("|");
    return cut < 0 ? null : { q: line.slice(0, cut).trim(), a: plainAnswer(line.slice(cut + 1)) };
  }).filter(x => x && x.q && x.a);
}

async function handleRecovery(request, env, url) {
  if (!isAdmin(env, adminKeys(request, url))) return ownerReply({ ok: false, error: "Not signed in." }, 401);
  const codes = String(env.RECOVERY_CODES || "").split(/[\s,;]+/).filter(Boolean).join("\n");
  if (!codes) return ownerReply({ ok: false, error: "RECOVERY_CODES is not set." }, 503);
  const qa = recoveryQuestions(env);
  if (qa.length < RECOVERY_MIN_QUESTIONS) {
    return ownerReply({ ok: false, error: `Set at least ${RECOVERY_MIN_QUESTIONS} questions in RECOVERY_QA.` }, 503);
  }
  const ip = request.headers.get("CF-Connecting-IP") || "";
  if (await guessesLocked(env, ip)) return ownerReply({ ok: false, error: "Too many wrong tries. Try again later." }, 429);

  let body = {};
  try { body = await request.json(); } catch (_) { /* treated as wrong answers */ }
  const given = Array.isArray(body && body.answers) ? body.answers : [];
  const got = qa.map((_, i) => plainAnswer(given[i])).join("\n");
  if (!(await sameSecret(got, qa.map(x => x.a).join("\n")))) {
    await recordWrongGuess(env, ip);
    return ownerReply({ ok: false, error: "At least one answer is wrong." }, 403);
  }
  return ownerReply({ ok: true, codes });
}

// The card on /admin. The passphrase and the answers stay in page memory only
// (no cookie, no storage), so a reload locks everything again; each section
// also locks itself after five minutes.
const OWNER_CARD_STYLE = `<style>.otp{margin:0 0 1.5rem;padding:10px 14px;border:1px solid #ccc;background:#f7fafc;max-width:34rem}
.otp input{font:inherit;padding:4px 6px;width:16rem}.otp button{font:inherit;padding:4px 12px;cursor:pointer}
.otp-row{display:flex;align-items:center;gap:1rem;margin-top:8px}
.otp-row .otp-code{font-size:24px;letter-spacing:2px;border:1px solid #14538F;background:#fff;color:#14538F}
.otp-label{min-width:9rem}
.otp-sec~.rec{margin-top:12px;padding-top:10px;border-top:1px solid #ccc}
.rec label{display:block;margin-top:6px}.rec label input{display:block;margin-top:2px}
.rec form button{margin-top:8px}.rec pre{font:16px/1.5 monospace;margin:8px 0}
.otp label.otp-show{display:block;margin-top:6px;cursor:pointer}
.otp label.otp-show input{display:inline;width:auto;margin:0 6px 0 0;vertical-align:middle}</style>`;

const TOTP_SECTION = `<div class="otp-sec"><b>Authenticator</b>
<form id="otp-form"><input type="password" id="otp-key" placeholder="code passphrase" autocomplete="off">
<button>Show codes</button>
<label class="otp-show"><input type="checkbox" id="otp-show">Show what I type</label></form>
<div id="otp-codes"></div><div id="otp-msg"></div></div>
<script>
(function () {
  var LOCK_AFTER_MS = 5 * 60 * 1000;
  var form = document.getElementById("otp-form"), input = document.getElementById("otp-key");
  var out = document.getElementById("otp-codes"), msg = document.getElementById("otp-msg");
  var reveal = document.getElementById("otp-show");
  var key = "", lockAt = 0, refetch = 0, tick = 0;

  reveal.onchange = function () { input.type = reveal.checked ? "text" : "password"; };

  function lock(text) {
    key = "";
    clearTimeout(refetch);
    clearInterval(tick);
    out.textContent = "";
    form.hidden = false;
    msg.textContent = text || "";
  }

  function show(codes) {
    var soonest = 30;
    out.textContent = "";
    codes.forEach(function (c) {
      var row = document.createElement("div"), label = document.createElement("span");
      row.className = "otp-row";
      label.className = "otp-label";
      label.textContent = c.label;
      row.appendChild(label);
      if (c.error) {
        row.appendChild(document.createTextNode(c.error));
      } else {
        var code = document.createElement("button"), left = document.createElement("span");
        var half = Math.ceil(c.code.length / 2);
        code.type = "button";
        code.className = "otp-code";
        code.title = "Copy";
        code.textContent = c.code.slice(0, half) + " " + c.code.slice(half);
        code.onclick = function () {
          navigator.clipboard.writeText(c.code).then(function () { msg.textContent = "Copied " + c.label + "."; });
        };
        left.className = "otp-left";
        left.setAttribute("data-until", Date.now() + c.remaining * 1000);
        row.appendChild(code);
        row.appendChild(left);
        soonest = Math.min(soonest, c.remaining);
      }
      out.appendChild(row);
    });
    var stop = document.createElement("button");
    stop.type = "button";
    stop.textContent = "Lock";
    stop.style.marginTop = "8px";
    stop.onclick = function () { lock(""); };
    out.appendChild(stop);
    countdown();
    clearInterval(tick);
    tick = setInterval(countdown, 500);
    clearTimeout(refetch);
    refetch = setTimeout(load, soonest * 1000 + 300);
  }

  function countdown() {
    Array.prototype.forEach.call(out.querySelectorAll(".otp-left"), function (el) {
      var s = Math.max(0, Math.ceil((Number(el.getAttribute("data-until")) - Date.now()) / 1000));
      el.textContent = "new code in " + s + " s";
    });
  }

  function load() {
    if (!key) return;
    if (Date.now() > lockAt) return lock("Locked after five minutes.");
    fetch("/totp", {
      method: "POST", credentials: "same-origin",
      headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: key })
    }).then(function (r) { return r.json(); }).then(function (data) {
      if (!key) return;
      if (!data.ok) return lock(data.error || "Could not load codes.");
      form.hidden = true;
      show(data.codes);
    }).catch(function () { lock("Could not reach the server."); });
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    key = input.value;
    input.value = "";
    reveal.checked = false;
    input.type = "password";
    msg.textContent = "";
    lockAt = Date.now() + LOCK_AFTER_MS;
    load();
  });
})();
</script>`;

const RECOVERY_SCRIPT = `<script>
(function () {
  var form = document.getElementById("rec-form"), out = document.getElementById("rec-codes");
  var hideButton = document.getElementById("rec-hide"), msg = document.getElementById("rec-msg");
  var reveal = document.getElementById("rec-show"), inputs = form.querySelectorAll(".rec-a");
  var timer = 0;

  function mask(shown) {
    reveal.checked = shown;
    Array.prototype.forEach.call(inputs, function (i) { i.type = shown ? "text" : "password"; });
  }

  reveal.onchange = function () { mask(reveal.checked); };

  function close(text) {
    clearTimeout(timer);
    out.textContent = "";
    out.hidden = true;
    hideButton.hidden = true;
    form.hidden = false;
    msg.textContent = text || "";
  }

  hideButton.onclick = function () { close(""); };

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var answers = Array.prototype.map.call(inputs, function (i) { return i.value; });
    Array.prototype.forEach.call(inputs, function (i) { i.value = ""; });
    mask(false);
    msg.textContent = "";
    fetch("/recovery", {
      method: "POST", credentials: "same-origin",
      headers: { "Content-Type": "application/json" }, body: JSON.stringify({ answers: answers })
    }).then(function (r) { return r.json(); }).then(function (data) {
      if (!data.ok) return close(data.error || "Could not load the recovery codes.");
      form.hidden = true;
      out.textContent = data.codes;
      out.hidden = false;
      hideButton.hidden = false;
      clearTimeout(timer);
      timer = setTimeout(function () { close("Hidden after five minutes."); }, 5 * 60 * 1000);
    }).catch(function () { close("Could not reach the server."); });
  });
})();
</script>`;

function recoverySection(env) {
  if (!String(env.RECOVERY_CODES || "").trim()) return "";
  const qa = recoveryQuestions(env);
  if (qa.length < RECOVERY_MIN_QUESTIONS) {
    return `<div class="rec"><b>Recovery codes</b>
<p>Add at least ${RECOVERY_MIN_QUESTIONS} questions to the RECOVERY_QA secret to unlock them.</p></div>`;
  }
  const fields = qa.map(x => `<label>${esc(x.q)}<input type="password" class="rec-a" autocomplete="off"></label>`).join("");
  return `<div class="rec"><b>Recovery codes</b>
<form id="rec-form">${fields}<label class="otp-show"><input type="checkbox" id="rec-show">Show what I type</label>
<button>Show recovery codes</button></form>
<pre id="rec-codes" hidden></pre><button type="button" id="rec-hide" hidden>Hide</button><div id="rec-msg"></div></div>${RECOVERY_SCRIPT}`;
}

function ownerCard(env) {
  const totp = totpAccounts(env).length ? TOTP_SECTION : "";
  const recovery = recoverySection(env);
  return totp || recovery ? `${OWNER_CARD_STYLE}<div class="otp">${totp}${recovery}</div>` : "";
}

// ---------------------------------------------------------------------------
// China visibility
// ---------------------------------------------------------------------------
//
// Counting mainland readers is harder than counting anyone else, for two
// reasons. Much of the mainland cannot reach this worker at all, so an
// IP-based count undercounts by an unknown amount. And the Chinese academics
// most likely to find this site are the ones behind a VPN, whose IP says Los
// Angeles. So three independent signals are recorded and reported separately
// rather than merged into one number that would be wrong in both directions:
//
//   IP        cf.country === "CN". Certain, but blind to blocked networks.
//   Network   cf.asOrganization names a Chinese carrier or cloud. CERNET
//             (AS4538) is the university backbone, so a hit carried by it is
//             almost certainly an academic reader.
//   Browser   Accept-Language zh-CN and an Asia/Shanghai clock. Both are set
//             by the browser, not the network, so a VPN does not hide them.

const CN_NET_RE = /\b(china|chinanet|chinamobile|chinatelecom|cernet|unicom|tietong|aliyun|alibaba|tencent|baidu|huawei)\b/i;
const CN_TZ = ["Asia/Shanghai", "Asia/Urumqi", "Asia/Chongqing", "Asia/Harbin", "Asia/Kashgar", "PRC"];
// Research and education networks, called out because they are the visits that
// actually answer "are Chinese departments looking at me".
const CN_EDU_RE = /\b(cernet|cstnet|edu\.cn|university|universities)\b/i;

function isCnLang(lang) {
  const first = String(lang || "").split(",")[0].trim().toLowerCase();
  return /^zh(?:[-_](?:cn|hans(?:[-_]cn)?))?$/.test(first);
}

// Null for a row with no Chinese signal at all; otherwise the strongest tier
// the row qualifies for, plus every reason behind it.
function chinaTier(r) {
  const ipCn = r.country === "CN";
  const netCn = CN_NET_RE.test(r.org || "");
  const langCn = isCnLang(r.lang);
  const tzCn = CN_TZ.indexOf(r.tz) !== -1;
  const why = [];
  if (ipCn) why.push("Chinese IP");
  if (netCn) why.push("Chinese network");
  if (langCn) why.push("zh-CN browser");
  if (tzCn) why.push("China clock");
  if (!why.length) return null;
  if (ipCn) return { rank: 0, why };
  if (netCn || (langCn && tzCn)) return { rank: 1, why };
  return { rank: 2, why };
}

const CN_TIERS = [
  ["In mainland China",
   "Cloudflare placed the IP in CN. Certain, and an undercount: mainland networks that cannot reach this worker never appear here at all."],
  ["China-linked, VPN or overseas",
   "A Chinese carrier or cloud network, or a zh-CN browser running on a China clock. Mainland readers on a VPN land here, and so do Chinese academics working abroad."],
  ["Possibly China",
   "One weak signal only. Includes Chinese speakers anywhere in the world, so treat it as an upper bound."],
];

function tally(rows, key) {
  const m = new Map();
  for (const r of rows) {
    const k = key(r);
    if (!k) continue;
    m.set(k, (m.get(k) || 0) + 1);
  }
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}

function tallyTable(title, pairs, empty) {
  if (!pairs.length) return `<h3>${esc(title)}</h3><p class="none">${esc(empty)}</p>`;
  const rows = pairs.map(([k, n]) =>
    `<tr><td>${esc(k)}${CN_EDU_RE.test(k) ? ' <span class="edu">education</span>' : ""}</td><td>${n}</td></tr>`
  ).join("");
  return `<h3>${esc(title)}</h3><table>${rows}</table>`;
}

function chinaPage(results) {
  const hits = [];
  for (const r of results) {
    const t = chinaTier(r);
    if (t) hits.push(Object.assign({}, r, t));
  }
  const byTier = [0, 1, 2].map(rank => hits.filter(h => h.rank === rank));
  const solid = byTier[0].length + byTier[1].length;
  // Visits that only got through on the second endpoint are a direct reading of
  // how much the primary one is being blocked.
  const rescued = hits.filter(h => h.via === "fallback").length;

  const cards = CN_TIERS.map(([label, blurb], i) =>
    `<div class="card r${i}"><div class="n">${byTier[i].length}</div><div class="lab">${esc(label)}</div>
<p>${esc(blurb)}</p></div>`).join("");

  const provinces = tallyTable("Province, for mainland IPs",
    tally(byTier[0], r => r.region || r.city || null),
    "No mainland IPs recorded yet.");
  const networks = tallyTable("Network carrying the visit",
    tally(byTier[0].concat(byTier[1]), r => r.org || null),
    "Nothing recorded yet.");
  const edge = tallyTable("Cloudflare edge that served it",
    tally(byTier[0].concat(byTier[1]), r => r.colo || null),
    "Nothing recorded yet.");

  const rows = hits.slice(0, 300).map(h =>
    `<tr class="r${h.rank}"><td>${esc(String(h.ts).replace("T", " ").slice(0, 16))}</td>
<td>${esc(CN_TIERS[h.rank][0])}</td>
<td>${esc([h.city, h.region, h.country].filter(Boolean).join(", ") || "unknown")}</td>
<td>${esc(h.org || "")}${h.asn ? " (AS" + h.asn + ")" : ""}</td>
<td>${esc(h.tz || "")}</td>
<td>${esc(h.why.join(", "))}</td></tr>`).join("");

  return `<!doctype html><meta charset="utf-8"><title>China visibility</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
body{font:14px/1.6 sans-serif;margin:2rem auto;max-width:60rem;padding:0 1rem;color:#182430}
h2{margin-bottom:.25rem}.nav{color:#6b7a8a;margin-bottom:1.5rem}
.cards{display:flex;flex-wrap:wrap;gap:1rem;margin:1.5rem 0}
.card{flex:1 1 14rem;border:1px solid #d6dde3;border-left-width:4px;border-radius:6px;padding:.75rem 1rem}
.card .n{font-size:2rem;font-weight:700;line-height:1.1}
.card .lab{font-weight:600;margin-bottom:.35rem}
.card p{color:#6b7a8a;font-size:12px;margin:0}
.r0{border-left-color:#A2346B}.r1{border-left-color:#e08a3c}.r2{border-left-color:#b6c2cc}
table{border-collapse:collapse;width:100%;margin-bottom:1.5rem}
td,th{border:1px solid #e3e8ec;padding:4px 8px;text-align:left;font-size:13px}
th{background:#edf3f7}
tr.r0 td:nth-child(2){color:#A2346B;font-weight:600}
tr.r1 td:nth-child(2){color:#b4661f}
tr.r2 td:nth-child(2){color:#6b7a8a}
.edu{font-size:10px;background:#e8f5e9;color:#1b5e20;padding:1px 6px;border-radius:8px;text-transform:uppercase;letter-spacing:.03em}
.none{color:#6b7a8a}
.caveat{background:#fbf7ed;border:1px solid #ecdfc4;border-radius:6px;padding:.75rem 1rem;font-size:13px;color:#5b4a2a}
</style>
<h2>China visibility — ${solid} solid, ${hits.length} with any signal</h2>
<div class="nav"><a href="/admin">Visitor log</a> · <a href="/inbox">Inbox</a> · <a href="https://yutianpang.com">yutianpang.com</a></div>
<div class="cards">${cards}</div>
<p class="caveat"><b>Read this as a floor, not a count.</b> A visit is only recorded if the browser reached this worker.
Mainland networks that cannot reach it leave no trace at all, so the true number of Chinese readers is higher than the
first card and the gap is not measurable from here. The middle card is the one to watch: it is where mainland academics
on a VPN show up, and it does not depend on the mainland being able to reach Cloudflare directly.</p>
<p class="caveat">${rescued
    ? esc(rescued + " of these arrived only on the fallback endpoint, meaning the primary one was blocked or unreachable for that visitor.")
    : "No visit has needed the fallback endpoint yet. Until a second endpoint on a custom domain is configured in _includes/visitor-map.html, that is expected rather than reassuring: a visitor who cannot reach the primary endpoint has nothing else to try."}</p>
${provinces}${networks}${edge}
<h3>Visits with a Chinese signal</h3>
<table><tr><th>Time (UTC)</th><th>Tier</th><th>IP location</th><th>Network</th><th>Browser clock</th><th>Signals</th></tr>${rows || '<tr><td colspan="6" class="none">Nothing yet.</td></tr>'}</table>`;
}

// ---------------------------------------------------------------------------
// Contact form
// ---------------------------------------------------------------------------

async function verifyTurnstile(secret, token, ip) {
  if (!token) return false;
  try {
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret, response: token, remoteip: ip }),
    });
    const d = await r.json();
    return !!d.success;
  } catch (_) {
    return false;
  }
}

async function sendMail(env, m, origin) {
  if (!env.RESEND_API_KEY || !env.CONTACT_TO) return false;
  const label = TOPICS[m.topic] || TOPICS.other;
  const where = [m.city, m.country].filter(Boolean).join(", ");
  const text =
`${m.message}

---
From: ${m.name} <${m.email}>
Topic: ${label}
Sent: ${m.ts.replace("T", " ").slice(0, 16)} UTC${where ? "\nLocation: " + where : ""}
Reply to this email to answer ${m.name} directly.
All messages: ${origin}/inbox`;
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.MAIL_FROM || "yutianpang.com <onboarding@resend.dev>",
        to: [env.CONTACT_TO],
        reply_to: m.email,
        subject: `[Website] [${label}] ${m.name}`,
        text,
      }),
    });
    return r.ok;
  } catch (_) {
    return false;
  }
}

async function handleContact(request, env, url) {
  let body;
  try { body = await request.json(); } catch (_) {
    return json({ ok: false, error: "Bad request." }, {}, 400);
  }
  const str = (v, max) => String(v == null ? "" : v).trim().slice(0, max);
  const name = str(body.name, 100);
  const email = str(body.email, 200);
  const topic = TOPICS[body.topic] ? String(body.topic) : "other";
  const message = str(body.message, 5000);
  const honeypot = str(body.website, 100);

  // Bots fill the hidden field; pretend success so they move on.
  if (honeypot) return json({ ok: true });

  if (!name || !EMAIL_RE.test(email) || message.length < 10) {
    return json({ ok: false, error: "Please fill in your name, a valid email address, and a message." }, {}, 400);
  }

  const ip = request.headers.get("CF-Connecting-IP") || "";
  const cf = request.cf || {};

  // Rate limits: per IP per hour, plus a global daily cap to protect the
  // email quota.
  const hourAgo = new Date(Date.now() - 3600 * 1000).toISOString();
  const dayAgo = new Date(Date.now() - 86400 * 1000).toISOString();
  const perIp = await env.DB
    .prepare("SELECT COUNT(*) AS n FROM messages WHERE ip = ? AND ts > ?")
    .bind(ip, hourAgo).first();
  const perDay = await env.DB
    .prepare("SELECT COUNT(*) AS n FROM messages WHERE ts > ?")
    .bind(dayAgo).first();
  if ((perIp && perIp.n >= MAX_PER_IP_PER_HOUR) || (perDay && perDay.n >= MAX_PER_DAY)) {
    return json({ ok: false, error: "Too many messages right now. Please try again later." }, {}, 429);
  }

  if (env.TURNSTILE_SECRET) {
    const ok = await verifyTurnstile(env.TURNSTILE_SECRET, str(body.turnstile, 5000), ip);
    if (!ok) return json({ ok: false, error: "Verification failed. Please try again." }, {}, 400);
  }

  const ts = new Date().toISOString();
  const m = { ts, name, email, topic, message, ip, country: cf.country || null, city: cf.city || null };
  const ins = await env.DB
    .prepare("INSERT INTO messages (ts, name, email, topic, message, ip, country, city) VALUES (?,?,?,?,?,?,?,?)")
    .bind(m.ts, m.name, m.email, m.topic, m.message, m.ip, m.country, m.city).run();
  const id = ins.meta && ins.meta.last_row_id;

  const delivered = await sendMail(env, m, url.origin);
  if (delivered && id) {
    await env.DB.prepare("UPDATE messages SET delivered = 1 WHERE id = ?").bind(id).run();
  }
  return json({ ok: true });
}

function inboxPage(results, topicFilter) {
  const open = results.filter(r => !r.handled).length;
  const filters = [["", "All"], ...Object.entries(TOPICS)].map(([k, label]) =>
    k === topicFilter
      ? `<b>${esc(label)}</b>`
      : `<a href="/inbox${k ? "?topic=" + k : ""}">${esc(label)}</a>`
  ).join(" · ");
  const cards = results.map(r => {
    const label = TOPICS[r.topic] || TOPICS.other;
    const where = [r.city, r.country].filter(Boolean).join(", ");
    const when = String(r.ts).replace("T", " ").slice(0, 16);
    const reply = `mailto:${esc(r.email)}?subject=${encodeURIComponent("Re: your message on yutianpang.com")}`;
    return `<article class="msg${r.handled ? " done" : ""}">
<header>
  <span class="tag t-${esc(r.topic)}">${esc(label)}</span>
  <b>${esc(r.name)}</b> &lt;<a href="${reply}">${esc(r.email)}</a>&gt;
  <span class="meta">${esc(when)} UTC${where ? " · " + esc(where) : ""} · ${esc(r.ip)}${r.delivered ? "" : " · <em>email not delivered</em>"}</span>
  <form method="POST" action="/inbox/toggle"><input type="hidden" name="id" value="${Number(r.id)}"><button>${r.handled ? "Reopen" : "Mark handled"}</button></form>
</header>
<pre>${esc(r.message)}</pre>
</article>`;
  }).join("");
  return `<!doctype html><meta charset="utf-8"><title>Inbox (${open} open)</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
body{font:14px/1.5 sans-serif;margin:2rem auto;max-width:56rem;padding:0 1rem;color:#182430}
h2{margin-bottom:.25rem}.nav{color:#6b7a8a;margin-bottom:1.5rem}
.msg{border:1px solid #d6dde3;border-radius:6px;padding:.75rem 1rem;margin-bottom:1rem;background:#fff}
.msg.done{opacity:.55}
.msg header{display:flex;flex-wrap:wrap;gap:.5rem .75rem;align-items:center}
.msg header form{margin:0 0 0 auto}.msg header button{padding:2px 10px;font-size:12px}
.meta{color:#6b7a8a;font-size:12px;flex-basis:100%}
.tag{font-size:11px;padding:1px 8px;border-radius:10px;background:#edf3f7;color:#3b4b5c;text-transform:uppercase;letter-spacing:.03em}
.t-meeting{background:#e8f5e9;color:#1b5e20}.t-code{background:#e3f2fd;color:#0d47a1}
pre{white-space:pre-wrap;word-wrap:break-word;font:inherit;margin:.75rem 0 0;padding-top:.75rem;border-top:1px solid #eef1f4}
</style>
<h2>Inbox — ${results.length} message${results.length === 1 ? "" : "s"}, ${open} open</h2>
<div class="nav">${filters} · <a href="/admin">Visitor log</a> · <a href="https://yutianpang.com/#contact">Reach-out panel</a></div>
${cards || "<p>No messages yet.</p>"}`;
}

// ---------------------------------------------------------------------------
// Tarmac relay (yutianpang.com/tarmac/, the live 3D airport demo).
//
// The open ADS-B feeds and the Aviation Weather Center send no CORS headers, so
// a browser cannot read them directly. These two read-only routes fetch them
// here and hand the result to the page. Answers are kept for a few seconds so
// that many visitors watching one airport cost the feeds one request, and the
// routes never touch the database.
//
//   GET /tarmac/aircraft?icao=KAUS&lat=30.19&lon=-97.67
//   GET /tarmac/metar?icao=KAUS

const TARMAC_ORIGIN = /^https:\/\/(www\.)?yutianpang\.com$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const TARMAC_AGENT = "tarmac-airport-viewer/0.1";
const TARMAC_RADIUS_NM = 60;
/* adsb.lol is open data (ODbL). adsb.fi is asked only when adsb.lol does not answer. */
const TARMAC_FEEDS = [
  ["adsb.lol", (la, lo) => `https://api.adsb.lol/v2/point/${la}/${lo}/${TARMAC_RADIUS_NM}`],
  ["adsb.fi", (la, lo) => `https://opendata.adsb.fi/api/v3/lat/${la}/lon/${lo}/dist/${TARMAC_RADIUS_NM}`],
];
const TARMAC_KEEP = ["hex", "flight", "r", "t", "desc", "ownOp", "lat", "lon", "alt_baro", "alt_geom", "gs", "track",
  "true_heading", "mag_heading", "baro_rate", "geom_rate", "squawk", "category", "emergency",
  "nav_qnh", "nav_altitude_mcp", "ias", "mach", "type"];
const tarmacMemo = new Map();   /* key -> { at, value, pending }; lives as long as this isolate */

function tarmacCached(key, ttlMs, staleMs, load) {
  const now = Date.now();
  let e = tarmacMemo.get(key);
  if (e && e.value !== undefined && now - e.at < ttlMs) return Promise.resolve(e.value);
  if (e && e.pending) return e.pending;
  if (!e) { e = { at: 0, value: undefined, pending: null }; tarmacMemo.set(key, e); }
  e.pending = load()
    .then(v => { e.value = v; e.at = Date.now(); return v; })
    .catch(err => {
      if (e.value !== undefined && Date.now() - e.at < staleMs) return e.value;   /* last good answer */
      throw err;
    })
    .finally(() => { e.pending = null; });
  if (tarmacMemo.size > 400) {
    for (const [k, v] of tarmacMemo) { if (!v.pending && now - v.at > 300000) tarmacMemo.delete(k); }
  }
  return e.pending;
}

async function tarmacGet(target, ms) {
  const r = await fetch(target, { headers: { "User-Agent": TARMAC_AGENT, "Accept": "application/json" }, signal: AbortSignal.timeout(ms) });
  if (!r.ok) throw new Error("upstream " + r.status);
  return r.json();
}

async function tarmacAircraft(la, lo) {
  const status = {};
  for (const [name, target] of TARMAC_FEEDS) {
    let d;
    try { d = await tarmacGet(target(la, lo), 6000); } catch (err) { status[name] = { ok: false, err: String(err.message || err).slice(0, 80) }; continue; }
    if (!d || !Array.isArray(d.ac)) { status[name] = { ok: false, err: "unexpected answer" }; continue; }
    status[name] = { ok: true, err: "" };
    let pnow = Number(d.now) || Date.now();
    if (pnow < 1e11) pnow *= 1000;            /* some feeds report seconds */
    const ac = [];
    for (const a of d.ac) {
      if (a.lat == null || a.lon == null || !a.hex) continue;
      const rec = {};
      for (const k of TARMAC_KEEP) { if (a[k] != null) rec[k] = a[k]; }
      if (typeof rec.flight === "string") rec.flight = rec.flight.trim();
      rec.tp = Math.round(pnow - (Number(a.seen_pos) || 0) * 1000);   /* when this position was heard */
      rec.src = name;
      ac.push(rec);
    }
    return { now: Math.round(pnow), server: Date.now(), sources: [name], status, ac };
  }
  const failed = new Error("no feed answered");
  failed.status = status;
  throw failed;
}

/* What each feed says to a request from this worker: status code and the start of the body. */
async function tarmacDiag(la, lo) {
  const out = {};
  for (const [name, target] of TARMAC_FEEDS) {
    const started = Date.now();
    try {
      const r = await fetch(target(la, lo), { headers: { "User-Agent": TARMAC_AGENT, "Accept": "application/json" }, signal: AbortSignal.timeout(8000) });
      const text = await r.text();
      out[name] = { http: r.status, ms: Date.now() - started, type: r.headers.get("Content-Type"), server: r.headers.get("Server"), body: text.slice(0, 200) };
    } catch (err) {
      out[name] = { error: String(err && err.message || err).slice(0, 200), ms: Date.now() - started };
    }
  }
  return out;
}

async function handleTarmac(request, url) {
  const origin = request.headers.get("Origin") || "";
  if (!TARMAC_ORIGIN.test(origin)) return json({ ok: false, error: "This relay only serves yutianpang.com." }, {}, 403);
  if (request.method !== "GET") return json({ ok: false, error: "GET only" }, {}, 405);
  const fresh = { "Cache-Control": "no-store" };
  const icao = (url.searchParams.get("icao") || "").toUpperCase();
  if (!/^[A-Z0-9]{3,4}$/.test(icao)) return json({ ok: false, error: "icao" }, fresh, 400);

  if (url.pathname === "/tarmac/aircraft") {
    const lat = Number(url.searchParams.get("lat")), lon = Number(url.searchParams.get("lon"));
    if (url.searchParams.get("lat") === null || url.searchParams.get("lon") === null || !(Math.abs(lat) <= 85) || !(Math.abs(lon) <= 180)) {
      return json({ ok: false, error: "lat, lon" }, fresh, 400);
    }
    const la = lat.toFixed(2), lo = lon.toFixed(2);
    try {
      return json(await tarmacCached("ac:" + la + "," + lo, 2500, 20000, () => tarmacAircraft(la, lo)), fresh);
    } catch (err) {
      return json({ ok: false, sources: [], ac: [], error: String(err.message || err), status: err.status || null }, fresh, 502);
    }
  }

  if (url.pathname === "/tarmac/diag") {
    return json(await tarmacDiag("30.19", "-97.67"), fresh);
  }

  if (url.pathname === "/tarmac/metar") {
    try {
      const m = await tarmacCached("metar:" + icao, 120000, 1800000, async () => {
        const rows = await tarmacGet("https://aviationweather.gov/api/data/metar?ids=" + icao + "&format=json&taf=true", 10000);
        return Array.isArray(rows) && rows.length ? rows[0] : null;
      });
      return json(m, { "Cache-Control": "public, max-age=60" });
    } catch (err) {
      return json(null, fresh, 502);
    }
  }

  return json({ ok: false, error: "not found" }, fresh, 404);
}

// ---------------------------------------------------------------------------

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS });
    }
    /* Polled every few seconds by the airport demo, so it is answered before any database work. */
    if (url.pathname.startsWith("/tarmac/")) return handleTarmac(request, url);
    await ensureSchema(env.DB);

    if (url.pathname === "/hit") {
      const reply = data => json(data, siteCors(request));
      const ua = request.headers.get("User-Agent") || "";
      if (BOT_RE.test(ua)) return reply({ ok: true, skipped: "bot" });
      // A browser that has signed in to /admin carries the admin cookie, on any
      // network, so the owner's own visits stay out of the log.
      if (isAdmin(env, adminKeys(request, url))) return reply({ ok: true, skipped: "owner" });

      const ip = request.headers.get("CF-Connecting-IP") || "";
      const cf = request.cf || {};
      // Language rides along on the request; the clock is read by the page and
      // handed back on the query string. Both describe the browser rather than
      // the network, so a VPN does not hide either one. "via" says which of the
      // page's two endpoints got through, which is how blocking gets measured.
      const lang = (request.headers.get("Accept-Language") || "").slice(0, 100);
      const tz = (url.searchParams.get("tz") || "").slice(0, 60);
      const via = url.searchParams.get("via") === "fallback" ? "fallback" : "primary";

      // Skip repeat hits from the same IP within 30 minutes
      const last = await env.DB
        .prepare("SELECT ts FROM visits WHERE ip = ? ORDER BY id DESC LIMIT 1")
        .bind(ip).first();
      if (last && Date.now() - Date.parse(last.ts) < 30 * 60 * 1000) {
        return reply({ ok: true, skipped: "recent" });
      }

      await env.DB
        .prepare("INSERT INTO visits (ts, ip, country, region, city, lat, lon, ua, asn, org, lang, tz, colo, via) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
        .bind(
          new Date().toISOString(),
          ip,
          cf.country || null,
          cf.region || cf.regionCode || null,
          cf.city || null,
          cf.latitude ? Number(cf.latitude) : null,
          cf.longitude ? Number(cf.longitude) : null,
          ua.slice(0, 200),
          cf.asn ? Number(cf.asn) : null,   // network owner, e.g. a university, a mobile
          cf.asOrganization || null,        // carrier, Apple Private Relay, or a cloud host
          lang || null,
          tz || null,
          cf.colo || null,                  // edge that served it; mainland traffic lands in LAX, SJC, HKG or NRT
          via
        ).run();
      return reply({ ok: true });
    }

    if (url.pathname === "/visits") {
      // No LIMIT: the map reports the number of rows it receives as the visit
      // count, so a cap here freezes the public counter at the cap.
      const { results } = await env.DB
        .prepare("SELECT ts, country, region, city, lat, lon FROM visits ORDER BY ts DESC, id DESC")
        .all();
      return json({ visits: results }, { "Cache-Control": "public, max-age=120" });
    }

    if (url.pathname === "/contact" && request.method === "POST") {
      return handleContact(request, env, url);
    }

    if (url.pathname === "/inbox") {
      const keys = adminKeys(request, url);
      if (!isAdmin(env, keys)) return loginPage("Inbox", "/inbox");
      const topic = url.searchParams.get("topic") || "";
      const stmt = TOPICS[topic]
        ? env.DB.prepare("SELECT * FROM messages WHERE topic = ? ORDER BY id DESC LIMIT 1000").bind(topic)
        : env.DB.prepare("SELECT * FROM messages ORDER BY id DESC LIMIT 1000");
      const { results } = await stmt.all();
      return new Response(inboxPage(results, TOPICS[topic] ? topic : ""), { headers: adminHeaders(env, keys) });
    }

    if (url.pathname === "/inbox/toggle" && request.method === "POST") {
      const keys = adminKeys(request, url);
      if (!isAdmin(env, keys)) return loginPage("Inbox", "/inbox");
      const form = await request.formData();
      const id = Number(form.get("id"));
      if (id) {
        await env.DB.prepare("UPDATE messages SET handled = 1 - handled WHERE id = ?").bind(id).run();
      }
      return Response.redirect(url.origin + "/inbox", 303);
    }

    if (url.pathname === "/china") {
      const keys = adminKeys(request, url);
      if (!isAdmin(env, keys)) return loginPage("China visibility", "/china");
      const { results } = await env.DB
        .prepare("SELECT ts, country, region, city, org, asn, lang, tz, colo, via FROM visits ORDER BY ts DESC, id DESC")
        .all();
      return new Response(chinaPage(results), { headers: adminHeaders(env, keys) });
    }

    if (url.pathname === "/totp" && request.method === "POST") {
      return handleTotp(request, env, url);
    }

    if (url.pathname === "/recovery" && request.method === "POST") {
      return handleRecovery(request, env, url);
    }

    if (url.pathname === "/admin") {
      const keys = adminKeys(request, url);
      if (!isAdmin(env, keys)) return loginPage("Visitor log", "/admin");
      const { results } = await env.DB
        .prepare("SELECT ts, ip, country, region, city, org, asn, ua FROM visits ORDER BY ts DESC, id DESC LIMIT 5000")
        .all();
      // The table stops at 5000 rows to keep the page light; the heading counts
      // every visit, so it keeps rising past that.
      const { n: total } = await env.DB.prepare("SELECT COUNT(*) AS n FROM visits").first();
      const rows = results.map(r =>
        `<tr><td>${esc(r.ts)}</td><td>${esc(r.ip)}</td><td>${esc(r.country)}</td>` +
        `<td>${esc(r.region)}</td><td>${esc(r.city)}</td>` +
        `<td>${esc(r.org)}${r.asn ? " (AS" + r.asn + ")" : ""}</td><td>${esc(r.ua)}</td></tr>`
      ).join("");
      const html = `<!doctype html><meta charset="utf-8"><title>Visitor log</title>
<style>body{font:13px/1.5 monospace;margin:2rem;color:#182430}
table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:4px 8px;text-align:left}
th{background:#edf3f7}</style>
<h2>Visitor log — ${total} entries${total > results.length ? ` (newest ${results.length} shown)` : ""} · <a href="https://yutianpang.com">yutianpang.com</a> · <a href="/china">China</a> · <a href="/inbox">Inbox</a></h2>
${ownerCard(env)}<table><tr><th>Time (UTC)</th><th>IP</th><th>Country</th><th>Region</th><th>City</th><th>Network</th><th>User agent</th></tr>${rows}</table>`;
      return new Response(html, { headers: adminHeaders(env, keys) });
    }

    return json({ service: "visitor logger", endpoints: ["/hit", "/visits", "/admin?key=…", "/china", "POST /contact", "/inbox", "/tarmac/aircraft", "/tarmac/metar"] });
  },
};
