<div align="center">
  <img src="docs/assets/banner.jpg" alt="LeadPulse Studio Banner" width="100%" />

  <br />

  <h1>⚡ LeadPulse Studio</h1>
  <p><strong>Apollo.io-Powered B2B Lead Enricher, Smart Title Matcher &amp; 0-Credit Email Pattern Engine</strong></p>
  <p><em>Bulk Web App requires <strong>no LinkedIn account</strong> • Optional Chrome Extension included for Sales Navigator page scanning</em></p>

  <p>
    <a href="https://github.com/ADEEBK195/LeadPulse-LinkedIn-Lead-Enricher/stargazers"><img src="https://img.shields.io/github/stars/ADEEBK195/LeadPulse-LinkedIn-Lead-Enricher?style=flat-square&color=2563eb" alt="Stars" /></a>
    <img src="https://img.shields.io/badge/Powered%20By-Apollo.io%20API-2563eb?style=flat-square" alt="Apollo.io API" />
    <img src="https://img.shields.io/badge/LinkedIn%20Required%3F-No%20(Optional%20Ext.)-10b981?style=flat-square" alt="No LinkedIn Required" />
    <img src="https://img.shields.io/badge/Backend-Zero--Dependency%20Node.js-10b981?style=flat-square&logo=node.js&logoColor=white" alt="Zero-Dependency Node.js" />
    <img src="https://img.shields.io/badge/Email%20Patterns-19%20Formulas-6366f1?style=flat-square" alt="19 Formulas" />
    <img src="https://img.shields.io/badge/Default%20Titles-141%20Designations-0ea5e9?style=flat-square" alt="141 Designations" />
    <img src="https://img.shields.io/badge/License-ISC-slate?style=flat-square" alt="License" />
  </p>

  <p>
    <a href="#-apollo-vs-linkedin--how-it-actually-works">Apollo vs. LinkedIn</a> •
    <a href="#-how-it-saves-credits">Credit Savings</a> •
    <a href="#-key-features">Features</a> •
    <a href="#-architecture">Architecture</a> •
    <a href="#-option-1-bulk-web-app-recommended">Bulk Web App</a> •
    <a href="#-option-2-optional-chrome-extension">Chrome Extension</a>
  </p>
</div>

---

**LeadPulse Studio** is a credit-conscious B2B lead enrichment suite powered by **Apollo.io** with two ways to run:

1. **Bulk Web App (Recommended · Zero LinkedIn Required)** — A local browser studio (`localhost:3000`, zero `npm install`) that searches Apollo.io directly by company name, domain, or LinkedIn company link—up to **500 leads per company**—with **no LinkedIn account, cookies, or Sales Navigator subscription needed**.
2. **Optional Chrome Extension (Manifest V3)** — A floating helper widget if you already browse LinkedIn / Sales Navigator and want to scan visible search-result cards on screen and enrich them via Apollo.

Both share the same **Title Intelligence** and **Email Pattern Intelligence** engines so you stop burning Apollo credits on wrong departments or duplicate email reveals.

---

## 🔍 Apollo vs. LinkedIn — How It Actually Works

To be completely transparent about what this tool does under the hood:

| Capability | Powered By | Requires LinkedIn? | Credit Cost |
| :--- | :---: | :---: | :---: |
| **Company & decision-maker search** (Web App) | Apollo.io (`/api/v1/mixed_people/api_search`) | **No** | 0 credits |
| **Title matching & department filtering** | Local JS (`title-intelligence.js`) | **No** | 0 credits |
| **Email pattern deduction & prediction** | Local JS (`email-pattern-intelligence.js`) | **No** | 0 credits |
| **Email reveal & verification** | Apollo.io (`/v1/people/match`) | **No** | 1 credit / found email |
| **Direct LinkedIn profile URL in output** | Apollo.io (`/v1/people/match`) | **No** | Returned reliably on **credit-unlocked** leads only |
| **Manual last-name lookup link** (preview rows) | Google search helper (`site:linkedin.com/in`) | Optional browser click | 0 credits |
| **Reading visible Sales Nav search cards** | Chrome Extension (`Scan Page`) | Yes (logged-in tab) | 0 credits |

