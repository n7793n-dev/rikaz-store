export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=120");

  const sheetId = process.env.SHEET_ID;
  if (!sheetId) {
    return res.status(500).json({ error: "Missing SHEET_ID" });
  }

  const rawSheet = (process.env.SHEET_NAME || "").trim();
  const useNamedSheet = rawSheet && !rawSheet.includes("?") && !rawSheet.includes("ppConfig");
  const sheetParam = useNamedSheet ? `&sheet=${encodeURIComponent(rawSheet)}` : "";

  const headersReq = {
    "User-Agent": "Mozilla/5.0",
    "Accept": "text/csv,application/json,*/*",
  };

  try {
    const gvizUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:json${sheetParam}`;
    const response = await fetch(gvizUrl, { redirect: "follow", headers: headersReq });
    const text = await response.text();

    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");

    if (response.ok && start !== -1 && end !== -1 && text.includes("setResponse")) {
      const data = JSON.parse(text.slice(start, end + 1));
      const cols = (data.table?.cols || []).map((c, idx) => c.label || c.id || `col_${idx}`);
      const items = (data.table?.rows || []).map((r) => {
        const obj = {};
        (r.c || []).forEach((cell, i) => {
          obj[cols[i] || `col_${i}`] = cell ? (cell.f ?? cell.v ?? "") : "";
        });
        return obj;
      });
      return res.status(200).json({ ok: true, source: "gviz", items });
    }

    const csvUrls = [
      `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv${sheetParam}`,
      `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv&gid=0`,
    ];

    for (const csvUrl of csvUrls) {
      const csvRes = await fetch(csvUrl, { redirect: "follow", headers: headersReq });
      const csvText = await csvRes.text();
      const trimmed = csvText.trim();

      if (csvRes.ok && trimmed && !trimmed.startsWith("<!DOCTYPE") && !trimmed.includes("<html")) {
        const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
        const parseRow = (line) => {
          const out = [];
          let cur = "";
          let inQuotes = false;
          for (let i = 0; i < line.length; i++) {
            const ch = line[i];
            if (ch === '"') {
              if (inQuotes && line[i + 1] === '"') {
                cur += '"';
                i++;
              } else {
                inQuotes = !inQuotes;
              }
            } else if (ch === "," && !inQuotes) {
              out.push(cur);
              cur = "";
            } else {
              cur += ch;
            }
          }
          out.push(cur);
          return out;
        };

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
      }
    }

    return res.status(502).json({
      error: "Bad response",
      sheetName: rawSheet || "default",
      preview: text.slice(0, 180),
    });
  } catch (err) {
    return res.status(502).json({ error: "Fetch failed", details: err?.message || String(err) });
  }
}
