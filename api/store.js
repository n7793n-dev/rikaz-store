const RIKAZ_CSV_URL =
  'https://docs.google.com/spreadsheets/d/1uSICFb94eR7Zlu2ppJc6m2P1O_xJtN6ndNT9-yw2mig/export?format=csv';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const response = await fetch(`${RIKAZ_CSV_URL}&t=${Date.now()}`, {
      cache: 'no-store',
      redirect: 'follow',
    });
    if (!response.ok) {
      return res.status(response.status).json({ error: `CSV HTTP ${response.status}` });
    }
    const csv = await response.text();
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    return res.status(200).send(csv);
  } catch (err) {
    return res.status(502).json({ error: err.message || 'CSV fetch failed' });
  }
}
