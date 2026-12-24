// Rikaz-ye Store - Frontend Security, URL Validation & Price Normalization Helpers
// ضع هذه الدوال في أعلى ملف الواجهة (app.js أو داخل وسم <script> في index.html)

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeHttpsUrl(url, fallback = '') {
  const raw = String(url ?? '').trim();
  if (!raw) return fallback;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' ? parsed.href : fallback;
  } catch {
    return fallback;
  }
}

function normalizeRikazPrice(rawPrice) {
  let text = String(rawPrice ?? '').trim();
  if (!text) return '';

  text = text
    .replace(/\(?\s*العملة\s*الجديدة\s*\)?/gi, '')
    .replace(/\(?\s*عملة\s*جديدة\s*\)?/gi, '')
    .replace(/\(?\s*العملة\s*القديمة\s*\)?/gi, '')
    .replace(/\(?\s*عملة\s*قديمة\s*\)?/gi, '')
    .trim();

  const numericMatch = text.replace(/[,،]/g, '').match(/\d+(\.\d+)?/);
  if (!numericMatch) return text;

  const baseAmount = parseFloat(numericMatch[0]);
  if (!Number.isFinite(baseAmount)) return text;

  if (baseAmount < 0 || baseAmount > 100000000) return text;
  const updatedAmount = baseAmount + 1000;
  return `${updatedAmount.toLocaleString('en-US')} ريال`;
}

function renderProductCard(product) {
  const safeName = escapeHtml(product?.name || 'منتج');
  const safeDesc = escapeHtml(product?.description || '');
  const safePrice = escapeHtml(normalizeRikazPrice(product?.price));
  const safeImg = escapeHtml(safeHttpsUrl(product?.image, ''));

  const imgHtml = safeImg
    ? `<img src="${safeImg}" alt="${safeName}" loading="lazy" />`
    : '';

  return `
    <article class="product-card">
      ${imgHtml}
      <div class="product-info">
        <h3>${safeName}</h3>
        <p>${safeDesc}</p>
        <span class="product-price">${safePrice}</span>
      </div>
    </article>
  `;
}

async function loadRikazProducts() {
  const res = await fetch("/api/products");
  const data = await res.json();
  if (!data.ok) return [];
  return data.items;
}
