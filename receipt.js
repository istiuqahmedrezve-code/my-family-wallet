/* My Family Wallet — receipt.js
 * Receipt OCR (Tesseract.js, loaded on demand) and receipt text parsing.
 * The parser is plain JavaScript with no browser dependencies so it can be tested on its own.
 */
(function (root) {
  'use strict';

  const TESSERACT_URL = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';

  /* ---------- Category guessing (shared with app.js) ---------- */
  const CATEGORY_KEYWORDS = {
    produce: ['vegetable', 'veg ', 'potato', 'onion', 'tomato', 'garlic', 'ginger', 'chilli', 'chili', 'carrot', 'cabbage', 'cauliflower', 'brinjal', 'eggplant', 'cucumber', 'spinach', 'lettuce', 'pumpkin', 'gourd', 'okra', 'bean', 'fruit', 'apple', 'banana', 'mango', 'orange', 'grape', 'papaya', 'guava', 'lemon', 'lime', 'pineapple', 'watermelon', 'melon', 'pear', 'dates', 'coconut', 'আলু', 'পেঁয়াজ', 'টমেটো', 'সবজি', 'ফল', 'কলা', 'আম'],
    meat: ['chicken', 'beef', 'mutton', 'goat', 'lamb', 'fish', 'prawn', 'shrimp', 'hilsa', 'ilish', 'rui', 'pangas', 'tilapia', 'meat', 'sausage', 'salami', 'crab', 'মুরগি', 'মাংস', 'মাছ', 'গরু'],
    dairy: ['milk', 'egg', 'cheese', 'yogurt', 'yoghurt', 'curd', 'butter', 'ghee', 'cream', 'doi', 'paneer', 'দুধ', 'ডিম', 'দই', 'ঘি'],
    household: ['soap', 'detergent', 'shampoo', 'tissue', 'toilet', 'cleaner', 'bleach', 'harpic', 'vim', 'lizol', 'wheel', 'surf', 'toothpaste', 'toothbrush', 'dish', 'mop', 'brush', 'napkin', 'diaper', 'sanitizer', 'handwash', 'lotion', 'razor', 'sabun', 'সাবান'],
    groceries: ['rice', 'atta', 'flour', 'maida', 'oil', 'dal', 'lentil', 'sugar', 'salt', 'spice', 'masala', 'turmeric', 'cumin', 'chinigura', 'miniket', 'bread', 'biscuit', 'noodle', 'pasta', 'tea', 'coffee', 'juice', 'water', 'soft drink', 'cola', 'sauce', 'ketchup', 'jam', 'honey', 'cereal', 'oats', 'snack', 'chips', 'chocolate', 'suji', 'semolina', 'চাল', 'ডাল', 'তেল', 'চিনি', 'লবণ', 'আটা', 'ময়দা', 'রুটি'],
    healthcare: ['medicine', 'tablet', 'capsule', 'syrup', 'napa', 'paracetamol', 'vitamin', 'pharmacy', 'bandage', 'ointment', 'ওষুধ'],
    dining: ['restaurant', 'cafe', 'café', 'coffee shop', 'burger', 'pizza', 'kfc', 'takeaway', 'foodpanda', 'pathao food'],
    transport: ['fuel', 'petrol', 'octane', 'diesel', 'cng', 'uber', 'pathao', 'taxi', 'rickshaw', 'bus fare', 'parking', 'toll'],
    utilities: ['electricity', 'desco', 'dpdc', 'wasa', 'titas', 'gas bill', 'internet', 'broadband', 'mobile recharge', 'recharge'],
    education: ['school', 'tuition', 'book', 'notebook', 'pen', 'pencil', 'uniform', 'exam fee', 'stationery'],
    clothing: ['shirt', 'pant', 'trouser', 'dress', 'saree', 'sari', 'panjabi', 'kurta', 'shoe', 'sandal', 'sock', 't-shirt', 'jeans']
  };

  function guessCategory(name) {
    const n = String(name || '').toLowerCase();
    // order matters: specific food groups before the broad grocery bucket
    const order = ['meat', 'dairy', 'produce', 'household', 'healthcare', 'dining', 'transport', 'utilities', 'education', 'clothing', 'groceries'];
    for (const cat of order) {
      for (const kw of CATEGORY_KEYWORDS[cat]) {
        const k = kw.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        if (new RegExp('(^|[^a-z\u0980-\u09ff])' + k).test(n)) return cat;
      }
    }
    return 'groceries';
  }

  /* ---------- Text helpers ---------- */
  const BN_DIGITS = { '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4', '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9' };
  function normaliseDigits(s) { return String(s).replace(/[০-৯]/g, d => BN_DIGITS[d]); }

  const AMOUNT_RE = /\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:[.,]\d{1,2})?/g;

  function parseAmount(token) {
    if (token == null) return NaN;
    let t = String(token).trim();
    if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(t)) t = t.replace(/,/g, '');
    else if (/^\d+,\d{1,2}$/.test(t)) t = t.replace(',', '.');
    return parseFloat(t);
  }

  function amountsIn(line) {
    const out = [];
    const re = new RegExp(AMOUNT_RE.source, 'g');
    let m;
    while ((m = re.exec(line))) out.push(parseAmount(m[0]));
    return out.filter(n => !isNaN(n));
  }
  function lastAmount(line) { const a = amountsIn(line); return a.length ? a[a.length - 1] : NaN; }

  /* ---------- Currency ---------- */
  const CURRENCY_PATTERNS = [
    ['BRL', /R\$|\bBRL\b|\breais?\b/i],
    ['FJD', /FJ\$|\bFJD\b/i],
    ['AUD', /A\$|\bAUD\b/i],
    ['NZD', /NZ\$|\bNZD\b/i],
    ['CAD', /C\$|\bCAD\b/i],
    ['SGD', /S\$|\bSGD\b/i],
    ['BDT', /৳|\bBDT\b|\bTk\.?\b|\bTaka\b/i],
    ['INR', /₹|\bINR\b|\bRs\.?\b/i],
    ['AED', /\bAED\b|\bDhs?\b|د\.إ/i],
    ['EUR', /€|\bEUR\b/i],
    ['GBP', /£|\bGBP\b/i],
    ['JPY', /¥|\bJPY\b|円/i],
    ['USD', /US\$|\bUSD\b|\$/i]
  ];
  function detectCurrency(text, fallback) {
    for (const [code, re] of CURRENCY_PATTERNS) if (re.test(text)) return code;
    return fallback || null;
  }

  /* ---------- Date ---------- */
  const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
  function pad(n) { return String(n).padStart(2, '0'); }
  function validDate(y, m, d) {
    if (y < 100) y += 2000;
    if (m < 1 || m > 12 || d < 1 || d > 31 || y < 2000 || y > 2100) return null;
    return `${y}-${pad(m)}-${pad(d)}`;
  }
  function detectDate(text) {
    const t = normaliseDigits(text);
    let m = t.match(/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
    if (m) return validDate(+m[1], +m[2], +m[3]);
    m = t.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})\b/);
    if (m) {
      let a = +m[1], b = +m[2], y = +m[3];
      // Day-first is the default (Bangladesh, Brazil, UK, EU…). Swap only if impossible otherwise.
      if (b > 12 && a <= 12) [a, b] = [b, a];
      return validDate(y, b, a);
    }
    m = t.match(/\b(\d{1,2})[\s-]*([A-Za-z]{3,9})[\s,-]*(\d{2,4})\b/);
    const monOf = w => MONTHS[w.slice(0, 4).toLowerCase()] || MONTHS[w.slice(0, 3).toLowerCase()];
    if (m && monOf(m[2])) return validDate(+m[3], monOf(m[2]), +m[1]);
    m = t.match(/\b([A-Za-z]{3,9})\s+(\d{1,2}),?\s+(\d{4})\b/);
    if (m && MONTHS[m[1].slice(0, 3).toLowerCase()]) return validDate(+m[3], MONTHS[m[1].slice(0, 3).toLowerCase()], +m[2]);
    return null;
  }

  /* ---------- Keyword lines ---------- */
  const TOTAL_PRIORITY = [
    /grand\s*total/i, /net\s*(total|payable|amount)/i, /total\s*(payable|amount|due)/i, /amount\s*(due|payable)/i, /\bpayable\b/i,
    /(?<!sub[\s-]?)\btotal\b/i, /মোট/
  ];
  const SKIP_ITEM_RE = /(sub[\s-]?total|total|vat|tax|gst|discount|less\b|round|cash|change|card|visa|master|bkash|nagad|rocket|paid|tender|balance|due|invoice|bill\s*no|receipt\s*no|order\s*no|token|tel\b|phone|mobile|hotline|date|time|thank|welcome|\bbin\b|mushak|cashier|counter|customer|member|points|www\.|\.com|address|road|^\s*(item|description|qty|quantity|price|rate|amount)\b|মোট|ভ্যাট)/i;
  const UNIT_TOKEN_RE = /^(\d+(?:\.\d+)?)(kg|kgs|g|gm|gms|gram|grams|ltr|lt|l|litre|liter|ml|pcs|pc|pieces|dz|doz|dozen|pkt|pack)$/i;
  const UNIT_WORD_RE = /^(kg|kgs|g|gm|gms|ltr|lt|l|litre|liter|ml|pcs|pc|dz|doz|dozen|pkt|pack)$/i;

  function normUnitWord(u) {
    u = u.toLowerCase();
    if (/^kgs?$/.test(u)) return 'kg';
    if (/^(g|gm|gms|gram|grams)$/.test(u)) return 'g';
    if (/^(ltr|lt|l|litre|liter)$/.test(u)) return 'l';
    if (u === 'ml') return 'ml';
    if (/^(dz|doz|dozen)$/.test(u)) return 'dozen';
    if (/^(pkt|pack)$/.test(u)) return 'pack';
    return 'pcs';
  }

  const near = (a, b) => Math.abs(a - b) <= Math.max(0.6, Math.abs(b) * 0.02);
  const round2 = n => Math.round(n * 100) / 100;

  function parseItemLine(raw) {
    const line = normaliseDigits(raw).replace(/[|]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!/[A-Za-zঀ-৿]{2,}/.test(line)) return null;
    if (SKIP_ITEM_RE.test(line)) return null;
    const tokens = line.split(' ');
    const tail = [];
    while (tokens.length) {
      const tk = tokens[tokens.length - 1].replace(/^[৳$€£₹¥]|\/-$|^Tk\.?/i, '');
      if (/^[x×*@=:-]$/i.test(tk) || UNIT_WORD_RE.test(tk) || UNIT_TOKEN_RE.test(tk) || /^\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?$|^\d+(?:[.,]\d{1,2})?$/.test(tk) || /^\d+(?:\.\d+)?[x×]$/i.test(tk)) {
        tail.unshift(tk); tokens.pop();
      } else break;
    }
    let name = tokens.join(' ').replace(/^[\d\s.)-]+/, '').replace(/[:\-–]+$/, '').trim();
    if (name.length < 2 || !tail.length) return null;

    let qty = null, unit = 'pcs', nums = [], explicitMult = false;
    for (const tk of tail) {
      const u = tk.match(UNIT_TOKEN_RE);
      if (u) { qty = parseFloat(u[1]); unit = normUnitWord(u[2]); continue; }
      if (UNIT_WORD_RE.test(tk)) { unit = normUnitWord(tk); if (nums.length && qty == null) qty = nums.pop(); continue; }
      if (/^[x×*@]$/i.test(tk)) { explicitMult = true; continue; }
      const q = tk.match(/^(\d+(?:\.\d+)?)[x×]$/i);
      if (q) { qty = parseFloat(q[1]); explicitMult = true; continue; }
      if (/^[=:-]$/.test(tk)) continue;
      const n = parseAmount(tk);
      if (!isNaN(n)) nums.push(n);
    }
    // Quantity embedded at the end of the name, e.g. "Miniket Rice 5kg"
    const inName = name.match(/\s(\d+(?:\.\d+)?)\s?(kg|g|gm|ltr|l|ml|pcs|pc|dozen|pack)$/i);
    if (inName && qty == null) { qty = parseFloat(inName[1]); unit = normUnitWord(inName[2]); }

    if (!nums.length) return null;
    const total = nums[nums.length - 1];
    let unitPrice = total;
    if (qty != null && nums.length >= 2 && near(qty * nums[nums.length - 2], total)) {
      unitPrice = nums[nums.length - 2];
    } else if (nums.length >= 3 && near(nums[nums.length - 3] * nums[nums.length - 2], total)) {
      qty = qty ?? nums[nums.length - 3]; unitPrice = nums[nums.length - 2];
    } else if (nums.length >= 2) {
      const a = nums[nums.length - 2];
      if (qty == null && (explicitMult || (Number.isInteger(a) && a > 0 && a <= 50 && a !== total))) {
        if (a > 0 && near(a * (total / a), total)) { qty = a; unitPrice = round2(total / a); }
      } else if (qty == null && a > 0 && a <= total) {
        const q = total / a;
        if (Math.abs(q - Math.round(q)) < 0.02) { qty = Math.round(q); unitPrice = a; }
      }
    }
    if (qty == null) qty = 1;
    if (qty > 0 && unitPrice === total && qty !== 1) unitPrice = round2(total / qty);
    if (total <= 0 || total > 10000000) return null;
    return { name: name.slice(0, 60), qty, unit, unitPrice: round2(unitPrice), total: round2(total), category: guessCategory(name) };
  }

  /* ---------- Main parser ---------- */
  function parseReceipt(rawText, opts) {
    opts = opts || {};
    const text = normaliseDigits(rawText || '');
    const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);

    // Store name: first line with real words that isn't an address/phone/date line
    let storeName = '';
    for (const l of lines.slice(0, 6)) {
      if (/[A-Za-zঀ-৿]{3,}/.test(l) && !/(tel|phone|mobile|road|house|date|invoice|receipt|vat|bin|www|@|\d{5,})/i.test(l)) {
        storeName = l.replace(/[^\p{L}\p{N}&'.\- ]/gu, '').replace(/\s+/g, ' ').trim();
        if (storeName.length >= 3) break;
      }
    }

    // Total
    let total = NaN, totalLine = -1;
    for (const re of TOTAL_PRIORITY) {
      for (let i = lines.length - 1; i >= 0; i--) {
        if (re.test(lines[i]) && !/sub[\s-]?total/i.test(lines[i])) {
          let v = lastAmount(lines[i]);
          if (isNaN(v) && lines[i + 1]) v = lastAmount(lines[i + 1]);
          if (!isNaN(v) && v > 0) { total = v; totalLine = i; break; }
        }
      }
      if (!isNaN(total)) break;
    }
    if (isNaN(total)) {
      const sub = lines.findIndex(l => /sub[\s-]?total/i.test(l));
      if (sub >= 0) { total = lastAmount(lines[sub]); totalLine = sub; }
    }

    const findAmt = re => { const l = lines.find(x => re.test(x)); return l ? lastAmount(l) : NaN; };
    const vat = findAmt(/\b(vat|tax|gst)\b|ভ্যাট/i);
    const discount = findAmt(/discount|\bless\b|savings/i);
    const subtotal = findAmt(/sub[\s-]?total/i);

    // Items: lines before the total line
    const itemRegion = totalLine > 0 ? lines.slice(0, totalLine) : lines;
    const items = [];
    for (const l of itemRegion) {
      if (storeName && l.includes(storeName)) continue;
      const it = parseItemLine(l);
      if (it && (isNaN(total) || it.total <= total * 1.05)) items.push(it);
    }

    if (isNaN(total) && items.length) total = round2(items.reduce((s, i) => s + i.total, 0));
    if (isNaN(total)) {
      const all = lines.flatMap(amountsIn).filter(n => n < 10000000);
      if (all.length) total = Math.max(...all);
    }

    return {
      storeName,
      date: detectDate(text),
      currency: detectCurrency(text, opts.defaultCurrency),
      total: isNaN(total) ? null : round2(total),
      subtotal: isNaN(subtotal) ? null : subtotal,
      vat: isNaN(vat) ? null : vat,
      discount: isNaN(discount) ? null : discount,
      items
    };
  }

  /* ---------- Image preparation & OCR (browser only) ---------- */
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      if (root.Tesseract) return resolve();
      const s = document.createElement('script');
      s.src = src; s.async = true; s.crossOrigin = 'anonymous';
      s.onload = resolve;
      s.onerror = () => reject(new Error('Could not load the OCR engine. Check your internet connection (needed the first time you scan).'));
      document.head.appendChild(s);
    });
  }

  function fileToImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => { resolve(img); };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That file could not be opened as an image.')); };
      img.src = url;
    });
  }

  // Returns {ocrCanvas, previewDataUrl}. OCR canvas is greyscale with stretched contrast.
  async function prepareImage(file) {
    const img = await fileToImage(file);
    const maxSide = 2000;
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.round(img.naturalWidth * scale), h = Math.round(img.naturalHeight * scale);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0, w, h);

    // preview (smaller, colour) for storage
    const pScale = Math.min(1, 1200 / Math.max(w, h));
    const p = document.createElement('canvas'); p.width = Math.round(w * pScale); p.height = Math.round(h * pScale);
    p.getContext('2d').drawImage(c, 0, 0, p.width, p.height);
    const previewDataUrl = p.toDataURL('image/jpeg', 0.7);

    const data = ctx.getImageData(0, 0, w, h); const d = data.data;
    let min = 255, max = 0; const grey = new Uint8ClampedArray(w * h);
    for (let i = 0, j = 0; i < d.length; i += 4, j++) {
      const g = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      grey[j] = g; if (g < min) min = g; if (g > max) max = g;
    }
    const range = Math.max(1, max - min);
    for (let i = 0, j = 0; i < d.length; i += 4, j++) {
      const v = ((grey[j] - min) / range) * 255;
      d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
    }
    ctx.putImageData(data, 0, 0);
    URL.revokeObjectURL(img.src);
    return { ocrCanvas: c, previewDataUrl };
  }

  async function recognize(source, lang, onProgress) {
    await loadScript(TESSERACT_URL);
    const T = root.Tesseract;
    const worker = await T.createWorker(lang || 'eng', 1, {
      logger: m => { if (onProgress && m.status) onProgress(m.status, m.progress || 0); }
    });
    try {
      const { data } = await worker.recognize(source);
      return data.text || '';
    } finally {
      await worker.terminate();
    }
  }

  // Simple fingerprint used for duplicate-receipt detection
  function fingerprint(store, date, total) {
    return [String(store || '').toLowerCase().replace(/[^a-z0-9ঀ-৿]/g, ''), date || '', Number(total || 0).toFixed(2)].join('|');
  }

  const api = { parseReceipt, parseItemLine, detectDate, detectCurrency, parseAmount, guessCategory, prepareImage, recognize, fingerprint, CATEGORY_KEYWORDS };
  root.ReceiptScanner = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
