// LeadPulse: Intelligent LinkedIn Data Scraper & Lead Enricher

(function () {
  if (window.__apolloEnricherLoaded) return;
  window.__apolloEnricherLoaded = true;

  const DEFAULT_DESIGNATIONS = (window.TitleIntelligence && window.TitleIntelligence.DEFAULT_DESIGNATIONS)
    ? window.TitleIntelligence.DEFAULT_DESIGNATIONS
    : [
      "Buyer",
      "Senior Buyer",
      "Grocery Buyer",
      "Center Store Buyer",
      "Supplements Buyer",
      "Wellness Buyer",
      "Health & Beauty Buyer",
      "Pharmacy Buyer",
      "Category Manager",
      "Purchasing Manager",
      "Director of Purchasing",
      "Store Director",
      "Director of Center Store",
      "Head of Purchasing - Grocery",
      "Procurement Manager",
      "Director of Procurement",
      "Merchandising Manager",
      "Director of Merchandising",
      "Merchant",
      "General Merchandise Manager",
      "Pharmacy Director",
      "Founder",
      "Co-Founder",
      "Owner",
      "CEO",
      "President",
      "Vice President",
      "VP",
      "Managing Director",
      "Director of Business Development",
      "VP Sales"
    ];

  let scannedLeads = [];
  let enrichedRows = [];
  let detectedCompanyName = '';

  function init() {
    createEnricherWidget();
    detectPageCompany();
  }

  function detectPageCompany() {
    let name = '';
    // Check if on a company page (Sales Navigator or regular LinkedIn)
    if (window.location.pathname.includes('/company/') || window.location.pathname.includes('/sales/company/') || window.location.pathname.includes('/sales/accounts/')) {
      const h1 = document.querySelector('h1') || document.querySelector('.org-top-card-summary__title') || document.querySelector('.org-top-card__title');
      if (h1) {
        name = h1.textContent.trim();
      } else {
        // Fallback to URL slug
        const match = window.location.pathname.match(/\/(?:company|accounts)\/([^/?#]+)/i);
        if (match && match[1] && !/^\d+$/.test(match[1])) {
          name = decodeURIComponent(match[1]).replace(/[-_]+/g, ' ').replace(/\b(inc|llc|corp)\b/gi, '').trim();
        }
      }
    }

    if (!name && document.title.includes('|')) {
      const parts = document.title.split('|');
      if (parts[0] && !parts[0].toLowerCase().includes('search') && !parts[0].toLowerCase().includes('lead')) {
        name = parts[0].trim();
      }
    }

    detectedCompanyName = name;
    updateCompanyBadge();
  }

  function updateCompanyBadge() {
    const el = document.getElementById('apolloDetectedCompany');
    if (el) {
      if (detectedCompanyName) {
        let patternInfo = '';
        if (window.EmailPatternIntelligence) {
          const pat = window.EmailPatternIntelligence.getPatternForCompany(detectedCompanyName);
          if (pat) {
            patternInfo = `<div style="margin-top: 3px; font-weight: normal; color: #6d28d9; font-size: 11px;">🧠 Deduced Pattern: <code style="background: #fff; padding: 1px 4px; border-radius: 3px; font-weight: 700;">${escapeHtml(pat.formula)}</code> (${pat.confidence}% match)</div>`;
          }
        }
        el.innerHTML = `🏢 Detected Company: <strong>${escapeHtml(detectedCompanyName)}</strong>${patternInfo}`;
        el.style.display = 'block';
        const btnComp = document.getElementById('apolloBtnEnrichCompany');
        if (btnComp) btnComp.style.display = 'block';
      } else {
        el.style.display = 'none';
        const btnComp = document.getElementById('apolloBtnEnrichCompany');
        if (btnComp) btnComp.style.display = 'none';
      }
    }
  }

  function createEnricherWidget() {
    const existing = document.getElementById('apollo-enricher-root');
    if (existing) existing.remove();

    const root = document.createElement('div');
    root.id = 'apollo-enricher-root';
    root.innerHTML = `
      <!-- Launcher Pill Button -->
      <div class="apollo-launcher-pill" id="apolloLauncherPill">
        <span>⚡ LeadPulse Scraper</span>
        <span class="pill-badge" id="apolloPillCount">0</span>
      </div>

      <!-- Main Panel -->
      <div class="apollo-main-panel" id="apolloMainPanel" style="display: none;">
        <div class="apollo-panel-header">
          <div class="apollo-panel-title">
            <span>⚡</span>
            <span>LeadPulse | LinkedIn Data Scraper</span>
          </div>
          <button class="apollo-header-btn" id="apolloClosePanel" title="Close Panel">✕</button>
        </div>

        <div class="apollo-credit-banner">
          <span>🎯</span>
          <span>Smart Matching: <strong>Buyers, Category Mgrs, Store Directors, VP & C-Level</strong></span>
        </div>

        <div class="apollo-panel-controls">
          <div id="apolloDetectedCompany" style="display: none; font-size: 11.5px; color: #1e40af; background: #eff6ff; padding: 6px 8px; border-radius: 6px; margin-bottom: 6px;"></div>

          <div class="apollo-action-row" style="flex-direction: column; gap: 6px;">
            <button class="apollo-btn btn-primary-blue" id="apolloBtnEnrichCompany" style="display: none; background: #059669;">
              <span>⚡</span> Auto-Extract Decision Makers for this Company
            </button>
            <div style="display: flex; gap: 6px;">
              <button class="apollo-btn btn-primary-blue" id="apolloBtnScan" style="flex: 1;">
                <span>🔍</span> Scan Page
              </button>
              <button class="apollo-btn btn-secondary-gray" id="apolloBtnBatchUnlock" style="flex: 1;">
                <span>⚡</span> Unlock Page
              </button>
            </div>
          </div>
        </div>

        <div class="apollo-leads-list" id="apolloLeadsList">
          <div class="apollo-empty-state">
            Navigate to any company or search page on Sales Navigator and click <strong>"Auto-Extract Decision Makers"</strong> or <strong>"Scan Page"</strong>.
          </div>
        </div>

        <div class="apollo-panel-footer">
          <div class="footer-btn-row">
            <button class="apollo-btn btn-green-export" id="apolloBtnExportCsv" disabled>
              <span>📥</span> Download CSV
            </button>
            <button class="apollo-btn btn-teal-copy" id="apolloBtnCopySheets" disabled>
              <span>📋</span> Copy (Google Sheets)
            </button>
          </div>
          <div class="apollo-footer-status" id="apolloFooterStatus">
            0 verified leads ready
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(root);

    const pill = root.querySelector('#apolloLauncherPill');
    const panel = root.querySelector('#apolloMainPanel');
    const closeBtn = root.querySelector('#apolloClosePanel');

    pill.addEventListener('click', () => {
      pill.style.display = 'none';
      panel.style.display = 'flex';
      detectPageCompany();
      if (scannedLeads.length === 0 && !detectedCompanyName) {
        scanPageLeads();
      }
    });

    closeBtn.addEventListener('click', () => {
      panel.style.display = 'none';
      pill.style.display = 'flex';
    });

    root.querySelector('#apolloBtnScan').addEventListener('click', scanPageLeads);
    root.querySelector('#apolloBtnBatchUnlock').addEventListener('click', batchUnlockLeads);
    root.querySelector('#apolloBtnEnrichCompany').addEventListener('click', enrichDetectedCompany);
    root.querySelector('#apolloBtnExportCsv').addEventListener('click', downloadCsv);
    root.querySelector('#apolloBtnCopySheets').addEventListener('click', copyForGoogleSheets);
  }

  // 1-Click Company Enrichment: Runs Apollo directly for the detected company using expanded titles
  async function enrichDetectedCompany() {
    if (!detectedCompanyName) return;

    const btn = document.getElementById('apolloBtnEnrichCompany');
    btn.disabled = true;
    btn.textContent = 'Searching Decision Makers...';

    const listContainer = document.getElementById('apolloLeadsList');
    listContainer.innerHTML = `<div class="apollo-empty-state">Searching verified decision makers for <strong>${escapeHtml(detectedCompanyName)}</strong>...</div>`;

    const stored = await chrome.storage.local.get('filterTitles');
    const customList = stored.filterTitles ? stored.filterTitles.split(/[\n,]+/).map(s => s.trim()).filter(Boolean) : null;
    const expandedTitles = window.TitleIntelligence
      ? window.TitleIntelligence.expandDesignations(customList || DEFAULT_DESIGNATIONS)
      : DEFAULT_DESIGNATIONS;

    chrome.runtime.sendMessage({
      action: 'search_people_by_company',
      company: detectedCompanyName,
      titles: expandedTitles
    }, async (res) => {
      if (res && res.success && res.data && res.data.people && res.data.people.length > 0) {
        const people = res.data.people;
        const qualifiedPeople = people.filter(p => {
          const evalRes = window.TitleIntelligence
            ? window.TitleIntelligence.evaluateTitle(p.title, customList)
            : { isMatch: true };
          return evalRes.isMatch && !evalRes.isIncompatibleDepartment && !evalRes.isNegative;
        });

        if (qualifiedPeople.length === 0) {
          listContainer.innerHTML = `<div class="apollo-empty-state">No matching supplement/grocery buyers found for <strong>${escapeHtml(detectedCompanyName)}</strong>. (Skipped incompatible liquor, meat & dairy buyers to save credits).</div>`;
          btn.disabled = false;
          btn.textContent = '⚡ Auto-Extract Decision Makers for this Company';
          return;
        }

        listContainer.innerHTML = `<div class="apollo-empty-state">Found ${qualifiedPeople.length} qualified buyer candidate(s). Unlocking verified emails...</div>`;

        let count = 0;
        for (const p of qualifiedPeople) {
          if (count >= 5) break; // Get top 5 decision makers per 1-click scan

          await new Promise(resolve => {
            chrome.runtime.sendMessage({
              action: 'match_person',
              data: {
                first_name: p.first_name,
                last_name: p.last_name,
                organization_name: detectedCompanyName,
                title: p.title
              }
            }, (matchRes) => {
              if (matchRes && matchRes.success && matchRes.person && matchRes.person.email) {
                const mp = matchRes.person;
                if (window.EmailPatternIntelligence) {
                  window.EmailPatternIntelligence.learnPattern(
                    mp.email,
                    mp.first_name || p.first_name,
                    mp.last_name || p.last_name,
                    mp.organization?.name || detectedCompanyName,
                    mp.organization?.website_url
                  );
                }
                const row = {
                  companyName: mp.organization?.name || detectedCompanyName,
                  firstName: mp.first_name || p.first_name,
                  lastName: mp.last_name || p.last_name,
                  designation: mp.title || p.title,
                  email: mp.email,
                  linkedinLink: mp.linkedin_url || p.linkedin_url || window.location.href,
                  websiteLink: mp.organization?.website_url || (mp.organization?.primary_domain ? 'https://' + mp.organization.primary_domain : ''),
                  emailSource: 'apollo_verified'
                };
                addEnrichedRow(row);
                count++;
              }
              setTimeout(resolve, 350);
            });
          });
        }

        renderEnrichedList();
        updateFooterStatus();
      } else {
        listContainer.innerHTML = `<div class="apollo-empty-state">No matching decision maker candidates found in Apollo for <strong>${escapeHtml(detectedCompanyName)}</strong>.</div>`;
      }

      btn.disabled = false;
      btn.textContent = '⚡ Auto-Extract Decision Makers for this Company';
    });
  }

  function renderEnrichedList() {
    const listContainer = document.getElementById('apolloLeadsList');
    if (enrichedRows.length === 0) {
      listContainer.innerHTML = `<div class="apollo-empty-state">No leads unlocked yet.</div>`;
      return;
    }

    listContainer.innerHTML = enrichedRows.map(r => `
      <div class="apollo-lead-item">
        <div class="lead-item-top">
          <span class="lead-name">${escapeHtml(r.firstName)} ${escapeHtml(r.lastName)}</span>
        </div>
        <div class="lead-title">${escapeHtml(r.designation)}</div>
        <div class="lead-company">🏢 ${escapeHtml(r.companyName)}</div>
        <div class="lead-email-box success">✓ ${escapeHtml(r.email)}</div>
        <div class="lead-actions-row">
          ${r.linkedinLink ? `<a class="btn-lead-action" href="${escapeHtml(r.linkedinLink)}" target="_blank">🔗 LinkedIn</a>` : ''}
          ${r.websiteLink ? `<a class="btn-lead-action" href="${escapeHtml(r.websiteLink)}" target="_blank">🌐 Website</a>` : ''}
        </div>
      </div>
    `).join('');
  }

  async function scanPageLeads() {
    const listContainer = document.getElementById('apolloLeadsList');
    listContainer.innerHTML = '<div class="apollo-empty-state">Scanning page...</div>';

    const stored = await chrome.storage.local.get('filterTitles');
    const customTitles = stored.filterTitles ? stored.filterTitles.split(/[\n,]+/).map(s => s.trim()).filter(Boolean) : null;

    const leadSelectors = [
      'li.artdeco-list__item',
      'div[data-x-search-result]',
      'div.artdeco-entity-lockup',
      'div.search-results__result-item',
      'li[data-scroll-into-view]',
      '[data-view-name="search-entity-result"]',
      '.search-results-container li'
    ];

    let items = [];
    for (const sel of leadSelectors) {
      const found = document.querySelectorAll(sel);
      if (found.length > 0) {
        items = Array.from(found).filter(item => {
          return !!item.querySelector('a[href*="/sales/lead/"]') ||
                 !!item.querySelector('span[data-anonymize="person-name"]') ||
                 !!item.querySelector('[data-field="lead_card_lead_name"]') ||
                 !!item.querySelector('.artdeco-entity-lockup__title');
        });
        if (items.length > 0) break;
      }
    }

    // Fallback: If no structured list containers found, find lead names directly and take their closest card
    if (items.length === 0) {
      const personElements = document.querySelectorAll('span[data-anonymize="person-name"], a[href*="/sales/lead/"], [data-field="lead_card_lead_name"]');
      const seenCards = new Set();
      personElements.forEach(el => {
        const card = el.closest('li, [data-view-name="search-entity-result"], .artdeco-entity-lockup, div[data-x-search-result]');
        if (card && !seenCards.has(card)) {
          seenCards.add(card);
          items.push(card);
        }
      });
    }

    if (items.length === 0) {
      listContainer.innerHTML = `
        <div class="apollo-empty-state">
          No leads detected on this page.<br>
          If on a company page, use <strong>"Auto-Extract Decision Makers"</strong> above!
        </div>
      `;
      return;
    }

    const newLeads = [];
    items.forEach((item, idx) => {
      const nameEl = item.querySelector('span[data-anonymize="person-name"]') ||
                     item.querySelector('[data-field="lead_card_lead_name"]') ||
                     item.querySelector('[data-control-name="view_lead_panel_via_lead_name"]') ||
                     item.querySelector('.artdeco-entity-lockup__title a') ||
                     item.querySelector('.artdeco-entity-lockup__title') ||
                     item.querySelector('a[href*="/sales/lead/"]');
      const fullName = nameEl ? nameEl.textContent.trim().replace(/\s+/g, ' ') : '';
      if (!fullName) return;

      const linkEl = item.querySelector('a[href*="/sales/lead/"]') ||
                     item.querySelector('[data-field="lead_card_lead_name"]') ||
                     item.querySelector('.artdeco-entity-lockup__title a');
      const salesNavLink = linkEl ? linkEl.href : window.location.href;

      const titleEl = item.querySelector('span[data-anonymize="job-title"]') ||
                      item.querySelector('[data-anonymize="job-title"]') ||
                      item.querySelector('.artdeco-entity-lockup__subtitle') ||
                      item.querySelector('.result-lockup__highlight');
      const title = titleEl ? titleEl.textContent.trim().replace(/\s+/g, ' ') : '';

      const compEl = item.querySelector('span[data-anonymize="company-name"]') ||
                     item.querySelector('a[data-anonymize="company-name"]') ||
                     item.querySelector('[data-anonymize="company-name"]') ||
                     item.querySelector('a[href*="/sales/company/"]') ||
                     item.querySelector('a[href*="/sales/account/"]') ||
                     item.querySelector('a[href*="/sales/accounts/"]') ||
                     item.querySelector('.artdeco-entity-lockup__caption a') ||
                     item.querySelector('.artdeco-entity-lockup__caption');
      const companyName = compEl ? compEl.textContent.trim().replace(/\s+/g, ' ') : (detectedCompanyName || '');

      // Intelligent title evaluation
      const evalRes = window.TitleIntelligence
        ? window.TitleIntelligence.evaluateTitle(title, customTitles)
        : { isMatch: true, score: 50, category: 'Decision Maker' };

      const parts = fullName.split(' ');
      newLeads.push({
        id: 'lead_' + idx,
        fullName,
        firstName: parts[0] || '',
        lastName: parts.slice(1).join(' ') || '',
        title,
        relevanceCategory: evalRes.category,
        relevanceScore: evalRes.score,
        isSmartMatch: evalRes.isMatch,
        isIncompatibleDepartment: evalRes.isIncompatibleDepartment || false,
        isNegative: evalRes.isNegative || false,
        companyName,
        salesNavLink,
        email: null,
        linkedinUrl: null,
        websiteUrl: ''
      });
    });

    // Sort decision makers to the top (qualified leads first, excluded at the bottom)
    newLeads.sort((a, b) => b.relevanceScore - a.relevanceScore);

    scannedLeads = newLeads;
    renderScannedLeads();
    updatePillCount();
  }

  function renderScannedLeads() {
    const listContainer = document.getElementById('apolloLeadsList');
    if (scannedLeads.length === 0) {
      listContainer.innerHTML = '<div class="apollo-empty-state">No leads found.</div>';
      return;
    }

    listContainer.innerHTML = scannedLeads.map(lead => {
      const normalLinkedinSearchUrl = `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(lead.fullName + ' ' + (lead.companyName || ''))}`;

      // Check if email can be predicted from company pattern!
      const predicted = (window.EmailPatternIntelligence && !lead.email)
        ? window.EmailPatternIntelligence.predictEmail(lead.firstName, lead.lastName, lead.companyName, lead.websiteUrl)
        : null;

      let emailDisplayHtml = '';
      if (lead.email) {
        emailDisplayHtml = `<div class="lead-email-box success">✓ ${escapeHtml(lead.email)}</div>`;
      } else if (lead.isAddedExpected) {
        emailDisplayHtml = `
          <div class="lead-email-box expected" style="border-style: solid; background: #ede9fe;">
            <span>✨ Expected: <strong>${escapeHtml(lead.expectedEmail)}</strong></span>
            <span class="expected-conf-tag" style="background: #dcfce7; color: #15803d;">Added (0 cr)</span>
          </div>
        `;
      } else if (predicted) {
        emailDisplayHtml = `
          <div class="lead-email-box expected" title="Deduced corporate email pattern: ${escapeHtml(predicted.formula)}">
            <span>✨ Expected: <strong>${escapeHtml(predicted.expectedEmail)}</strong></span>
            <span class="expected-conf-tag">${predicted.confidence}% match</span>
          </div>
        `;
      } else if (lead.email === false) {
        emailDisplayHtml = `<div class="lead-email-box none">No email found</div>`;
      }

      let actionsHtml = '';
      if (!lead.email && !lead.isAddedExpected && !lead.isIncompatibleDepartment) {
        if (predicted) {
          // Both buttons available as requested!
          actionsHtml = `
            <button class="btn-lead-action btn-lead-expected" data-action="add-expected" data-id="${lead.id}" title="Add expected email with zero Apollo credits">
              ✨ Add (0 cr)
            </button>
            <button class="btn-lead-action btn-lead-unlock" data-action="unlock" data-id="${lead.id}" title="Unlock verified email via Apollo (1 credit)">
              ⚡ Unlock (1 cr)
            </button>
          `;
        } else {
          actionsHtml = `
            <button class="btn-lead-action btn-lead-unlock" data-action="unlock" data-id="${lead.id}">
              ⚡ Unlock Email (1 credit)
            </button>
          `;
        }
      } else if (lead.isAddedExpected) {
        actionsHtml = `
          <button class="btn-lead-action btn-lead-expected" disabled style="opacity: 0.85;">
            ✓ Added (0 cr)
          </button>
          <button class="btn-lead-action btn-lead-unlock" data-action="unlock" data-id="${lead.id}" title="Verify with Apollo anyway (1 credit)">
            ⚡ Verify (1 cr)
          </button>
        `;
      } else if (!lead.email && lead.isIncompatibleDepartment) {
        actionsHtml = `
          <button class="btn-lead-action btn-lead-incompatible" disabled title="Incompatible department (meat/dairy/liquor/etc.). Excluded to save your Apollo credits.">
            🚫 Excluded (0 credits)
          </button>
        `;
      }

      return `
        <div class="apollo-lead-item ${lead.isIncompatibleDepartment ? 'apollo-lead-item-excluded' : ''}" data-id="${lead.id}">
          <div class="lead-item-top">
            <span class="lead-name">${escapeHtml(lead.fullName)}</span>
            ${lead.isSmartMatch ? `<span class="apollo-lead-category-badge">${escapeHtml(lead.relevanceCategory)}</span>` : ''}
            ${lead.isIncompatibleDepartment ? `<span class="apollo-lead-incompatible-badge">${escapeHtml(lead.relevanceCategory)}</span>` : ''}
          </div>
          <div class="lead-title">${escapeHtml(lead.title || 'No Title')}</div>
          <div class="lead-company">🏢 ${escapeHtml(lead.companyName || 'Unknown')}</div>
          ${emailDisplayHtml}

          <div class="lead-actions-row">
            ${actionsHtml}
            <a class="btn-lead-action" href="${normalLinkedinSearchUrl}" target="_blank">
              🔗 Normal LinkedIn
            </a>
          </div>
        </div>
      `;
    }).join('');

    listContainer.querySelectorAll('button[data-action="unlock"]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        unlockSingleLead(id, btn);
      });
    });

    listContainer.querySelectorAll('button[data-action="add-expected"]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        addExpectedSingleLead(id);
      });
    });
  }

  function addExpectedSingleLead(id) {
    const lead = scannedLeads.find(l => l.id === id);
    if (!lead) return;

    const predicted = window.EmailPatternIntelligence
      ? window.EmailPatternIntelligence.predictEmail(lead.firstName, lead.lastName, lead.companyName, lead.websiteUrl)
      : null;

    if (!predicted || !predicted.expectedEmail) {
      alert('Unable to predict email. Unlock 1 email with credits first.');
      return;
    }

    lead.isAddedExpected = true;
    lead.expectedEmail = predicted.expectedEmail;

    addEnrichedRow({
      companyName: lead.companyName,
      firstName: lead.firstName,
      lastName: lead.lastName,
      designation: lead.title,
      email: predicted.expectedEmail,
      linkedinLink: lead.salesNavLink || window.location.href,
      websiteLink: lead.websiteUrl || '',
      emailSource: 'pattern_deduced'
    });

    renderScannedLeads();
    updateFooterStatus();
    updateCompanyBadge();
  }

  function unlockSingleLead(id, btn) {
    const lead = scannedLeads.find(l => l.id === id);
    if (!lead) return;

    if (btn) {
      btn.textContent = 'Searching...';
      btn.disabled = true;
    }

    chrome.runtime.sendMessage({
      action: 'match_person',
      data: {
        first_name: lead.firstName,
        last_name: lead.lastName,
        organization_name: lead.companyName,
        title: lead.title
      }
    }, (res) => {
      if (res && res.success && res.person && res.person.email) {
        const p = res.person;
        lead.email = p.email;
        lead.linkedinUrl = p.linkedin_url || lead.salesNavLink;
        lead.websiteUrl = p.organization?.website_url || (p.organization?.primary_domain ? 'https://' + p.organization.primary_domain : '');

        // Learn corporate email pattern from this verified data point
        if (window.EmailPatternIntelligence) {
          window.EmailPatternIntelligence.learnPattern(
            p.email,
            lead.firstName,
            lead.lastName,
            p.organization?.name || lead.companyName,
            lead.websiteUrl
          );
        }

        addEnrichedRow({
          companyName: p.organization?.name || lead.companyName,
          firstName: p.first_name || lead.firstName,
          lastName: p.last_name || lead.lastName,
          designation: p.title || lead.title,
          email: p.email,
          linkedinLink: lead.linkedinUrl,
          websiteLink: lead.websiteUrl,
          emailSource: 'apollo_verified'
        });
      } else {
        lead.email = false;
      }

      renderScannedLeads();
      updateFooterStatus();
      updateCompanyBadge();
    });
  }

  async function batchUnlockLeads() {
    const toUnlock = scannedLeads.filter(l => l.email === null && l.isSmartMatch && !l.isIncompatibleDepartment);
    if (toUnlock.length === 0) return alert('No qualified pending leads to unlock. Incompatible category buyers (meat/dairy/liquor/etc.) are automatically excluded to protect your Apollo credits.');

    if (!confirm(`Unlock verified emails for ${toUnlock.length} qualified buyer(s)?\n\n(1 credit only per found email. Incompatible department buyers are excluded to save credits)`)) return;

    for (const lead of toUnlock) {
      await new Promise(resolve => {
        chrome.runtime.sendMessage({
          action: 'match_person',
          data: {
            first_name: lead.firstName,
            last_name: lead.lastName,
            organization_name: lead.companyName,
            title: lead.title
          }
        }, (res) => {
          if (res && res.success && res.person && res.person.email) {
            const p = res.person;
            lead.email = p.email;
            lead.linkedinUrl = p.linkedin_url || lead.salesNavLink;
            lead.websiteUrl = p.organization?.website_url || (p.organization?.primary_domain ? 'https://' + p.organization.primary_domain : '');

            if (window.EmailPatternIntelligence) {
              window.EmailPatternIntelligence.learnPattern(
                p.email,
                lead.firstName,
                lead.lastName,
                p.organization?.name || lead.companyName,
                lead.websiteUrl
              );
            }

            addEnrichedRow({
              companyName: p.organization?.name || lead.companyName,
              firstName: p.first_name || lead.firstName,
              lastName: p.last_name || lead.lastName,
              designation: p.title || lead.title,
              email: p.email,
              linkedinLink: lead.linkedinUrl,
              websiteLink: lead.websiteUrl,
              emailSource: 'apollo_verified'
            });
          } else {
            lead.email = false;
          }
          renderScannedLeads();
          updateFooterStatus();
          setTimeout(resolve, 350);
        });
      });
    }
  }

  function addEnrichedRow(row) {
    const exists = enrichedRows.some(r => r.email === row.email);
    if (!exists) {
      enrichedRows.push(row);
    }
    document.getElementById('apolloBtnExportCsv').disabled = false;
    document.getElementById('apolloBtnCopySheets').disabled = false;
  }

  function updateFooterStatus() {
    const el = document.getElementById('apolloFooterStatus');
    if (el) el.textContent = `${enrichedRows.length} verified leads ready`;
  }

  function updatePillCount() {
    const el = document.getElementById('apolloPillCount');
    if (el) el.textContent = scannedLeads.length || enrichedRows.length;
  }

  function escapeCsv(val) {
    if (val === null || val === undefined) return '';
    const str = String(val).trim();
    if (str.includes(',') || str.includes('"') || str.includes('\n')) return `"${str.replace(/"/g, '""')}"`;
    return str;
  }

  function downloadCsv() {
    if (enrichedRows.length === 0) return;
    const headers = ['Company Name', 'Frist Name', 'Last name', 'Designation', 'Email', 'linkedin link', 'Company Website link'];
    const rows = enrichedRows.map(r => [
      escapeCsv(r.companyName),
      escapeCsv(r.firstName),
      escapeCsv(r.lastName),
      escapeCsv(r.designation),
      escapeCsv(r.email),
      escapeCsv(r.linkedinLink),
      escapeCsv(r.websiteLink)
    ].join(','));

    const csvContent = [headers.join(','), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `linkedin_leads_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  function copyForGoogleSheets() {
    if (enrichedRows.length === 0) return;
    const headers = ['Company Name', 'Frist Name', 'Last name', 'Designation', 'Email', 'linkedin link', 'Company Website link'];
    const rows = enrichedRows.map(r => [
      r.companyName,
      r.firstName,
      r.lastName,
      r.designation,
      r.email,
      r.linkedinLink,
      r.websiteLink
    ].join('\t'));

    const tsvContent = [headers.join('\t'), ...rows].join('\n');
    navigator.clipboard.writeText(tsvContent).then(() => {
      alert(`Copied ${enrichedRows.length} leads! Open Google Sheets and press Ctrl+V.`);
    });
  }

  function escapeHtml(text) {
    if (!text) return '';
    return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
