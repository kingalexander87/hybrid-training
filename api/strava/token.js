/** Exchanges a Strava authorization code. The client secret stays in the environment. */
export default async function handler(req, res) {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const { code, redirect_uri: redirectUri } = req.body ?? {};
  if (!code || !redirectUri) return res.status(400).json({ error: 'code and redirect_uri are required' });
  const clientId = process.env.STRAVA_CLIENT_ID;
  const clientSecret = process.env.STRAVA_CLIENT_SECRET;
  if (!clientId || !clientSecret) return res.status(500).json({ error: 'Strava env vars are not set' });
  const response = await fetch('https://www.strava.com/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id: clientId,
      client_secret: clientSecret,
      code,
      grant_type: 'authorization_code',
      redirect_uri: redirectUri,
    }),
  });
  const payload = await response.json();
  if (!response.ok) return res.status(response.status).json(payload);
  return res.status(200).json(publicTokens(payload));
}

export function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
}

export function publicTokens(payload) {
  return {
    accessToken: payload.access_token,
    refreshToken: payload.refresh_token,
    expiresAt: payload.expires_at,
    athleteName: payload.athlete ? `${payload.athlete.firstname ?? ''} ${payload.athlete.lastname ?? ''}`.trim() : '',
  };
}
