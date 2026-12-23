export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=120");

  const sheetId = process.env.SHEET_ID;
  if (!sheetId) {
    return res.status(500).json({ error: "Missing SHEET_ID" });
  }

  const sheetName = process.env.SHEET_NAME || "Sheet1";
  const encodedSheet = encodeURIComponent(sheetName);
  const gvizUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:json&sheet=${encodedSheet}`;

  try {
    const response = await fetch(gvizUrl, { redirect: "follow" });
    const text = await response.text();

    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");

    if (response.ok && start !== -1 && end !== -1 && text.includes("setResponse")) {
      const jsonStr = text.slice(start, end + 1);
      const data = JSON.parse(jsonStr);

      const cols = (data.table?.cols || []).map((c, idx) => c.label || c.id || `col_${idx}`);
      const items = (data.table?.rows || []).map((r) => {
        const obj = {};
        (r.c || []).forEach((cell, i) => {
          obj[cols[i] || `col_${i}`] = cell ? (cell.f ?? cell.v ?? "") : "";
        });
        return obj;
      });

      return res.status(200).json({ ok: true, items });
    }

    const csvUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv&sheet=${encodedSheet}`;
    const csvRes = await fetch(csvUrl, { redirect: "follow" });
    const csvText = await csvRes.text();

    if (!csvRes.ok || csvText.trim().startsWith("<!DOCTYPE") || csvText.includes("<html")) {
      return res.status(502).json({
        error: "Bad response",
        sheetName,
        preview: text.slice(0, 180),
      });
    }

    const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
    const parseRow = (line) =>
      line.match(/(".*?"|[^",\s]+)(?=\s*,|\s*$)/g)?.map((v) => v.replace(/^"|"$/g, "").replace(/""/g, '"')) ||
      line.split(",").map((v) => v.replace(/^"|"$/g, ""));

    const headers = lines.length ? parseRow(lines[0]) : [];
    const items = lines.slice(1).map((line) => {
      const cells = parseRow(line);
      const obj = {};
      headers.forEach((h, i) => {
        obj[h || `col_${i}`] = cells[i] ?? "";
      });
      return obj;
    });

    return res.status(200).json({ ok: true, source: "csv", items });
  } catch (err) {
    return res.status(502).json({ error: "Fetch failed", details: err?.message || String(err) });
  }
}