> **Key takeaway:** You don't need LinkedIn to discover decision makers or generate emails. In the Bulk Web App, **LinkedIn profile URLs are mainly an output field returned for leads unlocked with Apollo credits** (Apollo's free preview masks both last names and direct LinkedIn URLs). For colleagues you add at **0 credits** via the pattern engine, you can still use the preview row's `site:linkedin.com/in` lookup link to verify their last name manually.

---

## ✨ How It Saves Credits

<p align="center">
  <img src="docs/assets/email-pattern-workflow.jpg" alt="0-Credit Email Pattern Deduction Workflow" width="100%" />
</p>

Instead of spending 1 Apollo credit on every employee at the same company, LeadPulse learns the company's email convention from your **first verified unlock** and predicts colleagues' emails locally at **0 credits**:

| Step | Action | Credits Used |
| :--- | :--- | :---: |
| **1. Preview Candidates** | Search Apollo by company name/domain & filter decision makers via smart title matching | **0 credits** |
| **2. Unlock 1st Employee** | Verify one lead via Apollo (e.g., `Ron Calton` → `rcalton@pyramidfoods.net`, plus direct LinkedIn URL) | **1 credit** |
| **3. Auto-Deduce Formula** | Engine detects `{f}{last}@pyramidfoods.net` (`85%` confidence from 1 verified sample) | **0 credits** |
| **4. Add Colleagues** | Click **✨ Add (0 cr)** per row or **✨ Add All Expected** (e.g., `dsweaney@pyramidfoods.net`) | **0 credits** |
| **5. Confirm (Optional)** | Unlock a 2nd employee anytime with Apollo to confirm the formula and boost confidence to **`100%`** | **1 credit** |

> **💡 0-Credit Last-Name Workflow:** Because Apollo's free preview hides last names, each preview row includes a **Google `site:linkedin.com/in` lookup button** (0 credits). Grab the colleague's real last name, type it into the inline name box, and LeadPulse immediately predicts their corporate email at **0 credits**.

---

## 🚀 Key Features

### 🧠 Email Pattern Intelligence (`email-pattern-intelligence.js`)
- **19 corporate email formulas** supported out of the box:
  `{f}{last}`, `{first}.{last}`, `{first}{last}`, `{f}.{last}`, `{f}_{last}`, `{f}-{last}`, `{first}`, `{first}_{last}`, `{first}-{last}`, `{first}{l}`, `{first}.{l}`, `{first}_{l}`, `{last}{f}`, `{last}.{f}`, `{last}`, `{last}.{first}`, `{last}{first}`, `{f}{m}{last}`, `{first}.{m}.{last}`
- **Multi-part & compound name parsing** (`parseNameTokens`) with middle-initial pattern support.
- **Consumer domain protection** — ignores personal providers (`gmail.com`, `yahoo.com`, `outlook.com`, `icloud.com`, `proton.me`, etc.) so they are never learned as company domains.
- **Confidence escalation & persistence** — 1 verified sample = `85%`, 2+ matching samples = `100%`, persisted in `localStorage` (`leadpulse_email_patterns`) with a `clearPatterns()` helper.
- **Dual-action controls** — every predicted row keeps **both** `✨ Add (0 cr)` and `⚡ Unlock (1 cr)` so you always choose whether to predict for free or unlock with Apollo (including retrieving the direct LinkedIn profile URL).

### 🎯 Smart Semantic Title & Department Intelligence (`title-intelligence.js`)
- **141 pre-loaded default buyer & executive designations** covering retail, grocery, supermarkets, pharmacies, wholesale, and general B2B leadership.
- **52 synonym & abbreviation expansion mappings** — automatically connects `CEO` ↔ `Chief Executive Officer`, `VP` ↔ `Vice President` / `SVP` / `EVP`, `GM` ↔ `General Manager`, `MD` ↔ `Managing Director`, and more.
- **Incompatible department shield** — automatically filters out irrelevant buying categories (e.g., liquor, wine, beer, meat, poultry, seafood, dairy, frozen, produce, bakery, deli, apparel, automotive, electronics, hardware, pet, tobacco) **before** spending credits.
- **Frontline exclusion** — skips non-decision-maker roles (cashiers, clerks, stockers, drivers, customer service).
- **Relevance scoring & categories** — ranks executives, buyers, category managers, store directors, and wellness/pharmacy leads so the best decision makers surface first.

