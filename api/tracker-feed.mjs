// Private visitor numbers for the Black & Gold tracker (tracker.rav3n.studio).
// Returns data only, and only to people signed in to the tracker. Nothing here shows on the site.
// Env: VERCEL_ANALYTICS_TOKEN (Vercel access token).
const PROJECT = 'prj_MlJtVLeRpkWvKiWLdRc4Ip2LI8sx'; // rav3n.studio (Vercel project "workwithrav3n")
const TEAM = 'team_tYkJhdSL4yGXew6dPbiE9vOV';
// Same public values as the tracker's config.js. Update both if the Supabase project changes.
const SUPABASE_URL = 'https://vtuvqqzqabdzrqrdjehv.supabase.co';
const SUPABASE_KEY = 'sb_publishable_3We_iFHC-aMOupfmil1QpQ_SLBWd1J8';
const DAYS = [1, 7, 30];

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

async function signedIn(request) {
  const authorization = request.headers.get('authorization') || '';
  if (!/^Bearer \S+$/.test(authorization)) return false;
  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { authorization, apikey: SUPABASE_KEY }, signal: AbortSignal.timeout(8000),
  });
  return res.ok;
}

async function query(kind, params) {
  const qs = new URLSearchParams({ projectId: PROJECT, teamId: TEAM, ...params });
  const res = await fetch(`https://api.vercel.com/v1/query/web-analytics/visits/${kind}?${qs}`, {
    headers: { authorization: `Bearer ${process.env.VERCEL_ANALYTICS_TOKEN}` }, signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`Vercel analytics ${kind} ${params.by || ''} ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return (await res.json()).data;
}

export async function GET(request) {
  try {
    if (!(await signedIn(request))) return json({ error: 'Please sign in again.' }, 401);
    if (!process.env.VERCEL_ANALYTICS_TOKEN) return json({ error: 'Visitor numbers are not set up yet.' }, 503);
    const asked = Number(new URL(request.url).searchParams.get('days'));
    const days = DAYS.includes(asked) ? asked : 7;
    const now = new Date();
    const since = new Date(now.getTime() - (days - 1) * 864e5).toISOString().slice(0, 10); // whole UTC days
    const range = { since, until: now.toISOString() };
    const [totals, daily, countries, pages, sources] = await Promise.all([
      query('count', range),
      query('aggregate', { ...range, by: 'day', limit: '40' }),
      query('aggregate', { ...range, by: 'country', limit: '50' }),
      query('aggregate', { ...range, by: 'requestPath', limit: '8' }),
      query('aggregate', { ...range, by: 'referrerHostname', limit: '8' }),
    ]);
    return json({ days, totals, daily, countries, pages, sources });
  } catch (err) {
    console.error(err);
    return json({ error: 'Could not load visitor numbers. Try again in a minute.' }, 502);
  }
}
