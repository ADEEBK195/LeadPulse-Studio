<div align="center">
  <img src="docs/assets/banner.jpg" alt="LeadPulse Studio Banner" width="100%" />

  <br />

  <h1>⚡ LeadPulse Studio</h1>
  <p><strong>Intelligent LinkedIn &amp; Sales Navigator Lead Scraper, Smart Title Matcher &amp; 0-Credit Email Pattern Enricher</strong></p>

  <p>
    <a href="https://github.com/ADEEBK195/LeadPulse-LinkedIn-Lead-Enricher/stargazers"><img src="https://img.shields.io/github/stars/ADEEBK195/LeadPulse-LinkedIn-Lead-Enricher?style=flat-square&color=2563eb" alt="Stars" /></a>
    <img src="https://img.shields.io/badge/Extension-Manifest%20V3-7c3aed?style=flat-square&logo=googlechrome&logoColor=white" alt="Manifest V3" />
    <img src="https://img.shields.io/badge/Backend-Zero--Dependency%20Node.js-10b981?style=flat-square&logo=node.js&logoColor=white" alt="Zero-Dependency Node.js" />
    <img src="https://img.shields.io/badge/Email%20Patterns-19%20Formulas-6366f1?style=flat-square" alt="19 Formulas" />
    <img src="https://img.shields.io/badge/Default%20Titles-141%20Designations-0ea5e9?style=flat-square" alt="141 Designations" />
    <img src="https://img.shields.io/badge/License-ISC-slate?style=flat-square" alt="License" />
  </p>

  <p>
    <a href="#-how-it-saves-credits">Credit Savings</a> •
    <a href="#-key-features">Features</a> •
    <a href="#-architecture">Architecture</a> •
    <a href="#-option-1-chrome-extension">Chrome Extension</a> •
    <a href="#-option-2-bulk-web-app">Bulk Web App</a> •
    <a href="#-project-structure">Structure</a>
  </p>
</div>

---

**LeadPulse Studio** is a two-in-one lead generation suite built for **LinkedIn Sales Navigator** and **Apollo.io**:

1. **Chrome Extension (Manifest V3)** — Floating widget inside LinkedIn & Sales Navigator to scan search result pages or auto-extract decision makers directly from company pages.
2. **Bulk Web App (Zero-Dependency Node.js)** — Local browser studio (`localhost:3000`) for batch enrichment across company names, domains, or LinkedIn company links—up to **500 leads per company**—with **zero `npm install` required**.

Both share the same **Title Intelligence** and **Email Pattern Intelligence** engines so you stop wasting Apollo credits on wrong departments or duplicate email lookups.

---

## ✨ How It Saves Credits

<p align="center">
  <img src="docs/assets/email-pattern-workflow.jpg" alt="0-Credit Email Pattern Deduction Workflow" width="100%" />
</p>

Instead of spending 1 Apollo credit on every single employee at the same company, LeadPulse learns the company's email convention from your **first verified unlock** and predicts colleagues' emails locally at **0 credits**:

| Step | Action | Credits Used |
| :--- | :--- | :---: |
| **1. Preview Candidates** | Search companies, resolve orgs, and filter decision makers via smart title matching | **0 credits** |
| **2. Unlock 1st Employee** | Verify one lead via Apollo (e.g., `Ron Calton` → `rcalton@pyramidfoods.net`) | **1 credit** |
| **3. Auto-Deduce Formula** | Engine detects `{f}{last}@pyramidfoods.net` (`85%` confidence from 1 verified sample) | **0 credits** |
| **4. Add Colleagues** | Click **✨ Add (0 cr)** per row or **✨ Add All Expected** (e.g., `dsweaney@pyramidfoods.net`) | **0 credits** |
| **5. Confirm (Optional)** | Unlock a 2nd employee anytime with Apollo to verify the formula and boost confidence to **`100%`** | **1 credit** |

> **💡 0-Credit Last-Name Secret:** When Apollo's free preview masks a colleague's last name, click **🔍 LinkedIn (0 cr)** on that row, type their real last name into the inline name box, and LeadPulse immediately predicts their corporate email at **0 credits**.

---

## 🚀 Key Features

### 🧠 Email Pattern Intelligence (`email-pattern-intelligence.js`)
- **19 corporate email formulas** supported out of the box:
  `{f}{last}`, `{first}.{last}`, `{first}{last}`, `{f}.{last}`, `{f}_{last}`, `{f}-{last}`, `{first}`, `{first}_{last}`, `{first}-{last}`, `{first}{l}`, `{first}.{l}`, `{first}_{l}`, `{last}{f}`, `{last}.{f}`, `{last}`, `{last}.{first}`, `{last}{first}`, `{f}{m}{last}`, `{first}.{m}.{last}`
- **Multi-part & compound name parsing** (`parseNameTokens`) and middle-initial pattern support.
- **Consumer domain protection** — ignores personal providers (`gmail.com`, `yahoo.com`, `outlook.com`, `icloud.com`, `proton.me`, etc.) so they are never mistakenly learned as company domains.
- **Confidence escalation & persistence** — 1 verified sample = `85%`, 2+ matching samples = `100%`, saved in `localStorage` (`leadpulse_email_patterns`) across sessions with a `clearPatterns()` helper.
- **Dual-action controls** — every predicted row keeps **both** `✨ Add (0 cr)` and `⚡ Unlock (1 cr)` so you always control when to spend an Apollo credit.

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
- **Multi-industry ready** — customize or reset target designations right in the UI for retail, grocery, pharmacy, wellness, convenience, or any B2B vertical.

