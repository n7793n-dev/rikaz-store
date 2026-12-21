export default async function handler(req, res) {
  const sheetId = process.env.SHEET_ID || '1uSICFb94eR7Zlu2ppJc6m2P1O_xJtN6ndNT9-yw2mig';
  const type = (req.query.type || 'products').toString();

  let url = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv`;
  if (type === 'reviews') {
    url += `&sheet=${encodeURIComponent('آراء العملاء')}`;
  } else if (type === 'categories') {
    url += `&sheet=${encodeURIComponent('دليل الأقسام')}`;
  }

  try {
    const response = await fetch(url);
    if (!response.ok) {
      return res.status(response.status).send('Upstream sheet error');
    }
    const csvText = await response.text();
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=300');
    return res.status(200).send(csvText);
  } catch (err) {
    return res.status(500).send('Failed to fetch sheet');
  }
}