### 📈 High-Capacity Extraction & Universal Export
- **Up to 500 leads per company** with automatic multi-page Apollo pagination (`per_page=100`).
- **Exact organization resolution & matching** to avoid pulling employees from similarly named companies.
- **1-click export** to **CSV** or **Google Sheets (TSV clipboard copy)** with clean email values for both Apollo-verified and pattern-deduced leads.
- **Multi-industry ready** — customize or reset target designations right in the UI for any B2B vertical.

---

## 🏗️ Architecture

```mermaid
flowchart LR
    subgraph Primary["Primary Flow (No LinkedIn Required)"]
        WEB["Bulk Web App\n(localhost:3000 · Zero Deps)"]
        SRV["server.js\n/api/preview-candidates\n/api/unlock-candidate\n/api/auto-enrich-buyers"]
    end

    subgraph Optional["Optional Companion"]
        EXT["Chrome Extension (MV3)\nScan Page (reads active LinkedIn tab)\nAuto-Extract (queries Apollo API)"]
    end

    subgraph Core["Shared Local Engines"]
        TI["title-intelligence.js\n141 Titles · 52 Synonyms\nDept Shield & Scoring"]
        EPI["email-pattern-intelligence.js\n19 Formulas · Confidence Scoring\nlocalStorage Persistence"]
    end

    subgraph External["API & Export"]
        AP["Apollo.io API\nSearch · Org Resolve · Match\n(Returns email + LinkedIn URL on unlock)"]
        OUT["CSV Download &\nGoogle Sheets TSV Copy"]
    end

    WEB --> SRV
    SRV --> TI
    SRV --> AP
    WEB --> EPI
    EXT --> TI
    EXT --> EPI
    EXT --> AP
    WEB --> OUT
    EXT --> OUT
```

---

## 💻 Option 1: Bulk Web App (Recommended)

Works completely standalone with **no LinkedIn account required**.

### Prerequisites
- **Node.js** (LTS recommended) — **no `npm install` needed** (uses Node.js built-in modules only).

### Quick Start

**Windows (1-click):**
- Double-click `start-app.bat` (or `start.bat`) — starts the server and opens `http://localhost:3000`.

**macOS / Linux / Terminal:**
```bash
cd bulk-enricher-app
node server.js
```
Then open `http://localhost:3000` in your browser.

