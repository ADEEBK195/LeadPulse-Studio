/**
 * EmailPatternIntelligence: Company Email Pattern Deduction Engine
 * 
 * Analyzes verified employee emails from a company to deduce the corporate
 * email naming formula (e.g. {f}{last}@domain, {first}.{last}@domain).
 * Automatically predicts expected emails for all other colleagues at 0 credits!
 */

(function(root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.EmailPatternIntelligence = factory();
  }
})(typeof self !== 'undefined' ? self : this, function() {

  const STORAGE_KEY = 'leadpulse_email_patterns';

  // Generic consumer email providers that should NOT be used as company domains
  const CONSUMER_DOMAINS = new Set([
    'gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'live.com', 'msn.com',
    'aol.com', 'icloud.com', 'comcast.net', 'sbcglobal.net', 'verizon.net',
    'proton.me', 'protonmail.com', 'mail.com', 'zoho.com', 'gmx.com', 'yandex.com'
  ]);

  const STOPWORDS = new Set([
    'inc', 'llc', 'corp', 'corporation', 'ltd', 'limited', 'co', 'company',
    'group', 'holdings', 'enterprises', 'the', 'and', '&', 'of'
  ]);

  // Standard corporate email pattern formulas
  const PATTERNS = [
    {
      id: 'f_last',
      formula: '{f}{last}',
      label: 'First Initial + Last Name (e.g. rcalton@domain.com)',
      test: (lp, p) => lp === (p.firstInitial + p.last) || lp === (p.firstInitial + p.fullLast),
      generate: (p) => p.firstInitial + p.last
    },
    {
      id: 'first_dot_last',
      formula: '{first}.{last}',
      label: 'First . Last Name (e.g. ron.calton@domain.com)',
      test: (lp, p) => lp === (p.first + '.' + p.last) || lp === (p.first + '.' + p.fullLast),
      generate: (p) => p.first + '.' + p.last
    },
    {
      id: 'first_last',
      formula: '{first}{last}',
      label: 'First + Last Name (e.g. roncalton@domain.com)',
      test: (lp, p) => lp === (p.first + p.last) || lp === (p.first + p.fullLast),
      generate: (p) => p.first + p.last
    },
    {
      id: 'f_dot_last',
      formula: '{f}.{last}',
      label: 'First Initial . Last Name (e.g. r.calton@domain.com)',
      test: (lp, p) => lp === (p.firstInitial + '.' + p.last) || lp === (p.firstInitial + '.' + p.fullLast),
      generate: (p) => p.firstInitial + '.' + p.last
    },
    {
      id: 'f_underscore_last',
      formula: '{f}_{last}',
      label: 'First Initial _ Last Name (e.g. r_calton@domain.com)',
      test: (lp, p) => lp === (p.firstInitial + '_' + p.last) || lp === (p.firstInitial + '_' + p.fullLast),
      generate: (p) => p.firstInitial + '_' + p.last
    },
    {
      id: 'f_hyphen_last',
      formula: '{f}-{last}',
      label: 'First Initial - Last Name (e.g. r-calton@domain.com)',
      test: (lp, p) => lp === (p.firstInitial + '-' + p.last) || lp === (p.firstInitial + '-' + p.fullLast),
      generate: (p) => p.firstInitial + '-' + p.last
    },
    {
      id: 'first',
      formula: '{first}',
      label: 'First Name Only (e.g. ron@domain.com)',
      test: (lp, p) => lp === p.first,
      generate: (p) => p.first
    },
    {
      id: 'first_underscore_last',
      formula: '{first}_{last}',
      label: 'First _ Last Name (e.g. ron_calton@domain.com)',
      test: (lp, p) => lp === (p.first + '_' + p.last) || lp === (p.first + '_' + p.fullLast),
      generate: (p) => p.first + '_' + p.last
    },
    {
      id: 'first_hyphen_last',
      formula: '{first}-{last}',
      label: 'First - Last Name (e.g. ron-calton@domain.com)',
      test: (lp, p) => lp === (p.first + '-' + p.last) || lp === (p.first + '-' + p.fullLast),
      generate: (p) => p.first + '-' + p.last
    },
    {
      id: 'first_l',
      formula: '{first}{l}',
      label: 'First Name + Last Initial (e.g. ronc@domain.com)',
      test: (lp, p) => lp === (p.first + p.lastInitial),
      generate: (p) => p.first + p.lastInitial
    },
    {
      id: 'first_dot_l',
      formula: '{first}.{l}',
      label: 'First Name . Last Initial (e.g. ron.c@domain.com)',
      test: (lp, p) => lp === (p.first + '.' + p.lastInitial),
      generate: (p) => p.first + '.' + p.lastInitial
    },
    {
      id: 'first_underscore_l',
      formula: '{first}_{l}',
      label: 'First Name _ Last Initial (e.g. ron_c@domain.com)',
      test: (lp, p) => lp === (p.first + '_' + p.lastInitial),
      generate: (p) => p.first + '_' + p.lastInitial
    },
    {
      id: 'last_f',
      formula: '{last}{f}',
      label: 'Last Name + First Initial (e.g. caltonr@domain.com)',
      test: (lp, p) => lp === (p.last + p.firstInitial) || lp === (p.fullLast + p.firstInitial),
      generate: (p) => p.last + p.firstInitial
    },
    {
      id: 'last_dot_f',
      formula: '{last}.{f}',
      label: 'Last Name . First Initial (e.g. calton.r@domain.com)',
      test: (lp, p) => lp === (p.last + '.' + p.firstInitial) || lp === (p.fullLast + '.' + p.firstInitial),
      generate: (p) => p.last + '.' + p.firstInitial
    },
    {
      id: 'last',
      formula: '{last}',
      label: 'Last Name Only (e.g. calton@domain.com)',
      test: (lp, p) => lp === p.last || lp === p.fullLast,
      generate: (p) => p.last
    },
    {
      id: 'last_dot_first',
      formula: '{last}.{first}',
      label: 'Last . First Name (e.g. calton.ron@domain.com)',
      test: (lp, p) => lp === (p.last + '.' + p.first) || lp === (p.fullLast + '.' + p.first),
      generate: (p) => p.last + '.' + p.first
    },
    {
      id: 'last_first',
      formula: '{last}{first}',
      label: 'Last + First Name (e.g. caltonron@domain.com)',
      test: (lp, p) => lp === (p.last + p.first) || lp === (p.fullLast + p.first),
      generate: (p) => p.last + p.first
    },
    {
      id: 'f_m_last',
      formula: '{f}{m}{last}',
      label: 'First + Middle Initial + Last Name (e.g. rdcalton@domain.com)',
      test: (lp, p) => Boolean(p.middleInitial && (lp === (p.firstInitial + p.middleInitial + p.last) || lp === (p.firstInitial + p.middleInitial + p.fullLast))),
      generate: (p) => p.firstInitial + (p.middleInitial || '') + p.last
    },
    {
      id: 'first_dot_m_dot_last',
      formula: '{first}.{m}.{last}',
      label: 'First . Middle Initial . Last Name (e.g. ron.d.calton@domain.com)',
      test: (lp, p) => Boolean(p.middleInitial && (lp === (p.first + '.' + p.middleInitial + '.' + p.last))),
      generate: (p) => p.first + (p.middleInitial ? '.' + p.middleInitial : '') + '.' + p.last
    }
  ];

  // In-memory pattern records store
  let patternRecords = [];
  let patternIndex = {};

  function initStore() {
    try {
      if (typeof localStorage !== 'undefined') {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          let rawRecords = [];
          if (Array.isArray(parsed)) {
            rawRecords = parsed;
          } else if (parsed && typeof parsed === 'object') {
            rawRecords = Object.values(parsed);
          }
          // Sanitize: Purge any legacy records where formula starts with '{first}@' AND was saved
          // before the pattern intelligence fix (they may have been incorrectly deduced).
          // Valid {first}@ records will be re-learned naturally upon next unlock.
          patternRecords = rawRecords.filter(r => {
            if (!r) return false;
            // Keep all records — the improved detection now correctly handles {first} patterns
            // (e.g. john@picassopawn.com correctly identified as {first}@)
            return true;
          });
          persistStore();
          rebuildIndex();
        }
      }
    } catch (e) {
      patternRecords = [];
      patternIndex = {};
    }
  }

  function persistStore() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(patternRecords));
      }
    } catch (e) {}
  }

  function extractDomain(urlOrDomain) {
    if (!urlOrDomain) return '';
    let str = String(urlOrDomain).trim().toLowerCase();
    str = str.replace(/^https?:\/\//i, '').replace(/^www\./i, '').split('/')[0].split(':')[0].split('?')[0];
    return str.includes('.') ? str : '';
  }

  function getDomainSLD(domain) {
    const d = extractDomain(domain);
    if (!d) return '';
    const parts = d.split('.');
    return parts.length >= 2 ? parts[parts.length - 2] : parts[0];
  }

  function getCompanyTokens(str) {
    if (!str) return [];
    return String(str)
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(t => t.length > 1 && !STOPWORDS.has(t));
  }

  function normalizeCompany(str) {
    return getCompanyTokens(str).join('');
  }

  function parseNameTokens(firstName, lastName, fullName) {
    let f = String(firstName || '').trim();
    let l = String(lastName || '').trim();

    if ((!f || !l) && fullName) {
      const parts = String(fullName).trim().split(/\s+/);
      if (parts.length >= 2) {
        if (!f) f = parts[0];
        if (!l) l = parts.slice(1).join(' ');
      } else if (parts.length === 1) {
        if (!f) f = parts[0];
      }
    }

    const suffixes = ['jr', 'sr', 'ii', 'iii', 'iv', 'v', 'phd', 'md', 'esq', 'cpa', 'mba', 'jd'];
    let lTokens = l.split(/[\s,]+/).filter(Boolean);
    if (lTokens.length > 1 && suffixes.includes(lTokens[lTokens.length - 1].toLowerCase().replace(/\./g, ''))) {
      lTokens.pop();
    }
    const cleanL = lTokens.map(w => w.toLowerCase().replace(/[^a-z]/g, '')).filter(Boolean);

    let fTokens = f.split(/[\s.-]+/).filter(Boolean);
    const cleanF = fTokens.map(w => w.toLowerCase().replace(/[^a-z]/g, '')).filter(Boolean);

    const primaryFirst = cleanF[0] || '';
    const firstInitial = primaryFirst ? primaryFirst[0] : '';
    const middleInitial = cleanF.length > 1 && cleanF[1].length === 1 ? cleanF[1][0] : '';
    
    const primaryLast = cleanL[cleanL.length - 1] || cleanL[0] || '';
    const fullLast = cleanL.join('');
    const lastInitial = primaryLast ? primaryLast[0] : '';

    return {
      first: primaryFirst,
      firstInitial,
      middleInitial,
      last: primaryLast,
      fullLast,
      lastInitial,
      cleanF,
      cleanL
    };
  }

  function rebuildIndex() {
    patternIndex = {};
    for (const r of patternRecords) {
      indexRecord(r);
    }
  }

  function indexRecord(r) {
    if (!r) return;
    if (r.domain) patternIndex[r.domain] = r;
    if (r.domainSLD) patternIndex[r.domainSLD] = r;
    if (r.websiteDomain) patternIndex[r.websiteDomain] = r;
    if (r.websiteSLD) patternIndex[r.websiteSLD] = r;
    if (r.cleanCompanyName) patternIndex[r.cleanCompanyName] = r;
    if (Array.isArray(r.companyTokens)) {
      for (const t of r.companyTokens) {
        if (t.length >= 3 && !patternIndex[t]) {
          patternIndex[t] = r;
        }
      }
    }
  }

  initStore();

  /**
   * Learns and deduces an email pattern from a verified email and candidate name.
   */
  function learnPattern(email, firstName, lastName, companyName, website, fullName) {
    if (typeof email === 'object' && email !== null) {
      const obj = email;
      email = obj.email || obj.unlockedEmail;
      firstName = obj.firstName;
      lastName = obj.lastName;
      companyName = obj.companyName;
      website = obj.websiteLink || obj.website;
      fullName = obj.fullName;
    }

    if (!email || typeof email !== 'string' || !email.includes('@')) return null;

    const parts = email.trim().toLowerCase().split('@');
    const localPart = parts[0].trim();
    let emailDomain = parts[1].trim();
    if (!localPart || !emailDomain) return null;

    let isConsumerDomain = CONSUMER_DOMAINS.has(emailDomain);
    let targetDomain = emailDomain;
    let webDom = extractDomain(website);

    if (isConsumerDomain) {
      if (webDom && !CONSUMER_DOMAINS.has(webDom)) {
        targetDomain = webDom;
      } else {
        return null;
      }
    }

    const p = parseNameTokens(firstName, lastName, fullName);

    // If last name is missing, attempt to extract it directly from the verified email localPart
    if (!p.last && localPart) {
      if (localPart.includes('.')) {
        const dotParts = localPart.split('.');
        if (dotParts.length >= 2) {
          p.last = dotParts[dotParts.length - 1];
          p.fullLast = p.last;
          p.lastInitial = p.last[0];
          if (!p.first) p.first = dotParts[0];
        }
      } else if (localPart.includes('_')) {
        const underParts = localPart.split('_');
        if (underParts.length >= 2) {
          p.last = underParts[underParts.length - 1];
          p.fullLast = p.last;
          p.lastInitial = p.last[0];
          if (!p.first) p.first = underParts[0];
        }
      } else if (localPart.includes('-')) {
        const hyphParts = localPart.split('-');
        if (hyphParts.length >= 2) {
          p.last = hyphParts[hyphParts.length - 1];
          p.fullLast = p.last;
          p.lastInitial = p.last[0];
          if (!p.first) p.first = hyphParts[0];
        }
      } else if (p.first && localPart.startsWith(p.first) && localPart.length > p.first.length) {
        p.last = localPart.slice(p.first.length);
        p.fullLast = p.last;
        p.lastInitial = p.last[0];
      } else if (p.firstInitial && localPart.startsWith(p.firstInitial) && localPart.length > 2) {
        p.last = localPart.slice(1);
        p.fullLast = p.last;
        p.lastInitial = p.last[0];
      }
    }

    if (!p.first && !p.last) return null;

    // Detect which pattern matches this email
    let matchedPattern = null;

    // Direct Delimiter Detection (takes absolute precedence)
    if (localPart.includes('.')) {
      const dotParts = localPart.split('.');
      if (dotParts.length === 2) {
        if (dotParts[0].length === 1) {
          matchedPattern = PATTERNS.find(pat => pat.id === 'f_dot_last');
        } else {
          matchedPattern = PATTERNS.find(pat => pat.id === 'first_dot_last');
        }
      } else if (dotParts.length === 3) {
        matchedPattern = PATTERNS.find(pat => pat.id === 'first_dot_m_dot_last');
      } else {
        matchedPattern = PATTERNS.find(pat => pat.id === 'first_dot_last');
      }
    } else if (localPart.includes('_')) {
      const underParts = localPart.split('_');
      if (underParts.length === 2) {
        if (underParts[0].length === 1) {
          matchedPattern = PATTERNS.find(pat => pat.id === 'f_underscore_last');
        } else {
          matchedPattern = PATTERNS.find(pat => pat.id === 'first_underscore_last');
        }
      } else {
        matchedPattern = PATTERNS.find(pat => pat.id === 'first_underscore_last');
      }
    } else if (localPart.includes('-')) {
      const hyphParts = localPart.split('-');
      if (hyphParts.length === 2) {
        if (hyphParts[0].length === 1) {
          matchedPattern = PATTERNS.find(pat => pat.id === 'f_hyphen_last');
        } else {
          matchedPattern = PATTERNS.find(pat => pat.id === 'first_hyphen_last');
        }
      } else {
        matchedPattern = PATTERNS.find(pat => pat.id === 'first_hyphen_last');
      }
    }

    // STEP 1: Exact match of localPart to first name — must check THIS first before any fallback guesses
    if (!matchedPattern && p.first && localPart === p.first) {
      // The local part is exactly the first name (e.g. "john" = "john") → {first} pattern
      matchedPattern = PATTERNS.find(pat => pat.id === 'first');
    }

    // STEP 2: Run standard pattern tests (skip 'first' since it was handled above)
    if (!matchedPattern) {
      for (const pat of PATTERNS) {
        if (pat.id === 'first') continue; // Already handled above
        if (pat.test(localPart, p)) {
          matchedPattern = pat;
          break;
        }
      }
    }

    // STEP 3: Fallbacks — only reached when no delimiter and no exact match exists
    if (!matchedPattern) {
      if (p.first && localPart === p.first) {
        // Exact first-name-only match (safety net)
        matchedPattern = PATTERNS.find(pat => pat.id === 'first');
      } else if (p.firstInitial && p.last && localPart === p.firstInitial + p.last) {
        matchedPattern = PATTERNS.find(pat => pat.id === 'f_last');
      } else if (p.first && p.last && localPart === p.first + p.last) {
        matchedPattern = PATTERNS.find(pat => pat.id === 'first_last');
      } else if (p.firstInitial && p.last && localPart.length > 1 && localPart.startsWith(p.firstInitial) && localPart.endsWith(p.last)) {
        matchedPattern = PATTERNS.find(pat => pat.id === 'f_last');
      } else if (p.first && p.last && localPart.startsWith(p.first) && localPart.endsWith(p.last)) {
        matchedPattern = PATTERNS.find(pat => pat.id === 'first_last');
      } else if (localPart.includes('.')) {
        matchedPattern = PATTERNS.find(pat => pat.id === 'first_dot_last');
      } else {
        // Last resort corporate standard fallback (NEVER 'first' unless confirmed above)
        matchedPattern = PATTERNS.find(pat => pat.id === 'first_dot_last') || PATTERNS.find(pat => pat.id === 'f_last');
      }
    }

    if (!matchedPattern) return null;

    const domainSLD = getDomainSLD(targetDomain);
    const cleanComp = normalizeCompany(companyName);
    const compTokens = getCompanyTokens(companyName);
    const websiteDomain = webDom || (domainSLD ? domainSLD + '.com' : '');
    const websiteSLD = getDomainSLD(websiteDomain);

    let existingIndex = patternRecords.findIndex(r => 
      r.domain === targetDomain || 
      (cleanComp && r.cleanCompanyName === cleanComp) ||
      (domainSLD && r.domainSLD === domainSLD)
    );

    let existing = existingIndex !== -1 ? patternRecords[existingIndex] : null;
    let sampleEmails = existing && Array.isArray(existing.sampleEmails) ? [...existing.sampleEmails] : [];
    if (!sampleEmails.includes(email.toLowerCase())) {
      sampleEmails.push(email.toLowerCase());
    }

    const verifiedCount = sampleEmails.length;
    const confidence = verifiedCount >= 2 ? 100 : 85;

    const record = {
      domain: targetDomain,
      domainSLD,
      websiteDomain,
      websiteSLD,
      companyName: companyName || (existing ? existing.companyName : domainSLD),
      cleanCompanyName: cleanComp || (existing ? existing.cleanCompanyName : ''),
      companyTokens: compTokens.length > 0 ? compTokens : (existing ? existing.companyTokens : []),
      patternId: matchedPattern.id,
      formula: matchedPattern.formula + '@' + targetDomain,
      label: matchedPattern.label,
      verifiedCount,
      confidence,
      sampleEmails,
      sampleEmail: sampleEmails[0] || email,
      updatedAt: new Date().toISOString()
    };

    if (existingIndex !== -1) {
      patternRecords[existingIndex] = record;
    } else {
      patternRecords.push(record);
    }

    indexRecord(record);
    persistStore();
    return record;
  }

  /**
   * Retrieves the learned pattern for a given company or domain.
   */
  function getPatternForCompany(companyName, domainOrWebsite) {
    const reqDom = extractDomain(domainOrWebsite);
    const reqSLD = getDomainSLD(domainOrWebsite);
    const reqNorm = normalizeCompany(companyName);
    const reqTokens = getCompanyTokens(companyName);

    // 1. Direct index lookup
    if (reqDom && patternIndex[reqDom]) return patternIndex[reqDom];
    if (reqNorm && patternIndex[reqNorm]) return patternIndex[reqNorm];
    if (reqSLD && patternIndex[reqSLD]) return patternIndex[reqSLD];

    // 2. Linear scan of stored records
    for (const r of patternRecords) {
      if (reqDom && (r.domain === reqDom || r.websiteDomain === reqDom)) return r;
      if (reqSLD && (r.domainSLD === reqSLD || r.websiteSLD === reqSLD)) return r;
      if (reqNorm && r.cleanCompanyName && r.cleanCompanyName === reqNorm) return r;
      if (reqNorm && r.cleanCompanyName && (r.cleanCompanyName.includes(reqNorm) || reqNorm.includes(r.cleanCompanyName))) return r;
      if (reqNorm && r.domainSLD && (reqNorm.includes(r.domainSLD) || r.domainSLD.includes(reqNorm))) return r;
      if (r.domainSLD && reqSLD && r.domainSLD === reqSLD) return r;

      // Token overlap (e.g. Price Cutter - Pyramid Foods and Pyramid Foods)
      if (reqTokens.length > 0 && r.companyTokens && r.companyTokens.length > 0) {
        const common = reqTokens.filter(t => r.companyTokens.includes(t));
        if (common.length >= 1 && (common.length / Math.min(reqTokens.length, r.companyTokens.length) >= 0.33)) {
          return r;
        }
      }
    }

    return null;
  }

  /**
   * Predicts/generates the expected email for a colleague using the company's learned pattern.
   * Consumes 0 Apollo credits!
   */
  function predictEmail(firstName, lastName, companyName, domainOrWebsite, fullName) {
    if (typeof firstName === 'object' && firstName !== null) {
      const c = firstName;
      firstName = c.firstName;
      lastName = c.lastName;
      companyName = c.companyName;
      domainOrWebsite = c.websiteLink || c.website;
      fullName = c.fullName;
    }

    const patternRecord = getPatternForCompany(companyName, domainOrWebsite);
    if (!patternRecord) return null;

    const p = parseNameTokens(firstName, lastName, fullName);
    if (!p.first && !p.last) return null;

    let pat = PATTERNS.find(patObj => patObj.id === patternRecord.patternId) || PATTERNS.find(patObj => patObj.id === 'first_dot_last') || PATTERNS[0];
    // NOTE: Do NOT override 'first' — it is a valid corporate pattern (e.g. john@picassopawn.com)
    // Only override if the pattern record is somehow null/missing

    // Check if the candidate only has a first name (last name missing)
    // For {first} pattern: last name is NOT needed — generate directly!
    if (!p.last && pat.id !== 'first') {
      let placeholder = `${p.first || 'first'}.[last]@${patternRecord.domain}`;
      if (pat.id === 'f_last') placeholder = `${p.firstInitial || 'f'}[last]@${patternRecord.domain}`;
      else if (pat.id === 'f_dot_last') placeholder = `${p.firstInitial || 'f'}.[last]@${patternRecord.domain}`;
      else if (pat.id === 'first_last') placeholder = `${p.first || 'first'}[last]@${patternRecord.domain}`;
      else if (pat.id === 'first_underscore_last') placeholder = `${p.first || 'first'}_[last]@${patternRecord.domain}`;

      return {
        expectedEmail: null,
        needsLastName: true,
        placeholderEmail: placeholder,
        formula: patternRecord.formula,
        label: patternRecord.label,
        confidence: patternRecord.confidence,
        domain: patternRecord.domain,
        verifiedCount: patternRecord.verifiedCount,
        sampleEmail: patternRecord.sampleEmail || ''
      };
    }

    const localPart = pat.generate(p);
    const expectedEmail = `${localPart}@${patternRecord.domain}`;

    return {
      expectedEmail,
      needsLastName: false,
      formula: patternRecord.formula,
      label: patternRecord.label,
      confidence: patternRecord.confidence,
      domain: patternRecord.domain,
      verifiedCount: patternRecord.verifiedCount,
      sampleEmail: patternRecord.sampleEmail || patternRecord.sampleEmails?.[0] || ''
    };
  }

  function getCompanyKey(companyName, domainOrWebsite) {
    const d = extractDomain(domainOrWebsite);
    if (d) return d;
    const norm = normalizeCompany(companyName);
    if (norm) return norm;
    return String(companyName || '').toLowerCase().trim();
  }

  function getAllPatterns() {
    return patternRecords;
  }

  function clearPatterns() {
    patternRecords = [];
    patternIndex = {};
    persistStore();
  }

  return {
    PATTERNS,
    learnPattern,
    getPatternForCompany,
    predictEmail,
    parseNameTokens,
    extractDomain,
    getDomainSLD,
    getCompanyKey,
    getAllPatterns,
    clearPatterns
  };
});
