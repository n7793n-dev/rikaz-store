export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const type = String(req.query?.type || 'products').toLowerCase();

  if (type === 'categories') {
    const categoriesCsv = [
      'القسم',
      'ملابس',
      'إكسسوارات وساعات',
      'المكتبة',
    ].join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
    return res.status(200).send(categoriesCsv);
  }

  if (type === 'reviews') {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
    return res.status(200).send('');
  }

  if (type !== 'products') {
    return res.status(400).json({ error: 'Invalid type' });
  }

  const csvUrl = process.env.SHEET_CSV_PRODUCTS;
  if (!csvUrl) {
    return res.status(500).json({ error: 'SHEET_CSV_PRODUCTS is missing' });
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(csvUrl, {
      redirect: 'follow',
      signal: controller.signal,
    });

    if (!response.ok) {
      return res.status(response.status).json({
        error: `CSV HTTP ${response.status}`,
      });
    }

    const csv = await response.text();
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=300');
    return res.status(200).send(csv);
  } catch (err) {
    const isTimeout = err?.name === 'AbortError';
    return res.status(isTimeout ? 504 : 502).json({
      error: isTimeout ? 'CSV fetch timeout' : 'CSV fetch failed',
    });
  } finally {
    clearTimeout(timeoutId);
  }
}
