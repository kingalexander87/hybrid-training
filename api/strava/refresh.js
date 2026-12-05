import { publicTokens, setCors } from './token.js';

/** Refreshes a Strava access token. The refresh token comes from the phone; it is not stored here. */
export default async function handler(req, res) {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const refreshToken = req.body?.refresh_token;
  if (!refreshToken) return res.status(400).json({ error: 'refresh_token is required' });
  const clientId = process.env.STRAVA_CLIENT_ID;
  const clientSecret = process.env.STRAVA_CLIENT_SECRET;
  if (!clientId || !clientSecret) return res.status(500).json({ error: 'Strava env vars are not set' });
  const response = await fetch('https://www.strava.com/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  });
  const payload = await response.json();
  if (!response.ok) return res.status(response.status).json(payload);
  return res.status(200).json(publicTokens(payload));
}