### Usage
1. Paste your **Apollo.io API Key** at the top and click **Save Key** (stored locally in your browser's `localStorage`).
2. Paste company names, website domains, or LinkedIn company links (one per line).
3. Review or customize **Target Buyer & Decision Maker Designations** (click **Reset Defaults** anytime).
4. Set **Max Leads / Co.** (`1`–`500`).
5. Choose your mode:
   - **`👀 Preview Candidates First (0 Credits)`** — inspect candidates, unlock 1 lead to learn the company pattern (and get their LinkedIn URL), then add colleagues at **0 credits**.
   - **`🚀 Auto-Enrich Leads`** — end-to-end automated Apollo pipeline across all listed companies.
6. Export via **`📥 Download CSV`** or **`📋 Copy (Google Sheets)`**.

### Local API Endpoints

| Endpoint | Method | Purpose |
| :--- | :---: | :--- |
| `/api/preview-candidates` | `POST` | Search & score matching decision makers in Apollo (**0 credits**) |
| `/api/unlock-candidate` | `POST` | Reveal a single candidate's email & LinkedIn URL via Apollo `/v1/people/match` |
| `/api/auto-enrich-buyers` | `POST` | Full automated search → score → verify pipeline with pagination up to 500 leads/co. |

---

## 🧩 Option 2: Optional Chrome Extension

Only needed if you already browse **LinkedIn / Sales Navigator** search results and want to scan visible profile cards directly off the page before enriching via Apollo.

### Installation
1. Clone or download this repository.
2. Open Google Chrome and navigate to `chrome://extensions/`.
3. Enable **Developer mode** (toggle in the top-right corner).
4. Click **Load unpacked** (top-left).
5. Select the `chrome-extension/` folder inside this repository.
6. Click the **LeadPulse** icon in your Chrome toolbar, paste your [Apollo.io API Key](https://app.apollo.io/#/settings/integrations/api_keys), optionally customize filter titles, and click **Save Settings**.

### Usage
1. Open any LinkedIn Sales Navigator **people search results** or **company** page.
2. Click the floating **`⚡ LeadPulse Scraper`** pill in the bottom-right corner.
3. Click **`🔍 Scan Page`** (reads the visible LinkedIn cards) or **`⚡ Auto-Extract Decision Makers`** (queries Apollo directly for the detected company).
4. Add predicted emails at **0 credits**, or unlock verified emails + direct LinkedIn URLs via Apollo.
5. Click **`📥 Download CSV`** or **`📋 Copy (Google Sheets)`**.

---

## 📁 Project Structure

```text
LeadPulse-LinkedIn-Lead-Enricher/
├── bulk-enricher-app/
│   ├── package.json
│   ├── server.js                          # Zero-dependency Node.js backend & Apollo proxy
│   └── public/
│       ├── index.html                     # LeadPulse Studio UI
│       ├── style.css                      # Modern dashboard styling
│       ├── app.js                         # Preview, pattern deduction, batch & export logic
│       ├── email-pattern-intelligence.js  # 19-formula email pattern engine
│       └── title-intelligence.js          # 141-title semantic matcher & dept shield
├── chrome-extension/                      # Optional LinkedIn / Sales Nav helper (MV3)
│   ├── manifest.json
│   ├── background.js                      # Service worker handling Apollo API calls
│   ├── content.js & content.css           # Floating Sales Navigator widget
│   ├── popup.html & popup.js              # Extension settings popup (API key & titles)
│   ├── email-pattern-intelligence.js      # Pattern deduction engine for extension
│   ├── title-intelligence.js              # Semantic title matcher for extension
│   └── icons/                             # 16px / 48px / 128px extension icons
├── docs/
│   └── assets/
│       ├── banner.jpg                     # README hero banner
│       └── email-pattern-workflow.jpg     # 0-credit workflow diagram
├── start-app.bat / start.bat              # Windows 1-click launchers
├── generate_icons.js                      # Icon generator utility
├── INSTRUCTIONS_FOR_COLLEAGUE.txt         # Quick-start guide for non-technical teammates
└── README.md
```

---

## 📊 Export Format

Both CSV download and Google Sheets TSV clipboard copy use the following column layout:

| Company Name | First Name | Last Name | Designation | Email | LinkedIn Link | Company Website |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Pyramid Foods | Ron | Calton | VP Operations | `rcalton@pyramidfoods.net` | Apollo LinkedIn URL *(unlocked)* | `pyramidfoods.net` |
| Pyramid Foods | David | Sweaney | Grocery Buyer | `dsweaney@pyramidfoods.net` | Available on Apollo unlock | `pyramidfoods.net` |

*(Exact exported header row: `Company Name,Frist Name,Last name,Designation,Email,linkedin link,Company Website link` to match existing Google Sheets templates.)*

---

## 🔒 Privacy & Credit Safety Notes

- **Zero LinkedIn account risk (Bulk Web App)**: Never touches LinkedIn cookies, sessions, or credentials—all discovery runs through the official Apollo.io API.
- **API keys stay local**: Saved only in browser `localStorage` (web app) or `chrome.storage.local` (extension)—never hardcoded, logged to disk, or sent anywhere except `https://api.apollo.io`.
- **Apollo plan note**: Apollo's API endpoints require a valid Apollo API key on a plan that supports API access.
- **LinkedIn IDs / URLs**: Returned reliably only for contacts unlocked with Apollo credits; predicted 0-credit rows do not consume credits to reveal profile URLs.
- **Verify predicted emails before large campaigns**: Predicted emails follow the deduced corporate formula (`85%`–`100%` confidence) and are tagged visually in the UI before export; consider running them through an email verifier before high-volume outreach.

---

## 🛠️ Tech Stack

- **Frontend**: Vanilla HTML5, CSS3, ES6+ JavaScript (no build step)
- **Backend**: Node.js built-in modules (`http`, `https`, `fs`, `path`, `url`)
- **Optional Extension**: Chrome Extensions Manifest V3
- **Data & Enrichment API**: [Apollo.io API](https://apolloio.github.io/apollo-api-docs/)

---

## 📄 License

Licensed under the **ISC License**.
