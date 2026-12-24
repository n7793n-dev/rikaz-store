const SHEET_ID = "1uSICFb94eR7Zlu2ppJc6m2P1O_xJtN6ndNT9-yw2mig";
const DEFAULT_SHEET = encodeURIComponent("Sheet1");

function cleanPrice(val) {
  const num = Number(String(val || "").replace(/[^\d.-]/g, ""));
  return Number.isFinite(num) && num > 0 ? num + 1000 : (val || "");
}

export default async function handler(req, res) {
  try {
    const sheet = req.query?.sheet ? encodeURIComponent(req.query.sheet) : DEFAULT_SHEET;
    const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&sheet=${sheet}`;
    const response = await fetch(url);
    const text = await response.text();

    const match = text.match(/google\.visualization\.Query\.setResponse\(([\s\S]*)\);?$/);
    if (!match) return res.status(502).json({ ok: false, error: "Failed to parse Google Sheets response" });

    const parsed = JSON.parse(match[1]);
    const cols = (parsed.table?.cols || []).map((c, i) => (c.label || `col_${i}`).trim());
    const rows = parsed.table?.rows || [];

    const items = rows
      .map((r) => {
        const cells = r.c || [];
        if (cells.every((c) => !c || c.v === null || String(c.v).trim() === "")) return null;
        const obj = {};
        cols.forEach((key, idx) => {
          obj[key] = cells[idx]?.f ?? cells[idx]?.v ?? "";
        });

        const rawImgs = String(obj["رابط الصورة"] || "");
        const images = rawImgs.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
        const priceKey = Object.keys(obj).find((k) => k.includes("السعر") && !k.includes("قبل"));

        const cleanObj = {
          ...obj,
          images,
          image: images[0] || "",
          price: priceKey ? cleanPrice(obj[priceKey]) : "",
        };
        delete cleanObj["العملة الجديدة"];
        return cleanObj;
      })
      .filter(Boolean);

    res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=300");
    return res.status(200).json({ ok: true, count: items.length, items });
  } catch (err) {
    return res.status(500).json({ ok: false, error: String(err) });
  }
}
