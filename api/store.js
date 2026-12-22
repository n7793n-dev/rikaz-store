export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const sheetId = process.env.SHEET_ID;
  if (!sheetId) {
    return res.status(500).json({ error: 'SHEET_ID missing' });
  }

  const allowedTypes = {
    products: process.env.SHEET_PRODUCTS || 'دليل الأقسام',
    categories: process.env.SHEET_CATEGORIES || 'دليل الأقسام',
    reviews: process.env.SHEET_REVIEWS || 'آراء العملاء',
  };

  const type = String(req.query?.type || 'products');
  const sheetName = allowedTypes[type];
  if (!sheetName) {
    return res.status(400).json({ error: 'Invalid type' });
  }

  const encodedId = encodeURIComponent(sheetId);
  const urls = [
    `https://docs.google.com/spreadsheets/d/${encodedId}/export?format=csv&sheet=${encodeURIComponent(sheetName)}`,
    `https://docs.google.com/spreadsheets/d/${encodedId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(sheetName)}`,
  ];

  const headers = {
    'User-Agent': 'Mozilla/5.0',
    'Accept': 'text/csv,*/*',
  };

  let lastStatus = 500;
  let lastUrl = urls[0];

  for (const url of urls) {
    lastUrl = url;
    try {
      const response = await fetch(url, { headers, redirect: 'follow' });
      lastStatus = response.status;
      if (response.ok) {
        const csvText = await response.text();
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=300');
        return res.status(200).send(csvText);
      }
    } catch (_) {}
  }

  return res.status(lastStatus).json({
    error: 'تعذر جلب الورقة من Google Sheets',
    status: lastStatus,
    sheetName,
    lastUrl,
  });
}