---

## 🏗️ Architecture

```mermaid
flowchart LR
    subgraph Inputs["Entry Points"]
        SN["LinkedIn / Sales Navigator\n(Chrome Extension · MV3)"]
        WEB["Company Names, Domains & Links\n(Bulk Web App · localhost:3000)"]
    end

    subgraph Core["Shared Intelligence Engines"]
        TI["title-intelligence.js\n141 Titles · 52 Synonyms\nDept Shield & Scoring"]
        EPI["email-pattern-intelligence.js\n19 Formulas · Confidence Scoring\nlocalStorage Persistence"]
    end

    subgraph Backend["Local Node.js Server (Zero Deps)"]
        SRV["server.js\n/api/preview-candidates\n/api/auto-enrich-buyers\n/api/unlock-candidate"]
    end

    subgraph External["APIs & Output"]
        AP["Apollo.io API\n(Search · Org Resolve · Match)"]
        OUT["CSV Download &\nGoogle Sheets TSV Copy"]
    end

    SN --> TI
    SN --> EPI
    SN --> AP
    WEB --> SRV
    SRV --> TI
    SRV --> AP
    WEB --> EPI
    SN --> OUT
    WEB --> OUT
```

---

## 🧩 Option 1: Chrome Extension

Use directly while browsing **LinkedIn** or **LinkedIn Sales Navigator** search results and company pages.

### Installation
1. Clone or download this repository.
2. Open Google Chrome and navigate to `chrome://extensions/`.
3. Enable **Developer mode** (toggle in the top-right corner).
4. Click **Load unpacked** (top-left).
5. Select the `chrome-extension/` folder inside this repository.
6. Click the **LeadPulse** icon in your Chrome toolbar, paste your [Apollo.io API Key](https://app.apollo.io/#/settings/integrations/api_keys), optionally customize filter titles, and click **Save Settings**.

### Usage
1. Open any LinkedIn Sales Navigator **company page** or **people search results** page.
2. Click the floating **`⚡ LeadPulse Scraper`** pill in the bottom-right corner.
3. Use:
   - **`⚡ Auto-Extract Decision Makers`** on company pages, or
   - **`🔍 Scan Page`** on search results to evaluate titles, preview expected emails, add at **0 credits**, or unlock via Apollo.
4. Click **`📥 Download CSV`** or **`📋 Copy (Google Sheets)`**.

---

## 💻 Option 2: Bulk Web App

Use when you have a batch of company names, website domains, or LinkedIn company links.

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
   - **`👀 Preview Candidates First (0 Credits)`** — inspect candidates, unlock 1 lead to learn the company pattern, then add all colleagues at **0 credits**.
   - **`🚀 Auto-Enrich Leads`** — end-to-end automated pipeline across all listed companies.
6. Export via **`📥 Download CSV`** or **`📋 Copy (Google Sheets)`**.

### Local API Endpoints

| Endpoint | Method | Purpose |
| :--- | :---: | :--- |
| `/api/preview-candidates` | `POST` | Search & score matching decision makers across companies (**0 Apollo credits**) |
| `/api/unlock-candidate` | `POST` | Reveal a single candidate's verified email via Apollo `/v1/people/match` |
| `/api/auto-enrich-buyers` | `POST` | Full automated search → score → verify pipeline with pagination up to 500 leads/co. |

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
├── chrome-extension/
│   ├── manifest.json                      # Chrome Extension Manifest V3 config
│   ├── background.js                      # Service worker handling Apollo API calls
│   ├── content.js                         # Floating Sales Navigator scraper widget
│   ├── content.css                        # Widget styling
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
| Pyramid Foods | Ron | Calton | VP Operations | `rcalton@pyramidfoods.net` | Profile URL | `pyramidfoods.net` |
| Pyramid Foods | David | Sweaney | Grocery Buyer | `dsweaney@pyramidfoods.net` | Profile URL | `pyramidfoods.net` |

*(Exact exported header row: `Company Name,Frist Name,Last name,Designation,Email,linkedin link,Company Website link` to match existing Google Sheets templates.)*

---

## 🔒 Privacy & Credit Safety Notes

- **API keys stay local**: Saved only in browser `localStorage` (web app) or `chrome.storage.local` (extension)—never hardcoded, logged to disk, or sent anywhere except `https://api.apollo.io`.
- **Apollo plan note**: Apollo's API endpoints require a valid Apollo API key on a plan that supports API access.
- **No credit charge on misses**: Searching, previewing, and unmatched lookups consume **0 credits**; pattern-deduced emails consume **0 credits**.
- **Verify predicted emails before large campaigns**: Predicted emails follow the deduced corporate formula (`85%`–`100%` confidence) and are tagged visually in the UI before export; consider running them through an email verifier before high-volume outreach.

---

## 🛠️ Tech Stack

- **Frontend**: Vanilla HTML5, CSS3, ES6+ JavaScript (no build step)
- **Backend**: Node.js built-in modules (`http`, `https`, `fs`, `path`, `url`)
- **Extension**: Chrome Extensions Manifest V3
- **Enrichment API**: [Apollo.io API](https://apolloio.github.io/apollo-api-docs/)

---

## 📄 License

Licensed under the **ISC License**.
