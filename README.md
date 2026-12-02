# My Family Wallet

**Family Home Expense & Shopping Tracker** — an installable web app (PWA) for Android, iPhone and desktop.

Track household spending, scan receipts, plan shopping, compare supermarket prices, manage income and budgets, and see how much the family saves each month. All data stays **on your own phone**. Nothing is sent to any server, and nothing personal is ever stored in GitHub.

---

## 1. Put the app online (one time, about 10 minutes)

You need a GitHub account and a repository (for example `my-family-wallet`).

1. **Extract the ZIP** on your computer. You will get a folder called `my-family-wallet`.
2. Open your repository on github.com → **Add file → Upload files**.
3. Open the extracted `my-family-wallet` folder, select **everything inside it** and drag it into the upload area.
   - The files must sit at the **top level** of the repository (you should see `index.html` on the repository's front page, not inside a sub-folder).
   - Make sure the `.github` folder is uploaded too (it contains the automatic deployment).
     - **Mac:** Finder hides folders starting with a dot. Press **Cmd + Shift + .** in the folder to show them before dragging.
     - **Windows:** `.github` is visible normally.
4. Click **Commit changes**.
5. Go to **Settings → Pages**. Under **Build and deployment → Source**, choose **GitHub Actions**.
6. Go to the **Actions** tab. You will see **Deploy My Family Wallet** running (if not, click it and press **Run workflow**). Wait for the green tick ✅ (1–2 minutes).
7. Your app is now live at:
   `https://YOUR-GITHUB-USERNAME.github.io/REPOSITORY-NAME/`
   (the exact link is shown on the finished workflow run and in Settings → Pages).

Every time you upload a newer version of the files, the app updates automatically.

## 2. Install on phones

**Android (Chrome):** open the app link → menu **⋮** → **Install app** (or **Add to Home screen**).

**iPhone (Safari — must be Safari):** open the app link → **Share** button → **Add to Home Screen** → **Add**.

The app then opens full-screen from its own icon and works without internet.

## 3. First steps inside the app

1. **Income & budget** → add salary (tick *Repeats every month*) and set the monthly spending limit and savings target.
2. **Family** → add family members.
3. **Stores & GPS** → add the supermarkets you use (tap *Use my location* while inside the shop).
4. Record expenses with **Add** or **Scan**.
5. **Settings → Back up data** once a month and keep the file in Google Drive or email it to yourself.

Want to look around first? **Settings → Load sample data** fills the app with six months of example data. Use **Settings → Erase all data** before you start for real.

---

## What is included

| Module | What it does |
|---|---|
| Dashboard | Monthly savings, income, expenses, weekly spending, savings rate, budget remaining, spending by category (day/week/month/year), 6-month chart, budget and bill alerts |
| Scan receipt | Camera or photo upload → text recognition → store, date, currency, total, VAT/discount and **individual products**. You review and correct everything before saving. Duplicate receipts are detected. Products are saved one by one for price comparison; any difference to the receipt total (VAT, discount, unread lines) is saved as one adjustment line, so the receipt is **never counted twice**. Optional receipt photo storage. English, English + Bengali, English + Portuguese |
| Add expense | Date, product, category, quantity, unit, unit price, automatic total, currency, store, address, GPS, family member, payment method, receipt photo, notes. Edit and delete any record. Shows the last prices you paid at each store as you type |
| Expenses | Full history with search and filters, CSV export |
| Shopping lists | Weekly, monthly and one-time lists; estimated cost from past prices; tick items as bought; actual vs estimated; remaining items and cost; shopping budget; reuse a list as a template; record bought items as expenses; **cheapest store for this list** |
| Compare prices | Your price history per product, normalised per kg / liter / piece so pack sizes compare fairly; cheapest store; savings calculator; price-history chart; price increase/decrease alerts |
| Stores & GPS | Save stores with GPS, distance from you, open in Google Maps, directions, find nearby supermarkets, visits and spending per store |
| Income & budget | Income by source (salary, business, investments, rental, bonus, other), recurring monthly income, overall and per-category budgets, recurring bills with due-date reminders |
| Savings | Savings calculator, 12-month history, average and projected annual savings, savings goals (emergency fund, holiday, education…) |
| Reports | Daily, weekly, monthly, annual; by category, store, family member, payment method, top products; budget variance; print or save as PDF; CSV for Excel |
| Family | Members with roles, spending per member, merging records from another phone's backup |
| Settings | Home currency (13 currencies), week start, light/dark mode, manual exchange rates, custom categories, JSON backup/restore/merge, CSV export, PIN lock, sample data |

### Currencies
BDT, BRL, USD, FJD, EUR, GBP, AUD, NZD, CAD, INR, SGD, AED, JPY. Each record keeps its own currency. Different currencies are **never added together** unless you switch on conversion and enter a rate in Settings; anything that can't be converted is listed separately rather than silently mixed in.

### Works offline
Recording expenses, lists, savings, budgets, saved prices and reports all work with no internet. Needs internet: the **first** receipt scan (downloads the text-recognition engine, ~10–15 MB, then cached), Google Maps, and installing/updating the app.

---

## Honest limits of this version

- **Data is per phone.** There are no online accounts, so each phone has its own records. To combine, use *Back up data* on one phone and *Restore → Merge* on the other. Live shared family accounts need a cloud database (Firebase or Supabase) and logins — that is Phase 4.
- **Receipt reading is good, not perfect.** Clear, flat, well-lit photos of printed receipts work best. Faded thermal paper, crumpled receipts and handwritten bills will need corrections in the review screen. Bengali recognition is less accurate than English.
- **Exchange rates are typed in by you.** Automatic live rates need an online rate service.
- **Prices are your own recorded prices**, not live supermarket prices (Bangladeshi supermarkets don't publish a reliable price feed).
- **The PIN is a privacy lock, not encryption.** Keep your phone's own screen lock on.
- **iPhone:** if you delete the home-screen app, iOS deletes its data with it. Back up first.
- Not included yet: barcode scanning, bank import, AI suggestions, automatic exchange rates, Bengali/Portuguese interface, push notifications (reminders show inside the app).

## Troubleshooting

| Problem | Fix |
|---|---|
| **404 page** | `index.html` must be at the top level of the repository, and Settings → Pages → Source must be **GitHub Actions**. Check the Actions tab for a red ❌ and open it — the "Check that all app files…" step names any missing file. |
| Workflow not running | Make sure `.github/workflows/deploy.yml` exists in the repository (see the Mac tip above). Actions tab → Deploy My Family Wallet → **Run workflow**. |
| "Pages is not available" on a private repository | GitHub Pages for private repositories needs a paid GitHub plan. Make the repository **public** instead (Settings → General → Danger zone → Change visibility). This is safe: the repository holds only app code — your financial data never leaves your phone. |
| Alternative without Actions | Settings → Pages → Source: **Deploy from a branch** → `main` → `/ (root)` → Save. The app works the same way. |
| Old version still showing | Close the app completely and open it again (twice if needed). |
| GPS not working | Allow location for the site in the browser/phone settings. GPS only works on the https:// GitHub Pages link. |
| Camera doesn't open on iPhone | Use the app from Safari or the home-screen icon, and allow camera access when asked. |

## Privacy and security

- All records, receipt photos and settings are stored in your browser's IndexedDB on your device.
- **Never upload backup (.json) or export (.csv) files to GitHub.** The included `.gitignore` and the deployment workflow only publish the app files.
- The only outside request the app makes is to download the open-source OCR engine (Tesseract.js from cdn.jsdelivr.net) when you scan your first receipt. The receipt image itself is processed on your phone, not uploaded.

## Files

```
index.html            App page
styles.css            Design (dark green / white, light and dark mode)
app.js                All app features
receipt.js            Receipt text recognition and parsing
manifest.json         Install settings for Android/iPhone
sw.js                 Offline support (service worker)
icon-192.png, icon-512.png, icon-maskable-512.png, apple-touch-icon.png
.nojekyll             Tells GitHub Pages to serve files as they are
.gitignore            Keeps backups/exports out of the repository
.github/workflows/deploy.yml   Automatic deployment to GitHub Pages
```

Version 1.0.0
