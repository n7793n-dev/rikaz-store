export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=120");

  const sheetId = process.env.SHEET_ID;
  if (!sheetId) {
    return res.status(500).json({ error: "Missing SHEET_ID" });
  }

  const sheetName = process.env.SHEET_NAME || "Sheet1";
  const url = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(sheetName)}`;

  try {
    const response = await fetch(url);
    const text = await response.text();
    const match = text.match(/google\.visualization\.Query\.setResponse\(([\s\S]*)\);?$/);
    if (!match) {
      return res.status(502).json({ error: "Bad response" });
    }

    const data = JSON.parse(match[1]);
    const cols = (data.table?.cols || []).map((c) => c.label || c.id);
    const items = (data.table?.rows || []).map((r) => {
      const obj = {};
      (r.c || []).forEach((cell, i) => {
        obj[cols[i] || `col_${i}`] = cell ? (cell.f ?? cell.v ?? "") : "";
      });
      return obj;
    });

    return res.status(200).json({ ok: true, items });
  } catch (err) {
    return res.status(502).json({ error: "Fetch failed" });
  }
}
