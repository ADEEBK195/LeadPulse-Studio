const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const url = require('url');

const PORT = 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');

// Load TitleIntelligence for abbreviation expansion and semantic matching
const TitleIntelligence = require(path.join(PUBLIC_DIR, 'title-intelligence.js'));

function parseCompanyInput(input) {
  let str = String(input || '').trim();
  if (!str) return null;

  // 1. Detect LinkedIn URLs
  if (/linkedin\.com/i.test(str)) {
    // A) Sales Navigator or normal LinkedIn search results URL
    if (/\/sales\/search\/|\/search\/results\//i.test(str)) {
      return {
        type: 'error',
        input: str,
        reason: 'search_url',
        message: `LinkedIn Search Results URL detected!\n   💡 Why this cannot be processed here: Search URLs are private to your logged-in LinkedIn session and don't contain company names.\n   👉 To extract leads from this search:\n      Option A: Open that search page in Chrome and click the "⚡ LeadPulse Scraper" extension button in the bottom-right corner, then click "Scan Page" / "Unlock Page"!\n      Option B: Paste the actual Company Name (e.g. "Trader Joe's", "Whole Foods Market", "CVS Health") or website domain into this box.`
      };
    }

    // B) Individual profile URL
    if (/\/sales\/lead\/|\/sales\/people\/|\/in\//i.test(str)) {
      return {
        type: 'error',
        input: str,
        reason: 'profile_url',
        message: `Personal LinkedIn Profile URL detected: "${str.slice(0, 70)}...". Please enter a Company Name (e.g. "Whole Foods Market") or domain instead.`
      };
    }

    // C) Company page link
    const compMatch = str.match(/\/(?:sales\/)?(?:company|accounts|showcase)\/([^/?#]+)/i);
    if (compMatch && compMatch[1]) {
      let identifier = decodeURIComponent(compMatch[1]);
      if (/^\d+$/.test(identifier)) {
        return {
          type: 'error',
          input: str,
          reason: 'numeric_id',
          message: `LinkedIn numeric company ID ("${identifier}") detected.\n   💡 Apollo searches by company name or domain, not by LinkedIn internal numeric IDs.\n   👉 Please enter the company name as displayed on that LinkedIn page (e.g. "Whole Foods Market").`
        };
      }
      const cleanedName = identifier
        .replace(/[-_]+/g, ' ')
        .replace(/\b(inc|llc|corp|ltd|co)\b/gi, '')
        .replace(/\s+/g, ' ')
        .trim();

      const probableDomain = (!identifier.includes('.') && identifier.length > 2)
        ? `${identifier.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`
        : '';

      return {
        type: 'company',
        name: cleanedName,
        domain: probableDomain,
        slug: identifier.toLowerCase()
      };
    }
  }

  // 2. Purely numeric input
  if (/^\d+$/.test(str)) {
    return {
      type: 'error',
      input: str,
      reason: 'numeric_id',
      message: `Numeric ID ("${str}") entered. Apollo requires a Company Name (e.g. "Trader Joe's") or website domain.`
    };
  }

  // 3. Website domain (e.g. https://traderjoes.com or wholefoodsmarket.com)
  const domainMatch = str.match(/^(?:https?:\/\/)?(?:www\.)?([a-zA-Z0-9-]+\.[a-zA-Z]{2,})(?:\/.*)?$/i);
  if (domainMatch && domainMatch[1] && !str.includes(' ')) {
    const domain = domainMatch[1].toLowerCase();
    const guessedName = domain.split('.')[0].replace(/[-_]+/g, ' ');
    return {
      type: 'company',
      name: guessedName,
      domain: domain,
      slug: ''
    };
  }

  // 4. Standard Company Name (e.g. "Trader Joe's", "Whole Foods Market", "Cactus Holdings")
  const cleaned = str.replace(/\b(inc|llc|corp|ltd|co)\b/gi, '').replace(/\s+/g, ' ').trim();
  return {
    type: 'company',
    name: cleaned || str,
    domain: '',
    slug: ''
  };
}

function extractNameFromLinkedIn(url) {
  if (!url || typeof url !== 'string') return null;
  const m = url.match(/(?:linkedin\.com\/in\/)([a-zA-Z0-9%_-]+)/i);
  if (!m || !m[1]) return null;
  let slug = decodeURIComponent(m[1]).toLowerCase();

  // Remove trailing numeric/hexadecimal ID hashes (e.g. -7b198320 or -12345678)
  slug = slug.replace(/-[0-9a-f]{5,}(?:-[0-9a-f]+)*$/i, '');
  slug = slug.replace(/-[0-9]{3,}$/i, '');

  const parts = slug.split('-').filter(p => p.length > 0 && !/^\d+$/.test(p));
  if (parts.length >= 2) {
    const capitalize = s => s.charAt(0).toUpperCase() + s.slice(1);
    const firstName = capitalize(parts[0]);
    const lastName = parts.slice(1).map(capitalize).join(' ');
    return {
      firstName,
      lastName,
      fullName: `${firstName} ${lastName}`
    };
  }
  return null;
}

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Api-Key'
  });
  res.end(JSON.stringify(data));
}

function sendFile(res, filePath, contentType) {
  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('404 Not Found');
    } else {
      res.writeHead(200, {
        'Content-Type': contentType,
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0'
      });
      res.end(content);
    }
  });
}

