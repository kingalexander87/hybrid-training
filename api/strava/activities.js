import { setCors } from './token.js';

/**
 * Proxies the athlete activity list. Strava does not allow the phone to call this directly.
 * The access token is sent by the device and is not stored on the server.
 */
export default async function handler(req, res) {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ error: 'GET or POST' });
  const accessToken = req.headers.authorization?.replace(/^Bearer\s+/i, '') || req.body?.access_token;
  const after = req.query?.after || req.body?.after || '0';
  if (!accessToken) return res.status(401).json({ error: 'access token is required' });
  const url = new URL('https://www.strava.com/api/v3/athlete/activities');
  url.searchParams.set('after', String(after));
  url.searchParams.set('per_page', '100');
  const response = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
  const payload = await response.json();
  return res.status(response.status).json(payload);
}
