document.addEventListener('DOMContentLoaded', () => {
  const DEFAULT_DESIGNATIONS = (window.TitleIntelligence && window.TitleIntelligence.DEFAULT_DESIGNATIONS)
    ? window.TitleIntelligence.DEFAULT_DESIGNATIONS
    : [
      "Store Director",
      "Director of Stores",
      "Store Manager",
      "General Store Manager",
      "District Manager",
      "Director of Retail Operations",
      "President",
      "President & CEO",
      "Owner",
      "Co-Owner",
      "CEO",
      "Founder",
      "Vice President",
      "VP",
      "Managing Director",
      "General Manager",
      "VP of Sales",
      "VP Sales",
      "Vice President of Sales",
      "Director of Sales",
      "Sales Director",
      "Head of Sales",
      "Sales Manager",
      "Director of Business Development",
      "VP Business Development",
      "Sales and Business Development",
      "Buyer",
      "Senior Buyer",
      "Grocery Buyer",
      "Center Store Buyer",
      "Supplements Buyer",
      "Wellness Buyer",
      "Health & Beauty Buyer",
      "Pharmacy Buyer",
      "Category Manager",
      "Director of Center Store",
      "Head of Purchasing - Grocery",
      "Purchasing Manager",
      "Director of Purchasing",
      "Procurement Manager",
      "Director of Procurement",
      "Merchandising Manager",
      "Director of Merchandising",
      "Merchant",
      "General Merchandise Manager",
      "Pharmacy Director",
      "Director of Health & Wellness"
    ];

  const apiKeyInput = document.getElementById('apiKey');
  const btnSaveKey = document.getElementById('btnSaveKey');
  const companyListInput = document.getElementById('companyList');
  const designationsInput = document.getElementById('designations');
  const btnResetTitles = document.getElementById('btnResetTitles');
  const maxPerCompInput = document.getElementById('maxPerComp');
  const btnAutoEnrich = document.getElementById('btnAutoEnrich');
  const btnPreview = document.getElementById('btnPreview');
  const btnDownloadCsv = document.getElementById('btnDownloadCsv');
  const btnCopyTsv = document.getElementById('btnCopyTsv');
  const btnClearAll = document.getElementById('btnClearAll');
  const tableBody = document.getElementById('tableBody');
  const resultsCount = document.getElementById('resultsCount');
  const consoleLog = document.getElementById('consoleLog');

  const previewSection = document.getElementById('previewSection');
  const previewTableBody = document.getElementById('previewTableBody');
  const previewCount = document.getElementById('previewCount');
  const btnUnlockAllPreview = document.getElementById('btnUnlockAllPreview');
  const patternAlertBanner = document.getElementById('patternAlertBanner');
  const btnAddAllExpected = document.getElementById('btnAddAllExpected');

  let enrichedLeads = [];
  let candidateList = [];

  // Init titles with default intelligent list
  designationsInput.value = DEFAULT_DESIGNATIONS.join(',\n');

  btnResetTitles.addEventListener('click', () => {
    designationsInput.value = DEFAULT_DESIGNATIONS.join(',\n');
    log('✓ Reset target designations to universal defaults (Store Directors, Category Managers, Buyers, VP & C-Level).');
  });

  // Load API Key
  const savedKey = localStorage.getItem('apollo_api_key');
  if (savedKey) apiKeyInput.value = savedKey;

  const linkWarningBanner = document.getElementById('linkWarningBanner');

  function checkInputLinks() {
    if (!linkWarningBanner) return;
    const text = companyListInput.value;
    if (/\/sales\/search\/|\/search\/results\//i.test(text)) {
      linkWarningBanner.innerHTML = `
        <strong>⚠️ Sales Navigator Search URL detected!</strong><br>
        Search results pages require your private logged-in LinkedIn session and cannot be scraped from outside.<br>
        👉 <strong>How to get leads from this search:</strong><br>
        1. Open that Sales Navigator search tab in Google Chrome.<br>
        2. Click the floating <strong>"⚡ LeadPulse Scraper"</strong> pill in the bottom-right corner.<br>
        3. Click <strong>"Scan Page"</strong> to read the decision makers directly off your screen!<br>
        <em>Or, paste the company name (e.g. "Trader Joe's", "Whole Foods Market") or website domain here.</em>
      `;
      linkWarningBanner.style.display = 'block';
    } else if (/\/sales\/company\/\d+|\/company\/\d+/i.test(text)) {
      linkWarningBanner.innerHTML = `
        <strong>⚠️ Numeric LinkedIn ID detected!</strong><br>
        Apollo searches by company name or domain, not LinkedIn numeric IDs. Please enter the company name as shown on that LinkedIn page.
      `;
      linkWarningBanner.style.display = 'block';
    } else {
      linkWarningBanner.style.display = 'none';
      linkWarningBanner.innerHTML = '';
    }
  }

  companyListInput.addEventListener('input', checkInputLinks);
  companyListInput.addEventListener('change', checkInputLinks);

  btnSaveKey.addEventListener('click', () => {
    const val = apiKeyInput.value.trim();
    if (!val) return alert('Please enter your Apollo API key.');
    localStorage.setItem('apollo_api_key', val);
    log('✓ Apollo API Key saved locally.');
    alert('API Key saved!');
  });

  function log(msg) {
    consoleLog.textContent += '\n' + msg;
    const box = document.getElementById('consoleBox');
    box.scrollTop = box.scrollHeight;
  }

  function clearConsole() {
    consoleLog.textContent = '';
  }

  function parseTitles() {
    const raw = designationsInput.value.trim();
    if (!raw) return DEFAULT_DESIGNATIONS;
    return raw.split(/[\n,]+/).map(s => s.trim()).filter(Boolean);
  }

  async function safeFetchJson(url, options) {
    const resp = await fetch(url, options);
    const text = await resp.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      if (resp.status === 404) {
        throw new Error('Endpoint not found (404). Please ensure the local server is running by running start-app.bat.');
      }
      throw new Error(`Server returned HTTP ${resp.status}: ${text.slice(0, 150)}`);
    }
    return { ok: resp.ok, status: resp.status, data };
  }

  // 1. AUTOMATED PIPELINE: Paste Sales Nav Links -> Auto Enrich Leads
  btnAutoEnrich.addEventListener('click', async () => {
    const apiKey = apiKeyInput.value.trim();
    if (!apiKey) {
      alert('Please enter your Apollo API Key first.');
      apiKeyInput.focus();
      return;
    }

    const raw = companyListInput.value.trim();
    if (!raw) {
      alert('Please enter at least one company name, domain, or company profile link.');
      companyListInput.focus();
      return;
    }

    const companies = raw.split('\n').map(s => s.trim()).filter(Boolean);
    const designations = parseTitles();
    const maxPerCompany = Math.min(500, Math.max(1, parseInt(maxPerCompInput.value, 10) || 5));

    clearConsole();
    log(`🚀 Starting automated lead extraction for ${companies.length} company/link(s)... (Target limit: ${maxPerCompany}/co)`);
    btnAutoEnrich.disabled = true;
    btnAutoEnrich.textContent = 'Extracting Leads...';

    try {
      const { ok, data } = await safeFetchJson('/api/auto-enrich-buyers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiKey,
          companies,
          designations,
          maxPerCompany
        })
      });

      if (!ok || data.success === false) {
        if (data && data.logs) data.logs.forEach(l => log(l));
        log(`❌ Error: ${data.error || 'Request failed'}`);
        alert(data.error || 'Extraction failed');
      } else {
        if (data.logs) data.logs.forEach(l => log(l));
        if (data.results && data.results.length > 0) {
          data.results.forEach(r => addLead(r));
          log(`\n🎉 Completed! Added ${data.results.length} verified leads with emails.`);
        } else {
          log(`\nFinished. No verified emails were extracted. Check the log details above, or click "👀 Preview Candidates First (0 Credits)" to see all available employees at these companies.`);
        }
      }
    } catch (err) {
      log(`⚠️ ${err.message}`);
    } finally {
      btnAutoEnrich.disabled = false;
      btnAutoEnrich.textContent = '🚀 Auto-Enrich Leads';
    }
  });

  // 2. FREE PREVIEW (0 CREDITS)
  btnPreview.addEventListener('click', async () => {
    const apiKey = apiKeyInput.value.trim();
    if (!apiKey) {
      alert('Please enter your Apollo API Key first.');
      apiKeyInput.focus();
      return;
    }

    const raw = companyListInput.value.trim();
    if (!raw) {
      alert('Please enter at least one company name or profile link.');
      companyListInput.focus();
      return;
    }

    const companies = raw.split('\n').map(s => s.trim()).filter(Boolean);
    const designations = parseTitles();

    clearConsole();
    log(`Searching Apollo database (Free search, 0 credits consumed)...`);
    btnPreview.disabled = true;
    btnPreview.textContent = 'Searching...';

    try {
      const { ok, data } = await safeFetchJson('/api/preview-candidates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey, companies, designations })
      });

      if (!ok || data.success === false) {
        if (data && data.logs) data.logs.forEach(l => log(l));
        log(`❌ Error: ${data.error || 'Request failed'}`);
        alert(data.error || 'Request failed');
      } else {
        if (data.logs) data.logs.forEach(l => log(l));
        candidateList = data.candidates || [];
        renderCandidatesPreview();
        log(`\nFound ${candidateList.length} candidate(s). Review below before unlocking.`);
      }
    } catch (err) {
      log(`⚠️ ${err.message}`);
    } finally {
      btnPreview.disabled = false;
      btnPreview.textContent = '👀 Preview Candidates First (0 Credits)';
    }
  });

  function renderCandidatesPreview() {
    previewCount.textContent = candidateList.length;
    if (candidateList.length === 0) {
      previewSection.style.display = 'none';
      if (patternAlertBanner) patternAlertBanner.style.display = 'none';
      if (btnAddAllExpected) btnAddAllExpected.style.display = 'none';
      return;
    }

    previewSection.style.display = 'block';

    // First: Sync any already-unlocked leads from candidateList or enrichedLeads into the pattern engine
    if (window.EmailPatternIntelligence) {
      candidateList.forEach(c => {
        if (c.isUnlocked && c.unlockedEmail) {
          window.EmailPatternIntelligence.learnPattern(
            c.unlockedEmail,
            c.firstName,
            c.lastName,
            c.companyName,
            c.websiteLink,
            c.fullName
          );
        }
      });
      if (Array.isArray(enrichedLeads)) {
        enrichedLeads.forEach(l => {
          if (l.email && l.emailSource !== 'pattern_deduced') {
            window.EmailPatternIntelligence.learnPattern(
              l.email,
              l.firstName,
              l.lastName,
              l.companyName,
              l.websiteLink,
              `${l.firstName || ''} ${l.lastName || ''}`.trim()
            );
          }
        });
      }
    }

    // Check if any company has a learned pattern
    const companyPatterns = {};
    let totalExpectedReady = 0;

    candidateList.forEach((c) => {
      if (window.EmailPatternIntelligence) {
        const pred = window.EmailPatternIntelligence.predictEmail(
          c.firstName,
          c.lastName,
          c.companyName,
          c.websiteLink,
          c.fullName
        );
        c.predictedEmailData = pred || null;
        if (pred) {
          const key = window.EmailPatternIntelligence.getCompanyKey(c.companyName, c.websiteLink);
          if (!companyPatterns[key]) {
            companyPatterns[key] = {
              companyName: c.companyName,
              pattern: pred,
              count: 0
            };
          }
          companyPatterns[key].count++;
          if (!c.isUnlocked && !c.isAddedExpected) {
            totalExpectedReady++;
          }
        }
      }
    });

    const activePatternKeys = Object.keys(companyPatterns);
    if (activePatternKeys.length > 0 && patternAlertBanner) {
      const summaryList = activePatternKeys.map(k => {
        const item = companyPatterns[k];
        return `<strong>${escapeHtml(item.companyName)}</strong>: <code class="pattern-formula-tag">${escapeHtml(item.pattern.formula)}</code> (e.g. <em>${escapeHtml(item.pattern.sampleEmail)}</em>) • <span class="badge-confidence ${item.pattern.confidence === 100 ? 'high' : ''}">${item.pattern.confidence}% confidence</span> (${item.pattern.verifiedCount} verified data point${item.pattern.verifiedCount > 1 ? 's' : ''})`;
      }).join('<br>');

      patternAlertBanner.innerHTML = `
        <div class="pattern-alert-content">
          <span class="pattern-alert-icon">🧠</span>
          <div>
            <strong>Super Intelligence Active:</strong> Company naming convention deduced!<br>
            ${summaryList}
          </div>
        </div>
        <div style="display: flex; gap: 8px; align-items: center;">
          ${totalExpectedReady > 0 ? `
            <button class="btn btn-expected" onclick="addAllExpectedCandidates()">
              <span>✨</span> Add All Expected (${totalExpectedReady} Leads - 0 Credits)
            </button>
          ` : ''}
          <button class="btn btn-sm btn-secondary" onclick="resetEmailPatterns()" title="Reset all learned email patterns" style="font-size: 11px; padding: 4px 8px;">
            ↺ Reset Pattern
          </button>
        </div>
      `;
      patternAlertBanner.style.display = 'flex';

      if (btnAddAllExpected) {
        if (totalExpectedReady > 0) {
          btnAddAllExpected.style.display = 'inline-flex';
          btnAddAllExpected.innerHTML = `<span>✨</span> Add All Expected (${totalExpectedReady} - 0 Credits)`;
        } else {
          btnAddAllExpected.style.display = 'none';
        }
      }
    } else {
      if (patternAlertBanner) patternAlertBanner.style.display = 'none';
      if (btnAddAllExpected) btnAddAllExpected.style.display = 'none';
    }

    previewTableBody.innerHTML = candidateList.map((c, i) => {
      let badgeClass = 'relevance-badge';
      const cat = c.relevanceCategory || 'Decision Maker';
      if (/store|grocery|perishable/i.test(cat)) badgeClass += ' store';
      else if (/executive|c-suite/i.test(cat)) badgeClass += ' executive';
      else if (/pharmacy|wellness/i.test(cat)) badgeClass += ' pharmacy';

      if (c.hasEmail === false) {
        c.noEmail = true;
      }

      const pred = c.predictedEmailData;

      // Expected Email column content
      let expectedColHtml = '';
      if (c.isUnlocked) {
        expectedColHtml = `<span class="email-badge verified-badge" title="Apollo Verified Direct Email">⚡ ${escapeHtml(c.unlockedEmail)}</span>`;
      } else if (c.isAddedExpected) {
        expectedColHtml = `
          <div class="expected-email-pill" style="border-style: solid; background: #ede9fe;" title="Formula: ${escapeHtml(pred?.formula || '')}">
            <span>✨ ${escapeHtml(c.expectedEmail || pred?.expectedEmail || '')}</span>
            <span class="badge-confidence high">Added (0 cr)</span>
          </div>
        `;
      } else if (pred && pred.expectedEmail) {
        expectedColHtml = `
          <div class="expected-email-pill" title="Formula: ${escapeHtml(pred.formula)}">
            <span>✨ ${escapeHtml(pred.expectedEmail)}</span>
            <span class="badge-confidence ${pred.confidence === 100 ? 'high' : ''}">${pred.confidence}%</span>
          </div>
        `;
      } else if (pred && pred.needsLastName) {
        expectedColHtml = `
          <div class="expected-email-pill" style="border-style: dashed; background: #fffbeb; border-color: #fcd34d;" title="Company naming convention: ${escapeHtml(pred.formula)}. Type last name to calculate for 0 credits.">
            <span style="color: #92400e;">✨ ${escapeHtml(pred.placeholderEmail)}</span>
            <span class="badge-confidence" style="background: #fef3c7; color: #b45309;">Needs Last Name</span>
          </div>
        `;
      } else if (c.noEmail) {
        expectedColHtml = `<span style="color: #64748b; font-size: 11px; font-style: italic;">✕ No email on file in Apollo</span>`;
      } else {
        expectedColHtml = `<span style="color: #94a3b8; font-size: 11px; font-style: italic;">Unlock 1 lead to deduce</span>`;
      }

      // Candidate Name Column Content (Supports 0-Credit Inline Input & Google/LinkedIn search!)
      let nameColHtml = '';
      if (!c.lastName && !c.isUnlocked) {
        const queryTerm = `site:linkedin.com/in "${c.firstName || c.fullName}" "${c.title || ''}" "${c.companyName || ''}"`;
        const googleUrl = `https://www.google.com/search?q=${encodeURIComponent(queryTerm)}`;
        nameColHtml = `
          <div class="cand-name-cell">
            <div style="margin-bottom: 3px;"><strong class="cand-first-name">${escapeHtml(c.firstName || c.fullName)}</strong></div>
            <div style="display: flex; align-items: center; gap: 5px; flex-wrap: wrap;">
              <input type="text" class="input-last-name" id="inputLast_${i}" placeholder="Enter last name..." value="${escapeHtml(c.tempLastName || '')}" oninput="updateCandidateLastName(${i}, this.value)" title="Type last name to calculate expected email for 0 credits">
              <a href="${googleUrl}" target="_blank" rel="noopener noreferrer" class="btn-find-linkedin" title="Search LinkedIn/Google for this person's last name (0 credits)">
                🔍 LinkedIn (0 cr)
              </a>
            </div>
          </div>
        `;
      } else {
        nameColHtml = `
          <div class="cand-name-cell">
            <strong>${escapeHtml(c.fullName)}</strong>
            ${c.linkedinLink ? ` <a href="${escapeHtml(c.linkedinLink)}" target="_blank" rel="noopener noreferrer" class="cand-linkedin-icon" title="LinkedIn Profile" style="text-decoration:none; margin-left: 4px;">🔗</a>` : ''}
          </div>
        `;
      }

      // Actions column content
      let actionHtml = '';
      if (c.isUnlocking) {
        actionHtml = `<button class="btn btn-sm btn-primary" disabled style="opacity: 0.75; cursor: wait;">⏳ Unlocking...</button>`;
      } else if (c.isUnlocked) {
        actionHtml = `<span class="btn btn-sm btn-success" style="cursor: default;">✓ Unlocked</span>`;
      } else if (c.isAddedExpected) {
        actionHtml = `<span class="btn btn-sm btn-expected" style="cursor: default; opacity: 0.85;">✓ Added (0 cr)</span>`;
      } else if (c.noEmail) {
        if (pred && pred.expectedEmail && !c.isAddedExpected) {
          actionHtml = `
            <div class="btn-preview-actions">
              <button class="btn btn-sm btn-expected" onclick="addExpectedCandidate(${i})" title="Add expected email with zero Apollo credits">
                ✨ Add (0 cr)
              </button>
              <span class="badge-no-email" title="No verified email in Apollo (0 credits consumed)">✕ No Email (0 cr)</span>
            </div>
          `;
        } else {
          actionHtml = `
            <div style="display: inline-flex; align-items: center; gap: 5px;">
              <span class="badge-no-email" title="No email on file in Apollo database (0 credits consumed)">✕ No Email in Apollo</span>
            </div>
          `;
        }
      } else if (c.unlockError) {
        actionHtml = `
          <div style="display: inline-flex; align-items: center; gap: 5px;">
            <span class="badge-no-email" style="background:#fee2e2; color:#b91c1c; border-color:#fca5a5;" title="${escapeHtml(c.unlockError)}">⚠️ Failed</span>
            <button class="btn btn-sm btn-primary" onclick="unlockCandidate(${i})" title="Retry unlock" style="padding: 2px 7px; font-size: 11px; line-height: 1.4;">↻ Retry</button>
          </div>
        `;
      } else if (pred && pred.expectedEmail) {
        actionHtml = `
          <div class="btn-preview-actions">
            <button class="btn btn-sm btn-expected" onclick="addExpectedCandidate(${i})" title="Add expected email with zero Apollo credits">
              ✨ Add (0 cr)
            </button>
            ${c.hasEmail !== false ? `
              <button class="btn btn-sm btn-primary" onclick="unlockCandidate(${i})" title="Verify and unlock directly with Apollo (1 credit)">
                ⚡ Unlock (1 cr)
              </button>
            ` : ''}
          </div>
        `;
      } else if (pred && pred.needsLastName) {
        actionHtml = `
          <div class="btn-preview-actions">
            ${c.hasEmail !== false ? `
              <button class="btn btn-sm btn-primary" onclick="unlockCandidate(${i})" title="Unlock to reveal full name & verified email (1 credit)">
                ⚡ Unlock (1 credit)
              </button>
            ` : `
              <span class="badge-no-email" style="font-size: 10px;" title="Type last name to calculate email for 0 credits">Type Last Name</span>
            `}
          </div>
        `;
      } else {
        actionHtml = `
          <button class="btn btn-sm btn-primary" onclick="unlockCandidate(${i})">
            ⚡ Unlock (1 credit)
          </button>
        `;
      }

      return `
        <tr id="candRow_${i}">
          <td>${actionHtml}</td>
          <td>${nameColHtml}</td>
          <td>${escapeHtml(c.title)}</td>
          <td><span class="${badgeClass}">${escapeHtml(cat)}</span></td>
          <td>${expectedColHtml}</td>
          <td>${escapeHtml(c.companyName)}</td>
        </tr>
      `;
    }).join('');
  }

  window.addExpectedCandidate = function(index) {
    const c = candidateList[index];
    if (!c) return;

    const pred = c.predictedEmailData || (window.EmailPatternIntelligence && window.EmailPatternIntelligence.predictEmail(c.firstName, c.lastName, c.companyName, c.websiteLink, c.fullName));
    if (!pred || !pred.expectedEmail) {
      alert('Unable to predict email. Please unlock with Apollo first to deduce the company pattern.');
      return;
    }

    c.isAddedExpected = true;
    c.expectedEmail = pred.expectedEmail;

    const p = window.EmailPatternIntelligence ? window.EmailPatternIntelligence.parseNameTokens(c.firstName, c.lastName, c.fullName) : { first: c.firstName, last: c.lastName };

    const lead = {
      companyName: c.companyName,
      firstName: c.firstName || p.first,
      lastName: c.lastName || p.last,
      designation: c.title,
      email: pred.expectedEmail,
      linkedinLink: c.linkedinLink || '',
      websiteLink: c.websiteLink || '',
      emailSource: 'pattern_deduced',
      confidence: pred.confidence,
      patternFormula: pred.formula
    };

    addLead(lead);
    log(`✨ [0 Credits] Added ${c.fullName} (${c.title}) with expected email: ${pred.expectedEmail} (${pred.confidence}% confidence)`);

    renderCandidatesPreview();
  };

  window.addAllExpectedCandidates = function() {
    let addedCount = 0;
    candidateList.forEach((c) => {
      if (!c.isUnlocked && !c.isAddedExpected) {
        const pred = c.predictedEmailData || (window.EmailPatternIntelligence && window.EmailPatternIntelligence.predictEmail(c.firstName, c.lastName, c.companyName, c.websiteLink, c.fullName));
        if (pred && pred.expectedEmail) {
          c.isAddedExpected = true;
          c.expectedEmail = pred.expectedEmail;
          const p = window.EmailPatternIntelligence ? window.EmailPatternIntelligence.parseNameTokens(c.firstName, c.lastName, c.fullName) : { first: c.firstName, last: c.lastName };
          addLead({
            companyName: c.companyName,
            firstName: c.firstName || p.first,
            lastName: c.lastName || p.last,
            designation: c.title,
            email: pred.expectedEmail,
            linkedinLink: c.linkedinLink || '',
            websiteLink: c.websiteLink || '',
            emailSource: 'pattern_deduced',
            confidence: pred.confidence,
            patternFormula: pred.formula
          });
          addedCount++;
        }
      }
    });

    if (addedCount > 0) {
      log(`✨ [0 Credits] Added ${addedCount} colleague(s) instantly using deduced company email pattern!`);
      renderCandidatesPreview();
    }
  };

  if (btnAddAllExpected) {
    btnAddAllExpected.addEventListener('click', window.addAllExpectedCandidates);
  }

  window.updateCandidateLastName = function(index, value) {
    const c = candidateList[index];
    if (!c) return;
    c.tempLastName = value;
    const trimmed = value.trim();
    if (trimmed) {
      c.lastName = trimmed;
      c.fullName = `${c.firstName || ''} ${c.lastName}`.trim();
    } else {
      c.lastName = '';
      c.fullName = c.firstName || 'Employee';
    }

    if (window.EmailPatternIntelligence) {
      c.predictedEmailData = window.EmailPatternIntelligence.predictEmail(
        c.firstName,
        c.lastName,
        c.companyName,
        c.websiteLink,
        c.fullName
      );
    }
    renderCandidatesPreview();
    const el = document.getElementById(`inputLast_${index}`);
    if (el) {
      el.focus();
      el.selectionStart = el.selectionEnd = el.value.length;
    }
  };

  window.resetEmailPatterns = function() {
    if (window.EmailPatternIntelligence) {
      window.EmailPatternIntelligence.clearPatterns();
      log('↺ Cleared all learned company email patterns.');
      candidateList.forEach(c => {
        c.predictedEmailData = null;
        c.isAddedExpected = false;
      });
      renderCandidatesPreview();
    }
  };

  window.unlockCandidate = async function(index) {
    const c = candidateList[index];
    if (!c) return;

    const apiKey = apiKeyInput ? apiKeyInput.value.trim() : '';
    if (!apiKey) {
      alert('Please enter your Apollo API Key in the field at the top before unlocking leads.');
      if (apiKeyInput) {
        apiKeyInput.focus();
        apiKeyInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }

    if (c.hasEmail === false) {
      alert('Apollo database has confirmed 0 emails on file for this candidate. Unlocking was blocked to save your credits.');
      return;
    }

    c.isUnlocking = true;
    c.unlockError = null;
    renderCandidatesPreview();

    log(`⚡ Unlocking email for ${c.fullName} (${c.companyName})...`);

    try {
      const { ok, data } = await safeFetchJson('/api/unlock-candidate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiKey,
          id: c.id,
          firstName: c.firstName,
          lastName: c.lastName,
          companyName: c.companyName,
          title: c.title,
          linkedinLink: c.linkedinLink || '',
          websiteLink: c.websiteLink || '',
          hasEmail: c.hasEmail
        })
      });

      c.isUnlocking = false;

      if (ok && data.success && data.lead) {
        c.isUnlocked = true;
        c.noEmail = false;
        c.unlockedEmail = data.lead.email;
        if (data.lead.firstName) c.firstName = data.lead.firstName;
        if (data.lead.lastName) c.lastName = data.lead.lastName;
        c.fullName = `${c.firstName || ''} ${c.lastName || ''}`.trim() || c.fullName;
        if (data.lead.companyName) c.companyName = data.lead.companyName;
        data.lead.emailSource = 'apollo_verified';
        addLead(data.lead);
        log(`✓ Found email: ${data.lead.email} for ${c.fullName} (1 credit used)`);

        // Super Intelligence: Learn and deduce corporate email naming convention
        if (window.EmailPatternIntelligence) {
          const learned = window.EmailPatternIntelligence.learnPattern(
            data.lead.email,
            c.firstName || data.lead.firstName,
            c.lastName || data.lead.lastName,
            c.companyName || data.lead.companyName,
            c.websiteLink || data.lead.websiteLink,
            c.fullName
          );
          if (learned) {
            log(`🧠 Super Intelligence: Pattern for "${c.companyName}" deduced as "${learned.formula}" (${learned.confidence}% confidence, based on ${learned.verifiedCount} verified data point${learned.verifiedCount > 1 ? 's' : ''})!`);
          }
        }
      } else {
        if (data && data.error) {
          c.unlockError = data.error;
          log(`⚠️ Unlock notice: ${data.error}`);
          alert(`Apollo Notice: ${data.error}`);
        } else {
          c.noEmail = true;
          const msg = data?.message || 'No verified email found in Apollo database (0 credits consumed).';
          log(`ℹ️ ${c.fullName}: ${msg}`);
        }
      }
    } catch (err) {
      c.isUnlocking = false;
      c.unlockError = err.message;
      log(`⚠️ Error unlocking ${c.fullName}: ${err.message}`);
    } finally {
      c.isUnlocking = false;
      renderCandidatesPreview();
    }
  };

  btnUnlockAllPreview.addEventListener('click', async () => {
    if (candidateList.length === 0) return;

    const apiKey = apiKeyInput ? apiKeyInput.value.trim() : '';
    if (!apiKey) {
      alert('Please enter your Apollo API Key in the field at the top before unlocking leads.');
      if (apiKeyInput) {
        apiKeyInput.focus();
        apiKeyInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }

    const unUnlocked = candidateList.filter(c => !c.isUnlocked && !c.noEmail);
    if (unUnlocked.length === 0) {
      alert('All candidates in preview are already unlocked or verified as having no email in Apollo.');
      return;
    }

    const proceed = confirm(`This will attempt to unlock emails for ${unUnlocked.length} candidate(s).\n\nOnly candidates with a verified email will consume 1 credit. Candidates with no email cost 0 credits.\n\nProceed?`);
    if (!proceed) return;

    btnUnlockAllPreview.disabled = true;
    btnUnlockAllPreview.textContent = 'Unlocking in progress...';

    for (let i = 0; i < candidateList.length; i++) {
      if (!candidateList[i].isUnlocked && !candidateList[i].noEmail) {
        await window.unlockCandidate(i);
        await new Promise(r => setTimeout(r, 350));
      }
    }

    btnUnlockAllPreview.disabled = false;
    btnUnlockAllPreview.textContent = '⚡ Unlock All Verified Emails';
  });

  function addLead(lead) {
    const exists = enrichedLeads.some(l => l.email && l.email.toLowerCase() === lead.email.toLowerCase());
    if (!exists) {
      enrichedLeads.push(lead);
      updateTable();
    }
  }

  function updateTable() {
    resultsCount.textContent = enrichedLeads.length;
    if (enrichedLeads.length === 0) {
      tableBody.innerHTML = `
        <tr class="empty-row">
          <td colspan="7">No leads extracted yet. Enter company names, website domains, or LinkedIn links and click "Auto-Enrich Leads".</td>
        </tr>
      `;
      btnDownloadCsv.disabled = true;
      btnCopyTsv.disabled = true;
      return;
    }

    btnDownloadCsv.disabled = false;
    btnCopyTsv.disabled = false;

    tableBody.innerHTML = enrichedLeads.map(l => {
      let emailBadgeHtml = '';
      if (l.emailSource === 'pattern_deduced') {
        emailBadgeHtml = `<span class="email-badge expected-badge" title="Expected email deduced from verified company pattern (${l.confidence || 85}% confidence) - 0 Credits Consumed">✨ ${escapeHtml(l.email)}</span> <span class="badge-zero-cost">0 cr</span>`;
      } else {
        emailBadgeHtml = `<span class="email-badge" title="Apollo Verified Direct Email">⚡ ${escapeHtml(l.email)}</span>`;
      }

      return `
        <tr>
          <td><strong>${escapeHtml(l.companyName)}</strong></td>
          <td>${escapeHtml(l.firstName)}</td>
          <td>${escapeHtml(l.lastName)}</td>
          <td>${escapeHtml(l.designation)}</td>
          <td>${emailBadgeHtml}</td>
          <td>
            ${l.linkedinLink ? `<a class="link-btn" href="${escapeHtml(l.linkedinLink)}" target="_blank">LinkedIn Profile ↗</a>` : '-'}
          </td>
          <td>
            ${l.websiteLink ? `<a class="link-btn" href="${escapeHtml(l.websiteLink)}" target="_blank">${escapeHtml(l.websiteLink.replace(/^https?:\/\//, ''))} ↗</a>` : '-'}
          </td>
        </tr>
      `;
    }).join('');
  }

  function escapeHtml(text) {
    if (!text) return '';
    return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // Download CSV
  btnDownloadCsv.addEventListener('click', () => {
    if (enrichedLeads.length === 0) return;
    const headers = ['Company Name', 'Frist Name', 'Last name', 'Designation', 'Email', 'linkedin link', 'Company Website link'];
    const escapeCsv = (val) => {
      const s = String(val || '').trim();
      if (s.includes(',') || s.includes('"') || s.includes('\n')) return `"${s.replace(/"/g, '""')}"`;
      return s;
    };

    const rows = enrichedLeads.map(l => [
      escapeCsv(l.companyName),
      escapeCsv(l.firstName),
      escapeCsv(l.lastName),
      escapeCsv(l.designation),
      escapeCsv(l.email),
      escapeCsv(l.linkedinLink),
      escapeCsv(l.websiteLink)
    ].join(','));

    const csvData = [headers.join(','), ...rows].join('\r\n');
    const blob = new Blob([csvData], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `linkedin_leads_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  });

  // Copy for Google Sheets (TSV)
  btnCopyTsv.addEventListener('click', () => {
    if (enrichedLeads.length === 0) return;
    const headers = ['Company Name', 'Frist Name', 'Last name', 'Designation', 'Email', 'linkedin link', 'Company Website link'];
    const rows = enrichedLeads.map(l => [
      l.companyName,
      l.firstName,
      l.lastName,
      l.designation,
      l.email,
      l.linkedinLink,
      l.websiteLink
    ].join('\t'));

    const tsvData = [headers.join('\t'), ...rows].join('\n');
    navigator.clipboard.writeText(tsvData).then(() => {
      alert(`Copied ${enrichedLeads.length} rows! Open Google Sheets and press Ctrl+V.`);
    });
  });

  btnClearAll.addEventListener('click', () => {
    enrichedLeads = [];
    updateTable();
    log('Cleared all results.');
  });
});