function apolloRequest(endpoint, method, headers, postData) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(endpoint);
    const options = {
      hostname: parsed.hostname,
      port: 443,
      path: parsed.pathname + parsed.search,
      method: method,
      headers: headers
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          resolve({ status: res.statusCode, body: json });
        } catch (e) {
          resolve({ status: res.statusCode, body: data });
        }
      });
    });

    req.on('error', (e) => reject(e));
    if (postData) {
      req.write(typeof postData === 'string' ? postData : JSON.stringify(postData));
    }
    req.end();
  });
}

const server = http.createServer(async (req, res) => {
  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, X-Api-Key'
    });
    res.end();
    return;
  }

  // Static Assets
  if (req.method === 'GET') {
    if (pathname === '/' || pathname === '/index.html') {
      return sendFile(res, path.join(PUBLIC_DIR, 'index.html'), 'text/html');
    } else if (pathname === '/style.css') {
      return sendFile(res, path.join(PUBLIC_DIR, 'style.css'), 'text/css');
    } else if (pathname === '/app.js') {
      return sendFile(res, path.join(PUBLIC_DIR, 'app.js'), 'application/javascript');
    } else if (pathname === '/title-intelligence.js') {
      return sendFile(res, path.join(PUBLIC_DIR, 'title-intelligence.js'), 'application/javascript');
    } else if (pathname === '/email-pattern-intelligence.js') {
      return sendFile(res, path.join(PUBLIC_DIR, 'email-pattern-intelligence.js'), 'application/javascript');
    } else {
      const safePath = path.normalize(pathname).replace(/^(\.\.[\/\\])+/, '');
      const filePath = path.join(PUBLIC_DIR, safePath);
      if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        const ext = path.extname(filePath).toLowerCase();
        const mimeTypes = {
          '.html': 'text/html',
          '.css': 'text/css',
          '.js': 'application/javascript',
          '.json': 'application/json',
          '.png': 'image/png',
          '.jpg': 'image/jpeg',
          '.svg': 'image/svg+xml',
          '.ico': 'image/x-icon'
        };
        return sendFile(res, filePath, mimeTypes[ext] || 'application/octet-stream');
      }
    }
  }

  // Helper: Stem English words for singular/plural comparison (e.g. "foods" -> "food", "groceries" -> "grocery")
  function stemWord(w) {
    if (!w) return '';
    w = w.toLowerCase();
    if (w.endsWith('ies') && w.length > 4) return w.slice(0, -3) + 'y';
    if (w.endsWith('s') && !w.endsWith('ss') && w.length > 3) return w.slice(0, -1);
    return w;
  }

  // Helper: Normalize company name for comparison
  function normalizeCompanyName(name) {
    if (!name) return '';
    return name
      .toLowerCase()
      .replace(/&/g, ' and ')
      .replace(/['’]/g, '')
      .replace(/\b(the|inc|incorporated|llc|corp|corporation|ltd|limited|co|company|gmbh|sa|bv|pvt|pty|holdings|group)\b/gi, '')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // Helper: Verify if candidate company name is a genuine match (handles banners, singular/plural, retail suffixes)
  function isStrictNameMatch(targetRaw, candRaw) {
    const normTarget = normalizeCompanyName(targetRaw);
    const normCand = normalizeCompanyName(candRaw);
    if (!normTarget || !normCand) return false;
    if (normTarget === normCand) return true;

    const targetWords = normTarget.split(' ').filter(Boolean);
    const candWords = normCand.split(' ').filter(Boolean);
    const targetStemmed = targetWords.map(stemWord);
    const candStemmed = candWords.map(stemWord);

    if (targetStemmed.join(' ') === candStemmed.join(' ')) return true;

    // Allowed grocery/retail suffixes (e.g. "Vons" -> "Vons Supermarket", "Vons Stores")
    const allowedSuffixes = [
      'supermarket', 'supermarkets', 'store', 'stores', 'retail',
      'market', 'markets', 'grocery', 'groceries', 'food', 'foods',
      'center', 'pharmacy', 'direct'
    ];
    const allowedSuffixStems = allowedSuffixes.map(stemWord);

    // If candidate starts with target words and only adds allowed retail/supermarket suffixes
    if (candWords.length >= targetWords.length) {
      const isPrefix = targetStemmed.every((w, i) => candStemmed[i] === w);
      if (isPrefix) {
        const extraWords = candStemmed.slice(targetWords.length);
        const allAllowed = extraWords.every(w => allowedSuffixStems.includes(w));
        if (allAllowed) return true;
      }
    }

    // If target is multi-word (e.g. 'pyramid foods', 'whole foods market'):
    // Check if target phrase is contained within candidate name
    // (e.g. 'price cutter - pyramid foods', 'pyramid foods / price cutter', 'rpcs pyramid foods')
    if (targetWords.length >= 2) {
      const targetPhrase = targetStemmed.join(' ');
      const candPhrase = candStemmed.join(' ');
      const phraseRegex = new RegExp('\\b' + targetPhrase.replace(/\\s+/g, '\\s+') + '\\b');
      if (phraseRegex.test(candPhrase)) {
        return true;
      }
    }

    return false;
  }

  // Helper: Strictly verify candidate org matches target company (allows multiple org IDs, domains, banners; rejects false positives)
  function isExactCompanyMatch(candidateOrg, targetName, targetDomain, targetSlug, targetOrgIds = []) {
    if (!candidateOrg) return true;

    // 1. Exact Apollo Organization ID match
    if (Array.isArray(targetOrgIds) && targetOrgIds.length > 0 && candidateOrg.id) {
      if (targetOrgIds.includes(candidateOrg.id)) {
        return true;
      }
    } else if (typeof targetOrgIds === 'string' && targetOrgIds && candidateOrg.id) {
      if (targetOrgIds === candidateOrg.id) {
        return true;
      }
    }

    // 2. Exact LinkedIn slug match (e.g. "vons" vs "vons-chicken" or "vons-credit-union")
    if (targetSlug && candidateOrg.linkedin_url) {
      const m = candidateOrg.linkedin_url.match(/linkedin\.com\/(?:company|showcase)\/([^/?#]+)/i);
      if (m && m[1]) {
        const candSlug = m[1].toLowerCase();
        if (candSlug === targetSlug.toLowerCase()) return true;
        // If target had explicit slug (e.g. "vons") and candidate is "vons-chicken", reject
        if (candSlug.startsWith(targetSlug.toLowerCase() + '-') || targetSlug.toLowerCase().startsWith(candSlug + '-')) {
          return false;
        }
      }
    }

    // 3. Domain match (e.g. "vons.com" or "pyramidfoods.net")
    const candDomain = (candidateOrg.primary_domain || candidateOrg.website_url || '')
      .toLowerCase()
      .replace(/^(?:https?:\/\/)?(?:www\.)?/i, '')
      .split('/')[0];

    if (targetDomain && candDomain) {
      const cleanTargetDomain = targetDomain.toLowerCase().replace(/^(?:https?:\/\/)?(?:www\.)?/i, '').split('/')[0];
      if (candDomain === cleanTargetDomain || candDomain.endsWith('.' + cleanTargetDomain)) {
        return true;
      }
      // Recognized parent corporations (e.g. Vons is a division of Albertsons / Safeway)
      if (cleanTargetDomain === 'vons.com' && (candDomain === 'albertsons.com' || candDomain === 'safeway.com')) {
        return true;
      }
      // If target had an explicit domain (e.g. vons.com) and candidate has an unrelated domain, reject
      if (targetDomain && !cleanTargetDomain.includes(candDomain) && !candDomain.includes(cleanTargetDomain)) {
        if (!isStrictNameMatch(targetName, candidateOrg.name)) {
          return false;
        }
      }
    }

    // 4. Strict name match (handles banners, singular/plural, suffixes)
    return isStrictNameMatch(targetName, candidateOrg.name);
  }

  // Helper: Resolve organization in Apollo to discover all associated organization IDs and official domain
  async function resolveOrganization(apiKey, compName, compDomain, targetSlug) {
    try {
      const query = compName || targetSlug || (compDomain ? compDomain.split('.')[0] : '');
      if (!query) return null;

      const payload = {
        q_organization_name: query,
        page: 1,
        per_page: 25
      };
      if (compDomain) {
        const cleanDomain = compDomain.toLowerCase().replace(/^(?:https?:\/\/)?(?:www\.)?/i, '').split('/')[0].trim();
        if (cleanDomain) {
          payload.q_organization_domains_list = [cleanDomain];
        }
      }

      const resp = await apolloRequest('https://api.apollo.io/api/v1/mixed_companies/search', 'POST', {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache',
        'X-Api-Key': apiKey
      }, payload);

      if (resp.status === 200 && resp.body && Array.isArray(resp.body.organizations) && resp.body.organizations.length > 0) {
        const orgs = resp.body.organizations;
        const normTarget = normalizeCompanyName(compName || targetSlug);
        const cleanTargetDomain = compDomain ? compDomain.toLowerCase().replace(/^(?:https?:\/\/)?(?:www\.)?/i, '').split('/')[0] : '';

        // Match all legitimate organizations by slug, domain, or strict name
        const matchingOrgs = orgs.filter(o => {
          if (targetSlug && o.linkedin_url) {
            const m = o.linkedin_url.match(/linkedin\.com\/(?:company|showcase)\/([^/?#]+)/i);
            if (m && m[1].toLowerCase() === targetSlug.toLowerCase()) return true;
          }
          if (cleanTargetDomain) {
            const candDomain = (o.primary_domain || o.website_url || '').toLowerCase().replace(/^(?:https?:\/\/)?(?:www\.)?/i, '').split('/')[0];
            if (candDomain === cleanTargetDomain || candDomain.endsWith('.' + cleanTargetDomain)) return true;
          }
          return isStrictNameMatch(normTarget, o.name);
        });

        if (matchingOrgs.length > 0) {
          // Sort by employee count so the largest entity is primary
          matchingOrgs.sort((a, b) => (b.estimated_num_employees || 0) - (a.estimated_num_employees || 0));
          const primaryOrg = matchingOrgs[0];
          const matchingOrgIds = matchingOrgs.map(o => o.id).filter(Boolean);
          const discoveredDomain = (primaryOrg.primary_domain || primaryOrg.website_url || '')
            .toLowerCase()
            .replace(/^(?:https?:\/\/)?(?:www\.)?/i, '')
            .split('/')[0];

          return {
            primaryOrg,
            id: primaryOrg.id,
            name: primaryOrg.name || compName,
            domain: cleanTargetDomain || discoveredDomain || '',
            matchingOrgIds,
            allOrgs: matchingOrgs
          };
        }
      }
    } catch (e) {
      // Fallback gracefully
    }
    return null;
  }

  // Helper: Query Apollo people search with JSON body, supporting company names, domains, and org IDs
  async function queryApolloPeople(apiKey, compName, compDomain, titles, page = 1, perPage = 100, orgIds = []) {
    const payload = {
      page: page,
      per_page: perPage
    };

    // 1. Pass company domain if available
    if (compDomain) {
      const cleanDomain = compDomain.toLowerCase().replace(/^(?:https?:\/\/)?(?:www\.)?/i, '').split('/')[0].trim();
      if (cleanDomain) {
        payload.q_organization_domains_list = [cleanDomain];
      }
    }

    // 2. Organization Name text query: ALWAYS include if compName is present so Apollo searches across all records
    if (compName) {
      payload.q_organization_name = compName;
    }

    // 3. If explicit orgIds are provided without compName or domain
    if (Array.isArray(orgIds) && orgIds.length > 0 && !compName && !compDomain) {
      payload.organization_ids = orgIds;
    }

    // 4. Chunked titles (max 25 to avoid HTTP 422)
    if (Array.isArray(titles) && titles.length > 0) {
      payload.person_titles = titles.slice(0, 25);
    }

    return await apolloRequest('https://api.apollo.io/api/v1/mixed_people/api_search', 'POST', {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-cache',
      'X-Api-Key': apiKey
    }, payload);
  }

  // Helper: Deep multi-tier search with exact company matching and multi-page pagination (up to 500 leads)
  async function fetchCandidatesWithFallbacks(apiKey, compName, compDomain, targetTitles, logs, maxCount = 50, targetSlug = '', resolvedData = null) {
    const allPeople = [];
    const seenIds = new Set();
    const cleanTitles = (targetTitles && targetTitles.length > 0) ? targetTitles : [];
    const perPage = 100;
    const maxPages = Math.min(15, Math.ceil(maxCount / perPage));

    const orgIds = resolvedData?.matchingOrgIds || (resolvedData?.id ? [resolvedData.id] : []);
    const resolvedDomain = resolvedData?.domain || compDomain || '';
    const resolvedName = resolvedData?.name || compName || '';

    function addMatchingPeople(peopleList) {
      if (!Array.isArray(peopleList)) return 0;
      let added = 0;
      for (const p of peopleList) {
        if (!p || !p.id || seenIds.has(p.id)) continue;
        if (isExactCompanyMatch(p.organization, resolvedName, resolvedDomain, targetSlug, orgIds)) {
          seenIds.add(p.id);
          allPeople.push(p);
          added++;
          if (allPeople.length >= maxCount) break;
        }
      }
      return added;
    }

    // Tier 1: Search with target titles across multiple pages (chunked into batches of 25 to prevent HTTP 422)
    if (cleanTitles.length > 0) {
      const CHUNK_SIZE = 25;
      const titleChunks = [];
      for (let i = 0; i < cleanTitles.length; i += CHUNK_SIZE) {
        titleChunks.push(cleanTitles.slice(i, i + CHUNK_SIZE));
      }

      for (const chunk of titleChunks) {
        if (allPeople.length >= maxCount) break;
        let page = 1;
        while (allPeople.length < maxCount && page <= maxPages) {
          const resp = await queryApolloPeople(apiKey, compName, resolvedDomain, chunk, page, perPage);
          if (resp.status === 200 && resp.body && Array.isArray(resp.body.people)) {
            if (resp.body.people.length === 0) break;
            addMatchingPeople(resp.body.people);
            if (resp.body.people.length < perPage) break;
            page++;
            await new Promise(r => setTimeout(r, 200));
          } else if (resp.status === 401 || resp.status === 403) {
            const errMsg = resp.body?.message || resp.body?.error || `Apollo API access denied (HTTP ${resp.status}). A paid Apollo plan is required.`;
            throw new Error(errMsg);
          } else if (resp.status !== 200) {
            const msg = resp.body?.message || resp.body?.error || (typeof resp.body === 'string' ? resp.body.slice(0, 150) : `HTTP ${resp.status}`);
            logs.push(`  ⚠️ Apollo Search Notice (HTTP ${resp.status}): ${msg}`);
            break;
          } else {
            break;
          }
        }
      }

      // Supplemental ID pass: If still under maxCount and we have verified organization IDs, query Apollo by org IDs
      if (allPeople.length < maxCount && orgIds.length > 0) {
        for (const chunk of titleChunks.slice(0, 3)) {
          if (allPeople.length >= maxCount) break;
          const orgPayload = {
            page: 1,
            per_page: perPage,
            organization_ids: orgIds,
            person_titles: chunk
          };
          const respOrg = await apolloRequest('https://api.apollo.io/api/v1/mixed_people/api_search', 'POST', {
            'Content-Type': 'application/json',
            'Cache-Control': 'no-cache',
            'X-Api-Key': apiKey
          }, orgPayload);
          if (respOrg.status === 200 && respOrg.body && Array.isArray(respOrg.body.people)) {
            addMatchingPeople(respOrg.body.people);
          }
        }
      }
    }

    // Tier 2: If still under maxCount, search broad leadership, store directors, buyers, and sales decision makers
    if (allPeople.length < maxCount) {
      if (allPeople.length > 0) {
        logs.push(`  ℹ️ Target titles yielded ${allPeople.length} candidate(s). Expanding to Store Leadership, President/Owner, VP, Sales & Category managers...`);
      } else {
        logs.push(`  ℹ️ Target titles yielded 0 matches. Searching broad store directors, president/owner, buyer & sales titles...`);
      }
      const broadChunks = [
        [
          "Store Director", "Store Manager", "President", "Owner", "CEO", "Vice President", "VP",
          "Buyer", "Senior Buyer", "Category Manager", "Category Director", "Director of Merchandising",
          "Purchasing Manager", "Director of Procurement", "General Manager", "District Manager"
        ],
        [
          "VP of Sales", "Vice President of Sales", "VP Sales", "Director of Sales",
          "Sales Director", "Head of Sales", "Sales Manager", "National Sales Manager",
          "Director of Business Development", "Business Development Manager", "Business Development",
          "VP Business Development", "Associate Buyer", "Assistant Buyer"
        ],
        [
          "Assistant Store Director", "Director of Retail Operations", "Operations Director",
          "VP Merchandising", "VP Retail", "Merchandising Manager", "Merchant",
          "Sourcing Manager", "Strategic Sourcing", "Purchasing Agent", "Chief Executive"
        ]
      ];

      for (const broadTitles of broadChunks) {
        if (allPeople.length >= maxCount) break;
        let page2 = 1;
        while (allPeople.length < maxCount && page2 <= maxPages) {
          const resp2 = await queryApolloPeople(apiKey, compName, resolvedDomain, broadTitles, page2, perPage);
          if (resp2.status === 200 && resp2.body && Array.isArray(resp2.body.people)) {
            if (resp2.body.people.length === 0) break;
            addMatchingPeople(resp2.body.people);
            if (resp2.body.people.length < perPage) break;
            page2++;
            await new Promise(r => setTimeout(r, 200));
          } else if (resp2.status === 401 || resp2.status === 403) {
            const errMsg = resp2.body?.message || resp2.body?.error || `Apollo API access denied (HTTP ${resp2.status}).`;
            throw new Error(errMsg);
          } else {
            break;
          }
        }
      }
    }

    // Tier 3: If still under maxCount, query all employees at this company to maximize leads
    if (allPeople.length < maxCount) {
      logs.push(`  ℹ️ Querying all remaining employees at "${compName}" from Apollo to maximize leads...`);
      let page3 = 1;
      while (allPeople.length < maxCount && page3 <= maxPages) {
        const resp3 = await queryApolloPeople(apiKey, compName, resolvedDomain, [], page3, perPage);
        if (resp3.status === 200 && resp3.body && Array.isArray(resp3.body.people)) {
          if (resp3.body.people.length === 0) break;
          addMatchingPeople(resp3.body.people);
          if (resp3.body.people.length < perPage) break;
          page3++;
          await new Promise(r => setTimeout(r, 200));
        } else if (resp3.status === 401 || resp3.status === 403) {
          const errMsg = resp3.body?.message || resp3.body?.error || `Apollo API access denied (HTTP ${resp3.status}).`;
          throw new Error(errMsg);
        } else {
          break;
        }
      }
    }

    return allPeople;
  }

  // 1. FREE PREVIEW ENDPOINT (0 Credits)
  if (req.method === 'POST' && pathname === '/api/preview-candidates') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', async () => {
      try {
        const { apiKey, companies, designations } = JSON.parse(body);
        if (!apiKey) return sendJson(res, 400, { error: 'Apollo API Key is required.' });
        if (!companies || companies.length === 0) return sendJson(res, 400, { error: 'Please enter at least one company or Sales Nav link.' });

        const targetTitles = (designations && designations.length > 0) ? designations : TitleIntelligence.DEFAULT_DESIGNATIONS;
        const candidates = [];
        const logs = [];

        logs.push(`🔍 Searching Apollo database for decision makers across ${companies.length} company/link(s)...`);

        for (const rawInput of companies) {
          const parsed = parseCompanyInput(rawInput);
          if (!parsed) continue;

          if (parsed.type === 'error') {
            logs.push(`\n⚠️ [${rawInput.slice(0, 60)}${rawInput.length > 60 ? '...' : ''}]:\n${parsed.message}`);
            continue;
          }

          const compName = parsed.name;
          const compDomain = parsed.domain;
          const targetSlug = parsed.slug || '';
          const displayLabel = compDomain ? `${compName} (${compDomain})` : compName;
          logs.push(`\nSearching decision makers for "${displayLabel}"...`);

          // Attempt exact organization resolution
          const resolvedOrg = await resolveOrganization(apiKey, compName, compDomain, targetSlug);
          if (resolvedOrg) {
            logs.push(`  🏢 Verified Organization: "${resolvedOrg.name}" (${resolvedOrg.primary_domain || 'ID: ' + resolvedOrg.id})`);
          }

          let rawPeople = [];
          try {
            rawPeople = await fetchCandidatesWithFallbacks(apiKey, compName, compDomain, targetTitles, logs, 100, targetSlug, resolvedOrg);
          } catch (err) {
            logs.push(`❌ Apollo Error: ${err.message}`);
            return sendJson(res, 200, { success: false, candidates: [], logs, error: err.message });
          }

          const companyCandidates = [];
          for (const p of rawPeople) {
            const evalRes = TitleIntelligence.evaluateTitle(p.title, targetTitles);
            if (evalRes.isNegative || !evalRes.isMatch) continue;

            let firstName = p.first_name || '';
            let lastName = p.last_name || '';
            let fullName = p.name || `${firstName} ${lastName}`.trim();

            // 1. If p.name has multiple words, split to get first & last names
            if ((!lastName || !firstName) && p.name) {
              const nameParts = p.name.trim().split(/\s+/);
              if (nameParts.length >= 2) {
                if (!firstName) firstName = nameParts[0];
                if (!lastName) lastName = nameParts.slice(1).join(' ');
              }
            }

            // 2. Check if obfuscated last name has actual last name
            if (!lastName && p.last_name_obfuscated && !p.last_name_obfuscated.includes('*') && p.last_name_obfuscated.length > 2) {
              lastName = p.last_name_obfuscated.replace(/\./g, '');
            }

            // 3. Check all potential LinkedIn URL properties
            const linkedinUrl = p.linkedin_url || p.sanitized_linkedin_url || p.linkedin_profile_url || p.social_url || '';
            if (!lastName && linkedinUrl) {
              const nameFromLinkedin = extractNameFromLinkedIn(linkedinUrl);
              if (nameFromLinkedin) {
                if (!firstName) firstName = nameFromLinkedin.firstName;
                lastName = nameFromLinkedin.lastName;
                fullName = nameFromLinkedin.fullName;
              }
            }

            if (!fullName) {
              fullName = `${firstName} ${lastName}`.trim() || firstName || 'Employee';
            }

            // 4. Capture email availability flags to protect credits
            const hasEmail = (p.has_email !== false) && (p.email_status !== 'unavailable');
            const emailStatus = p.email_status || (p.has_email === true ? 'available' : (p.has_email === false ? 'unavailable' : 'unknown'));

            companyCandidates.push({
              id: p.id,
              fullName: fullName,
              firstName: firstName,
              lastName: lastName,
              title: p.title || '',
              relevanceCategory: evalRes.category,
              relevanceScore: evalRes.score,
              isSmartMatch: evalRes.isMatch,
              companyName: p.organization?.name || resolvedOrg?.name || compName,
              linkedinLink: linkedinUrl,
              websiteLink: p.organization?.website_url || (p.organization?.primary_domain ? 'https://' + p.organization.primary_domain : ''),
              hasEmail: hasEmail,
              emailStatus: emailStatus,
              city: p.city || '',
              state: p.state || ''
            });
          }

          companyCandidates.sort((a, b) => b.relevanceScore - a.relevanceScore);
          candidates.push(...companyCandidates);

          if (companyCandidates.length > 0) {
            logs.push(`✓ Found ${companyCandidates.length} decision maker candidate(s) for "${compName}".`);
          } else if (rawPeople.length > 0) {
            const sampleTitles = rawPeople.slice(0, 4).map(p => `"${p.title || 'No Title'}"`).join(', ');
            logs.push(`ℹ️ Found ${rawPeople.length} employees for "${compName}" in Apollo, but none matched your buyer titles (Titles found: ${sampleTitles}).`);
          } else {
            logs.push(`⚠️ No candidate profiles found in Apollo for "${compName}".`);
          }

          await new Promise(r => setTimeout(r, 200));
        }

        sendJson(res, 200, {
          success: true,
          candidates,
          logs
        });
      } catch (err) {
        sendJson(res, 500, { error: err.message });
      }
    });
    return;
  }

  // 2. AUTOMATED END-TO-END PIPELINE: Search -> Match -> Verified Emails
  if (req.method === 'POST' && pathname === '/api/auto-enrich-buyers') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', async () => {
      try {
        const { apiKey, companies, designations, maxPerCompany = 5 } = JSON.parse(body);
        if (!apiKey) return sendJson(res, 400, { error: 'Apollo API Key required.' });
        if (!companies || companies.length === 0) return sendJson(res, 400, { error: 'No company links provided.' });

        const targetLimit = Math.min(500, Math.max(1, parseInt(maxPerCompany, 10) || 5));
        const targetTitles = (designations && designations.length > 0) ? designations : TitleIntelligence.DEFAULT_DESIGNATIONS;
        const enrichedResults = [];
        const logs = [];

        logs.push(`🚀 Lead Extraction Engine active: Max leads/company set to ${targetLimit}.`);

        for (const rawInput of companies) {
          const parsed = parseCompanyInput(rawInput);
          if (!parsed) continue;

          if (parsed.type === 'error') {
            logs.push(`\n⚠️ [${rawInput.slice(0, 60)}${rawInput.length > 60 ? '...' : ''}]:\n${parsed.message}`);
            continue;
          }

          const compName = parsed.name;
          const compDomain = parsed.domain;
          const targetSlug = parsed.slug || '';
          const displayLabel = compDomain ? `${compName} (${compDomain})` : compName;
          logs.push(`\n🔍 [${displayLabel}] Searching decision makers & buyers...`);

          // Attempt exact organization resolution
          const resolvedOrg = await resolveOrganization(apiKey, compName, compDomain, targetSlug);
          if (resolvedOrg) {
            logs.push(`  🏢 Verified Organization: "${resolvedOrg.name}" (${resolvedOrg.primary_domain || 'ID: ' + resolvedOrg.id})`);
          }

          let allPeople = [];
          try {
            allPeople = await fetchCandidatesWithFallbacks(apiKey, compName, compDomain, targetTitles, logs, targetLimit * 3, targetSlug, resolvedOrg);
          } catch (err) {
            logs.push(`❌ Apollo Error: ${err.message}`);
            return sendJson(res, 200, { success: false, results: [], logs, error: err.message });
          }

          if (allPeople.length === 0) {
            logs.push(`⚠️ No matching buyer or decision maker candidates found in Apollo for "${displayLabel}".`);
            continue;
          }

          // Evaluate and filter candidates using TitleIntelligence
          const evaluatedPeople = [];
          for (const p of allPeople) {
            const evalRes = TitleIntelligence.evaluateTitle(p.title, targetTitles);
            if (evalRes.isNegative || !evalRes.isMatch) continue;
            evaluatedPeople.push({ person: p, evalRes });
          }

          evaluatedPeople.sort((a, b) => b.evalRes.score - a.evalRes.score);

          if (evaluatedPeople.length === 0) {
            const sampleTitles = allPeople.slice(0, 4).map(p => `"${p.title || 'No Title'}"`).join(', ');
            logs.push(`ℹ️ Found ${allPeople.length} employees at "${compName}" in Apollo, but none matched your target titles (Sample titles found: ${sampleTitles}).`);
            continue;
          }

          logs.push(`✓ Found ${evaluatedPeople.length} qualified decision makers for "${compName}". Unlocking verified emails (target max: ${targetLimit})...`);

          let unlockedForCompany = 0;

          // Unlock candidates one by one until targetLimit verified emails are obtained
          for (const item of evaluatedPeople) {
            if (unlockedForCompany >= targetLimit) break;
            const person = item.person;

            const matchPayload = {
              id: person.id,
              first_name: person.first_name,
              last_name: person.last_name,
              reveal_personal_emails: true // Ensure direct verified emails are unlocked
            };
            if (person.organization?.id) {
              matchPayload.organization_id = person.organization.id;
            } else if (resolvedOrg && resolvedOrg.id) {
              matchPayload.organization_id = resolvedOrg.id;
            } else {
              if (person.organization?.name || compName) matchPayload.organization_name = person.organization?.name || compName;
              if (resolvedOrg?.domain || compDomain) matchPayload.organization_domain = resolvedOrg?.domain || compDomain;
            }
            if (person.linkedin_url) {
              matchPayload.linkedin_url = person.linkedin_url;
            }

            const matchResp = await apolloRequest('https://api.apollo.io/v1/people/match', 'POST', {
              'Content-Type': 'application/json',
              'Cache-Control': 'no-cache',
              'X-Api-Key': apiKey
            }, matchPayload);

            if (matchResp.status === 200 && matchResp.body && matchResp.body.person) {
              const p = matchResp.body.person;
              const verifiedEmail = p.email || (Array.isArray(p.personal_emails) && p.personal_emails[0]) || null;
              if (verifiedEmail) {
                enrichedResults.push({
                  companyName: p.organization?.name || person.organization?.name || resolvedOrg?.name || compName,
                  firstName: p.first_name || person.first_name || '',
                  lastName: p.last_name || person.last_name || '',
                  designation: p.title || person.title || '',
                  email: verifiedEmail,
                  relevanceCategory: item.evalRes.category,
                  linkedinLink: p.linkedin_url || person.linkedin_url || '',
                  websiteLink: p.organization?.website_url || (p.organization?.primary_domain ? 'https://' + p.organization.primary_domain : '')
                });
                unlockedForCompany++;
                logs.push(`  ✓ [${unlockedForCompany}/${targetLimit}] Unlocked ${p.first_name} ${p.last_name} (${p.title}): ${verifiedEmail}`);
              } else {
                logs.push(`  - [0 Credits] ${person.first_name} ${person.last_name} (${person.title}): No email on file in Apollo, skipped.`);
              }
            } else if (matchResp.status === 401 || matchResp.status === 403) {
              const errMsg = matchResp.body?.message || matchResp.body?.error || `Apollo API access denied for unlocking (HTTP ${matchResp.status}).`;
              logs.push(`  ❌ Apollo Unlock Error: ${errMsg}`);
              break;
            } else {
              const errMsg = matchResp.body?.message || matchResp.body?.error || `HTTP ${matchResp.status}`;
              logs.push(`  ⚠️ Match lookup notice for ${person.first_name} ${person.last_name}: ${errMsg}`);
            }

            await new Promise(r => setTimeout(r, 250));
          }

          if (unlockedForCompany === 0) {
            logs.push(`  ⚠️ No verified emails were available in Apollo for candidates at "${compName}".`);
          } else {
            logs.push(`  ✨ Successfully enriched ${unlockedForCompany} verified buyer lead(s) for "${compName}".`);
          }
        }

        sendJson(res, 200, {
          success: true,
          results: enrichedResults,
          logs: logs
        });
      } catch (err) {
        sendJson(res, 500, { error: err.message });
      }
    });
    return;
  }

  // 3. UNLOCK SINGLE CANDIDATE
  if (req.method === 'POST' && pathname === '/api/unlock-candidate') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', async () => {
      try {
        const { apiKey, id, firstName, lastName, companyName, title, linkedinLink, websiteLink, hasEmail } = JSON.parse(body);
        if (!apiKey) return sendJson(res, 400, { error: 'API Key required.' });

        // Credit Protection: If Apollo free search already verified this contact has NO email on file,
        // block unlock immediately to prevent burning credits on empty profiles!
        if (hasEmail === false) {
          return sendJson(res, 200, {
            success: false,
            noEmail: true,
            message: 'Apollo database confirms no email is available on file for this candidate. Unlock blocked to protect your credits (0 credits consumed).'
          });
        }

        let domain = '';
        if (websiteLink) {
          try {
            const urlObj = new URL(websiteLink.startsWith('http') ? websiteLink : 'https://' + websiteLink);
            domain = urlObj.hostname.replace(/^www\./, '');
          } catch (_) {}
        }

        let personFound = null;

        // Step 1: If Apollo person ID is provided, query directly with { id, reveal_personal_emails: true }
        if (id) {
          const idResp = await apolloRequest('https://api.apollo.io/v1/people/match', 'POST', {
            'Content-Type': 'application/json',
            'Cache-Control': 'no-cache',
            'X-Api-Key': apiKey
          }, {
            id: id,
            reveal_personal_emails: true
          });

          if (idResp.status === 200 && idResp.body && idResp.body.person) {
            personFound = idResp.body.person;
          } else if (idResp.status === 401 || idResp.status === 403) {
            const errMsg = idResp.body?.message || idResp.body?.error || `Apollo API access denied (HTTP ${idResp.status}). Free Apollo plan accounts do not permit API access.`;
            return sendJson(res, 200, { success: false, error: errMsg, message: errMsg });
          }
        }

        // Step 2: ONLY fallback to match by name/domain IF person was completely NOT found by ID
        // (Do NOT make a second call if person was already matched by ID - that would double-bill credits!)
        if (!personFound) {
          const matchPayload = {
            reveal_personal_emails: true
          };
          if (firstName) matchPayload.first_name = firstName;
          if (lastName) matchPayload.last_name = lastName;
          if (companyName) matchPayload.organization_name = companyName;
          if (domain) matchPayload.domain = domain;
          if (linkedinLink && linkedinLink.includes('linkedin.com/in/')) {
            matchPayload.linkedin_url = linkedinLink;
          }

          if (matchPayload.first_name || matchPayload.last_name || matchPayload.linkedin_url) {
            const matchResp = await apolloRequest('https://api.apollo.io/v1/people/match', 'POST', {
              'Content-Type': 'application/json',
              'Cache-Control': 'no-cache',
              'X-Api-Key': apiKey
            }, matchPayload);

            if (matchResp.status === 200 && matchResp.body && matchResp.body.person) {
              personFound = matchResp.body.person;
            } else if (matchResp.status === 401 || matchResp.status === 403) {
              const errMsg = matchResp.body?.message || matchResp.body?.error || `Apollo API access denied (HTTP ${matchResp.status}). Free Apollo plan accounts do not permit API access.`;
              return sendJson(res, 200, { success: false, error: errMsg, message: errMsg });
            } else if (matchResp.status >= 400 && !personFound) {
              const errMsg = matchResp.body?.message || matchResp.body?.error || `Apollo API returned HTTP ${matchResp.status}`;
              return sendJson(res, 200, { success: false, error: errMsg, message: errMsg });
            }
          }
        }

        if (personFound) {
          const finalEmail = personFound.email || (Array.isArray(personFound.personal_emails) && personFound.personal_emails[0]) || null;
          if (finalEmail) {
            return sendJson(res, 200, {
              success: true,
              lead: {
                companyName: personFound.organization?.name || companyName,
                firstName: personFound.first_name || firstName,
                lastName: personFound.last_name || lastName,
                designation: personFound.title || title || '',
                email: finalEmail,
                linkedinLink: personFound.linkedin_url || linkedinLink || '',
                websiteLink: personFound.organization?.website_url || (personFound.organization?.primary_domain ? 'https://' + personFound.organization.primary_domain : websiteLink || '')
              }
            });
          }
        }

        return sendJson(res, 200, {
          success: false,
          noEmail: true,
          message: 'No verified email found in Apollo database for this candidate (0 credits consumed).'
        });
      } catch (err) {
        sendJson(res, 500, { error: err.message });
      }
    });
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Not Found');
});

server.listen(PORT, () => {
  console.log(`\n======================================================`);
  console.log(`⚡ LeadPulse Studio - LinkedIn Data Scraper & Enricher`);
  console.log(`🌐 Web App running at: http://localhost:${PORT}`);
  console.log(`======================================================\n`);
});
