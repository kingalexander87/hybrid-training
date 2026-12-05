import { setCors } from './token.js';

/** Public client id only. The secret is never returned. */
export default function handler(req, res) {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  return res.status(200).json({ clientId: process.env.STRAVA_CLIENT_ID || '' });
}
