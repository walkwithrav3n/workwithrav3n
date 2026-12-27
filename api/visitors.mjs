// Private visitor tracker, embedded in the Notion workspace.
// Reads Vercel Web Analytics and renders one small HTML page.
// Env: TRACKER_KEY (must match ?key=), VERCEL_ANALYTICS_TOKEN (Vercel access token).
// Days run midnight to midnight UTC, which is 1am to 1am in Nigeria.
import { createHash, timingSafeEqual } from 'node:crypto';

const PROJECT = 'prj_MlJtVLeRpkWvKiWLdRc4Ip2LI8sx';
const TEAM = 'team_tYkJhdSL4yGXew6dPbiE9vOV';
const DAYS = 30;
const DAY_MS = 86400000;

const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const digest = (s) => createHash('sha256').update(s).digest();
const label = (day, opts) => new Date(`${day}T00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', ...opts });

async function visits(by, from, to) {
  const q = new URLSearchParams({
    projectId: PROJECT, teamId: TEAM, by, limit: by === 'day' ? '100' : '8',
    since: `${from}T00:00:00.000Z`, until: `${to}T23:00:00.000Z`,
  });
  const res = await fetch(`https://api.vercel.com/v1/query/web-analytics/visits/aggregate?${q}`, {
    headers: { Authorization: `Bearer ${process.env.VERCEL_ANALYTICS_TOKEN}` },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Vercel analytics answered ${res.status}`);
  return (await res.json()).data;
}

function country(code) {
  if (!/^[A-Z]{2}$/.test(code || '')) return code || 'Unknown';
  const flag = String.fromCodePoint(...[...code].map((c) => 127397 + c.charCodeAt(0)));
  return `${flag} ${new Intl.DisplayNames(['en'], { type: 'region' }).of(code)}`;
}

function list(title, rows, name) {
  const max = Math.max(1, ...rows.map((r) => r.visitors));
  const items = [...rows].sort((a, b) => b.visitors - a.visitors).map((r) =>
    `<li><i style="width:${(r.visitors / max) * 100}%"></i><span>${esc(name(r))}</span><b>${Number(r.visitors)}</b></li>`).join('');
  return `<section><h2>${title}</h2>${items ? `<ul>${items}</ul>` : '<p>No visits yet.</p>'}</section>`;
}

function page(body, status = 200) {
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<meta http-equiv="refresh" content="300"><title>Visitors</title><style>
*{box-sizing:border-box;margin:0}
body{background:#0A0A0B;color:#F5F2E9;font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;padding:22px}
a{color:inherit;text-decoration:none}
p,small,h2{color:#A6A196}
.stats{display:flex;flex-wrap:wrap;gap:12px 36px}
.stats b{display:block;font-size:32px;line-height:1.15;letter-spacing:-.03em}
.bars{display:flex;align-items:flex-end;gap:3px;height:96px;margin:22px 0 4px;border-bottom:1px solid #2b2a27}
.bars a{flex:1;height:100%;display:flex;align-items:flex-end}
.bars i{display:block;width:100%;background:#5d5030;border-radius:3px 3px 0 0}
.bars a:hover i,.bars a:focus-visible i,.bars .on i{background:#C9A44C}
.axis{display:flex;justify-content:space-between}
.pick{display:flex;justify-content:space-between;gap:12px;margin:20px 0 10px;font-weight:600}
.pick a{color:#C9A44C}
.cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:20px 28px}
h2{font-size:12px;font-weight:500;margin-bottom:6px}
ul{list-style:none;padding:0}
li{position:relative;display:flex;justify-content:space-between;gap:12px;padding:5px 9px;margin-bottom:3px}
li i{position:absolute;inset:0 auto 0 0;background:#1f1c14;border-radius:4px}
li span,li b{position:relative}li span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
</style></head><body>${body}</body></html>`, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'private, no-store',
      'X-Robots-Tag': 'noindex, nofollow',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors https://notion.so https://*.notion.so https://notion.com https://*.notion.com",
    },
  });
}

export async function GET(request) {
  const params = new URL(request.url).searchParams;
  const key = params.get('key') || '';
  const expected = process.env.TRACKER_KEY;
  if (!expected || !timingSafeEqual(digest(key), digest(expected))) return page('<p>Not found.</p>', 404);
  if (!process.env.VERCEL_ANALYTICS_TOKEN) return page('<p>Almost ready: the Vercel access token has not been added yet.</p>', 503);

  const now = Date.now();
  const days = Array.from({ length: DAYS }, (_, i) => iso(now - (DAYS - 1 - i) * DAY_MS));
  const today = days[DAYS - 1];
  const all = params.get('day') === 'all';
  const day = days.includes(params.get('day')) ? params.get('day') : today;
  const [from, to] = all ? [days[0], today] : [day, day];

  try {
    const [daily, countries, referrers] = await Promise.all([
      visits('day', days[0], today), visits('country', from, to), visits('referrerHostname', from, to),
    ]);
    const byDay = Object.fromEntries(daily.map((r) => [iso(new Date(r.timestamp).getTime()), Number(r.visitors)]));
    const n = days.map((d) => byDay[d] || 0);
    const sum = (a) => a.reduce((x, y) => x + y, 0);
    const max = Math.max(1, ...n);
    const link = (d) => `?key=${encodeURIComponent(key)}&amp;day=${d}`;
    const short = { day: 'numeric', month: 'short' };
    const stat = (v, l) => `<div><b>${v}</b><small>${l}</small></div>`;
    const bars = days.map((d, i) => {
      const t = `${label(d, short)}: ${n[i]} visitor${n[i] === 1 ? '' : 's'}`;
      return `<a href="${link(d)}" title="${t}" aria-label="${t}"${!all && d === day ? ' class="on"' : ''}><i style="height:${n[i] ? Math.max(4, (n[i] / max) * 100) : 1}%"></i></a>`;
    }).join('');
    const title = all ? 'Last 30 days' : day === today ? 'Today' : label(day, { weekday: 'long', ...short });
    return page(`<div class="stats">${stat(n[DAYS - 1], 'Visitors today')}${stat(n[DAYS - 2], 'Yesterday')}${stat(sum(n.slice(-7)), 'Last 7 days')}${stat(sum(n), 'Last 30 days')}</div>
<div class="bars">${bars}</div><div class="axis"><small>${label(days[0], short)}</small><small>Click a day to see where visitors came from</small><small>Today</small></div>
<div class="pick"><span>${title}</span>${all ? `<a href="${link(today)}">Show today</a>` : `<a href="${link('all')}">Show all 30 days</a>`}</div>
<div class="cols">${list('Country', countries, (r) => country(r.country))}${list('Came from', referrers, (r) => r.referrerHostname || 'Direct or unknown')}</div>`);
  } catch (err) {
    console.error(err);
    return page('<p>Could not load visitor numbers just now. This page tries again every 5 minutes.</p>', 502);
  }
}
