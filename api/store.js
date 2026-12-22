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

  const url = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(sheetId)}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(sheetName)}`;

  try {
    const response = await fetch(url);
    if (!response.ok) {
      return res.status(response.status).json({
        error: 'خطأ في ورقة البيانات الأصلية',
        status: response.status,
        sheetId,
        sheetName,
        url,
      });
    }

    const csvText = await response.text();
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=300');
    return res.status(200).send(csvText);
  } catch (err) {
    return res.status(500).json({
      error: 'فشل في جلب الورقة',
      message: err?.message || String(err),
      sheetId,
      sheetName,
      url,
    });
  }
}
