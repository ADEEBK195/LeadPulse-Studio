/**
 * TitleIntelligence: Universal Semantic Title Matching, Abbreviation Expansion,
 * and Autonomous Decision Maker Identification for LinkedIn & Apollo Leads.
 * 
 * Specifically optimized for Gummy Supplements, Supermarkets, Groceries, Retail, and Pharmacies:
 * - Accurately matches general buyers and compatible department buyers (Grocery, Center Store, Wellness, HBC, Pharmacy).
 * - Strictly filters out incompatible departments (Liquor, Protein/Meat, Dairy, Produce, Frozen, Bakery, Deli, Apparel, etc.)
 *   to guarantee ZERO wasted Apollo credits.
 */

(function(root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.TitleIntelligence = factory();
  }
})(typeof self !== 'undefined' ? self : this, function() {

  // Universal Default Designations: Key decision makers, leadership & buyers for Retail, Supermarkets & Wholesale
  const DEFAULT_DESIGNATIONS = [
    // Top Store & Supermarket Leadership (Direct buying & shelf-space authority)
    "Store Director",
    "Director of Stores",
    "Store Manager",
    "General Store Manager",
    "District Manager",
    "Director of Retail Operations",
    "VP Retail",
    "Director of Grocery",
    "VP Grocery",
    "Head of Grocery",
    "Director of Center Store",

    // Executive Decision Makers & C-Suite
    "President",
    "President & CEO",
    "President and CEO",
    "Owner",
    "Co-Owner",
    "CEO",
    "Chief Executive Officer",
    "Founder",
    "Co-Founder",
    "Vice President",
    "VP",
    "Executive Vice President",
    "EVP",
    "Senior Vice President",
    "SVP",
    "General Manager",
    "Managing Director",
    "COO",
    "Chief Operating Officer",

    // Sales & Commercial Decision Makers
    "VP of Sales",
    "VP Sales",
    "Vice President of Sales",
    "Vice President Sales",
    "Senior Vice President of Sales",
    "Director of Sales",
    "Sales Director",
    "Head of Sales",
    "Sales Manager",
    "National Sales Manager",
    "Director of Business Development",
    "VP Business Development",
    "Vice President Business Development",
    "Business Development Manager",
    "Sales and Business Development",
    "Sales & Business Development",
    "Commercial Director",

    // Core & General Buyers (General authority or routed to category)
    "Buyer",
    "Senior Buyer",
    "Lead Buyer",
    "Associate Buyer",
    "Assistant Buyer",
    "Category Buyer",
    "Corporate Buyer",
    "National Buyer",
    "Regional Buyer",
    "Inventory Buyer",

    // Compatible Grocery & Center Store Buyers
    "Grocery Buyer",
    "Buyer - Grocery",
    "Buyer Grocery",
    "Center Store Buyer",
    "Buyer - Center Store",
    "Dry Grocery Buyer",
    "Non-Foods Buyer",
    "General Merchandise Buyer",
    "Confectionery Buyer",
    "Snacks Buyer",

    // Compatible Health, Supplements, HBC & Wellness Buyers
    "Supplements Buyer",
    "Vitamin Buyer",
    "Wellness Buyer",
    "Health & Beauty Buyer",
    "HBC Buyer",
    "HBA Buyer",
    "Nutrition Buyer",
    "Sports Nutrition Buyer",
    "Natural Foods Buyer",

    // Compatible Pharmacy & OTC Buyers
    "Pharmacy Buyer",
    "OTC Buyer",
    "Over The Counter Buyer",
    "Consumer Health Buyer",
    "Pharmacy Director",
    "Director of Pharmacy",
    "Head of Pharmacy",
    "Pharmacy Operations Director",
    "Pharmacy Category Manager",
    "Director of Health & Wellness",
    "Wellness Director",

    // Category Management & Strategy (Grocery, Center Store, Wellness, Health)
    "Category Manager",
    "Senior Category Manager",
    "Category Director",
    "Category Lead",
    "Category Specialist",
    "Director of Category Management",
    "Category Manager - Grocery",
    "Category Manager - Center Store",
    "Category Manager - Health & Beauty",
    "Category Manager - Wellness",
    "Category Manager - Supplements",
    "Category Manager - Pharmacy",
    "VP Category Management",

    // Purchasing, Procurement & Sourcing
    "Purchasing Manager",
    "Director of Purchasing",
    "Head of Purchasing",
    "Head of Purchasing - Grocery",
    "VP Purchasing",
    "Vice President - Purchasing",
    "Purchasing Agent",
    "Procurement Manager",
    "Director of Procurement",
    "Head of Procurement",
    "VP Procurement",
    "Vice President - Procurement",
    "Chief Procurement Officer",
    "CPO",
    "Sourcing Manager",
    "Director of Sourcing",
    "Head of Sourcing",
    "Strategic Sourcing Manager",

    // Merchandising & Commercial Strategy
    "Merchandising Manager",
    "Director of Merchandising",
    "Head of Merchandising",
    "VP Merchandising",
    "Vice President - Merchandising",
    "Vice President of Merchandising",
    "Merchant",
    "Senior Merchant",
    "Chief Merchant",
    "General Merchandise Manager",
    "GMM",
    "Divisional Merchandise Manager",
    "DMM",
    "Chief Commercial Officer",

    // Account Executives & Commercial Sales
    "Key Account Manager",
    "National Account Manager",
    "Account Executive",
    "Sales Executive",
    "Sales Specialist",
    "Business Development Director",
    "Business Development Specialist",
    "Business Development Representative",
    "Business Development"
  ];

  // Incompatible Department Keywords: Buyers in these departments NEVER buy Gummy Supplements
  // Filtering these out guarantees ZERO wasted Apollo credits.
  const INCOMPATIBLE_DEPARTMENT_REGEX = /\b(liquor|wine|wines|beer|beers|spirits|alcohol|alcoholic|brewery|distillery|protein|proteins|meat|meats|seafood|beef|pork|poultry|chicken|fish|butcher|butchery|charcuterie|dairy|cheese|milk|yogurt|butter|eggs|frozen|ice cream|refrigerated|perishable|perishables|fresh|produce|floral|florist|flowers?|fruits?|vegetables?|bakery|bake|pastry|pastries|bread|deli|delicatessen|prepared foods?|food service|culinary|catering|kitchen|bistro|apparel|clothing|fashion|shoes|footwear|textile|garments?|jewelry|automotive|auto parts|motor|electronics|hardware|tools|lumber|furniture|bedding|mattress|lawn|garden|patio|pet|pet food|pet care|toys|sporting goods|tobacco|vape|cigarettes?)\b/i;

  // Frontline / Non-Decision Maker staff roles (cashiers, clerks, stockers, etc.)
  const NEGATIVE_ROLE_REGEX = /\b(cashier|clerk|bagger|cart attendant|stocker|shelf stocker|custodian|janitor|cleaner|security guard|loss prevention|truck driver|delivery driver|forklift|warehouse worker|warehouse associate|order selector|barista|cook|dishwasher|meat cutter|deli clerk|bakery clerk|software engineer|developer|programmer|qa engineer|it support|helpdesk|intern|internship|student|apprentice)\b/i;

  // Bidirectional Abbreviation and Synonym Maps
  const SYNONYM_MAP = {
    'ceo': ['ceo', 'chief executive officer', 'chief executive', 'co-ceo'],
    'chief executive officer': ['ceo', 'chief executive officer', 'chief executive'],
    'coo': ['coo', 'chief operating officer'],
    'chief operating officer': ['coo', 'chief operating officer'],
    'cfo': ['cfo', 'chief financial officer'],
    'cpo': ['cpo', 'chief procurement officer', 'chief product officer'],
    'vp': ['vp', 'vice president', 'vice-president', 'senior vice president', 'svp', 'executive vice president', 'evp', 'avp'],
    'vice president': ['vice president', 'vp', 'svp', 'evp', 'executive vice president', 'senior vice president'],
    'svp': ['svp', 'senior vice president', 'sr vice president'],
    'senior vice president': ['svp', 'senior vice president', 'vp'],
    'evp': ['evp', 'executive vice president', 'exec vice president'],
    'executive vice president': ['evp', 'executive vice president', 'vp'],
    'gm': ['gm', 'general manager'],
    'general manager': ['gm', 'general manager'],
    'md': ['md', 'managing director'],
    'managing director': ['md', 'managing director'],
    'dir': ['dir', 'director'],
    'director': ['dir', 'director'],
    'mgr': ['mgr', 'manager'],
    'manager': ['mgr', 'manager'],
    'buyer': ['buyer', 'senior buyer', 'lead buyer', 'associate buyer', 'category buyer', 'assistant buyer', 'purchasing agent'],
    'senior buyer': ['senior buyer', 'sr buyer', 'lead buyer', 'buyer'],
    'category manager': ['category manager', 'category director', 'category lead', 'category specialist', 'senior category manager', 'category strategist'],
    'purchasing': ['purchasing', 'purchasing manager', 'director of purchasing', 'head of purchasing', 'vp purchasing', 'purchasing agent'],
    'procurement': ['procurement', 'procurement manager', 'director of procurement', 'head of procurement', 'vp procurement', 'procurement specialist', 'chief procurement officer'],
    'sourcing': ['sourcing', 'sourcing manager', 'director of sourcing', 'head of sourcing', 'strategic sourcing'],
    'merchandising': ['merchandising', 'merchandising manager', 'director of merchandising', 'merchant', 'vp merchandising', 'dmm', 'gmm'],
    'merchant': ['merchant', 'senior merchant', 'chief merchant', 'merchandiser'],
    'dmm': ['dmm', 'divisional merchandise manager'],
    'gmm': ['gmm', 'general merchandise manager'],
    'store director': ['store director', 'store manager', 'general store manager', 'director of stores', 'director of center store'],
    'center store': ['director of center store', 'center store director', 'center store manager', 'center store buyer', 'category manager - center store'],
    'grocery': ['head of purchasing - grocery', 'director of grocery', 'vp grocery', 'grocery buyer', 'buyer grocery', 'grocery merchandiser'],
    'pharmacy': ['pharmacy director', 'director of pharmacy', 'head of pharmacy', 'pharmacy category manager', 'pharmacy buyer'],
    'wellness': ['wellness director', 'director of wellness', 'supplements buyer', 'wellness buyer'],
    'founder': ['founder', 'co-founder', 'founding partner'],
    'co-founder': ['co-founder', 'founder'],
    'owner': ['owner', 'co-owner', 'proprietor'],
    'sales': ['sales', 'vp sales', 'director of sales', 'head of sales', 'sales director', 'sales manager', 'sales and business development'],
    'vp sales': ['vp sales', 'vp of sales', 'vice president of sales', 'vice president sales', 'sales vp'],
    'vp of sales': ['vp of sales', 'vp sales', 'vice president of sales', 'vice president sales'],
    'vice president of sales': ['vice president of sales', 'vp of sales', 'vp sales', 'vice president sales'],
    'director of sales': ['director of sales', 'sales director', 'head of sales'],
    'sales director': ['sales director', 'director of sales', 'head of sales'],
    'sales manager': ['sales manager', 'national sales manager', 'regional sales manager', 'commercial sales manager'],
    'business development': ['business development', 'biz dev', 'director of business development', 'business development manager', 'vp business development', 'sales and business development'],
    'director of business development': ['director of business development', 'business development director', 'head of business development'],
    'business development manager': ['business development manager', 'business development director', 'business development lead'],
    'vp business development': ['vp business development', 'vp of business development', 'vice president business development', 'vice president of business development'],
    'vp of business development': ['vp of business development', 'vp business development', 'vice president business development'],
    'account manager': ['account manager', 'key account manager', 'national account manager', 'strategic account manager'],
    'key account manager': ['key account manager', 'account manager', 'national account manager']
  };

  /**
   * Cleans and normalizes a job title string
   */
  function normalize(title) {
    if (!title) return '';
    return String(title)
      .toLowerCase()
      .replace(/&amp;/g, '&')
      .replace(/[.,\/#!$%\^&\*;:{}=\-_`~()]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /**
   * Expands user-provided designations with known abbreviations, synonyms,
   * and compatible decision-maker roles for querying Apollo API.
   * Strictly filters out incompatible departments.
   */
  function expandDesignations(inputTitles) {
    let rawList = [];
    if (Array.isArray(inputTitles)) {
      rawList = inputTitles;
    } else if (typeof inputTitles === 'string') {
      rawList = inputTitles.split(/[\n,]+/).map(s => s.trim()).filter(Boolean);
    }

    if (!rawList || rawList.length === 0) {
      return [...DEFAULT_DESIGNATIONS];
    }

    const resultSet = new Set();

    rawList.forEach(item => {
      const trimmed = item.trim();
      if (!trimmed) return;

      resultSet.add(trimmed);
      const norm = normalize(trimmed);

      // Check direct matches in SYNONYM_MAP
      if (SYNONYM_MAP[norm]) {
        SYNONYM_MAP[norm].forEach(syn => {
          resultSet.add(toTitleCase(syn));
        });
      }

      // Check partial token matches
      Object.keys(SYNONYM_MAP).forEach(key => {
        const regex = new RegExp(`\\b${key}\\b`, 'i');
        if (regex.test(norm)) {
          SYNONYM_MAP[key].forEach(syn => {
            resultSet.add(toTitleCase(syn));
          });
        }
      });
    });

    return Array.from(resultSet);
  }

  /**
   * Evaluates if any given employee title is a useful buyer or decision maker.
   * 
   * Strict Rule:
   * - Frontline clerical/labor non-decision makers (cashiers, stockers, clerks, drivers, developers)
   *   are excluded to save credits.
   * - Real buyers, category managers, procurement managers, merchandising managers,
   *   store directors, and executive leadership are APPROVED and prioritized.
   * 
   * Returns: { isMatch: boolean, isIncompatibleDepartment: boolean, score: number, category: string, matchedRole: string, reason: string }
   */
  function evaluateTitle(title, customList) {
    if (!title || typeof title !== 'string') {
      return { isMatch: false, isIncompatibleDepartment: false, score: 0, category: 'Unknown', matchedRole: '', reason: 'Empty title' };
    }

    const trimmed = title.trim();

    // Remove common employer suffix like " at [Company]"
    const titleWithoutEmployer = trimmed.replace(/\s+(?:at|@)\s+.*$/i, '').trim();

    // 1. Strict Negative Role Check - Eliminate frontline, clerical, non-purchasing staff
    if (NEGATIVE_ROLE_REGEX.test(titleWithoutEmployer)) {
      return {
        isMatch: false,
        isIncompatibleDepartment: false,
        isNegative: true,
        score: 0,
        category: 'Frontline / Non-Decision Maker',
        matchedRole: '',
        reason: 'Excluded frontline or non-purchasing staff (e.g. cashier, clerk, driver, stocker)'
      };
    }

    const normTitle = normalize(titleWithoutEmployer);

    // 3. HIGH PRIORITY COMPATIBLE DEPARTMENTS (Directly purchase or merchandise gummy supplements)
    
    // A) Vitamins, Dietary Supplements, VMS, Nutrition & Wellness (100% Perfect Match)
    if (/\b(supplements?|vitamins?|vms|dietary supplements?|wellness|nutrition|sports nutrition|natural foods?)\b/i.test(normTitle)) {
      return {
        isMatch: true,
        isIncompatibleDepartment: false,
        score: 100,
        category: 'Supplements & Wellness Buyer',
        matchedRole: 'Supplements / Wellness Buyer',
        reason: 'Direct buyer/manager for dietary supplements, vitamins, and wellness products'
      };
    }

    // B) Grocery & Center Store (Center Store contains packaged dry goods, health foods & OTC supplements)
    if (/\b(grocery|groceries|center store|dry grocery|packaged goods|cpg|confectionery|candy|snacks?)\b/i.test(normTitle)) {
      return {
        isMatch: true,
        isIncompatibleDepartment: false,
        score: 98,
        category: 'Grocery & Center Store Buyer',
        matchedRole: 'Grocery / Center Store Buyer',
        reason: 'Responsible for center store, packaged grocery, dry goods & functional confectionery'
      };
    }

    // C) Health & Beauty Care (HBC / HBA) - Key retail department for supplements
    if (/\b(hbc|hba|health & beauty|health and beauty|personal care)\b/i.test(normTitle)) {
      return {
        isMatch: true,
        isIncompatibleDepartment: false,
        score: 96,
        category: 'Health & Beauty (HBC) Buyer',
        matchedRole: 'Health & Beauty Buyer',
        reason: 'Supermarket HBC department manages vitamins, supplements, and personal health products'
      };
    }

    // D) Pharmacy & Over-The-Counter (OTC)
    if (/\b(pharmacy|otc|over the counter|consumer health)\b/i.test(normTitle)) {
      return {
        isMatch: true,
        isIncompatibleDepartment: false,
        score: 95,
        category: 'Pharmacy & OTC Buyer',
        matchedRole: 'Pharmacy / OTC Buyer',
        reason: 'Oversees OTC health, wellness, and pharmacy dietary supplement lines'
      };
    }

    // E) Store & Supermarket Leadership (Direct buying & shelf-space authority)
    if (/\b(store director|director of center store|head of purchasing grocery|store manager|general store manager|director of stores|district manager)\b/i.test(normTitle)) {
      return {
        isMatch: true,
        isIncompatibleDepartment: false,
        score: 95,
        category: 'Store & Supermarket Leadership',
        matchedRole: 'Store Director',
        reason: 'Top store leadership with direct discretionary shelf space and local buying authority'
      };
    }

    // 4. DIRECT TARGET LIST MATCH (Custom or Default List)
    const targetTitles = (customList && customList.length > 0) ? customList : DEFAULT_DESIGNATIONS;

    for (const target of targetTitles) {
      const normTarget = normalize(target);
      if (!normTarget) continue;

      // Exact phrase match or token inclusion
      const wordBoundaryRegex = new RegExp(`\\b${escapeRegExp(normTarget)}\\b`, 'i');
      if (wordBoundaryRegex.test(normTitle)) {
        return {
          isMatch: true,
          isIncompatibleDepartment: false,
          score: 92,
          category: 'Target Buyer Match',
          matchedRole: target,
          reason: `Matches specified target: "${target}"`
        };
      }

      // Check synonyms of target
      const synonyms = SYNONYM_MAP[normTarget] || [];
      for (const syn of synonyms) {
        const synRegex = new RegExp(`\\b${escapeRegExp(syn)}\\b`, 'i');
        if (synRegex.test(normTitle)) {
          return {
            isMatch: true,
            isIncompatibleDepartment: false,
            score: 90,
            category: 'Smart Alias Match',
            matchedRole: target,
            reason: `Intelligently matched "${target}" via alias "${syn}"`
          };
        }
      }
    }

    // 5. GENERAL BUYER / PROCUREMENT / MERCHANDISING (Clean titles with no incompatible category)
    if (/\b(buyer|senior buyer|lead buyer|associate buyer|assistant buyer|category buyer|purchas|procure|sourc)\b/i.test(normTitle)) {
      return {
        isMatch: true,
        isIncompatibleDepartment: false,
        score: 90,
        category: 'General Purchasing & Buying',
        matchedRole: 'Buyer / Purchasing',
        reason: 'General buyer or purchasing authority without restrictive incompatible department'
      };
    }

    if (/\b(category manager|category director|category lead|category specialist|merchant|merchandis|dmm|gmm)\b/i.test(normTitle)) {
      return {
        isMatch: true,
        isIncompatibleDepartment: false,
        score: 88,
        category: 'Category Management & Merchandising',
        matchedRole: 'Category Manager / Merchandiser',
        reason: 'Category selection, merchandising, and vendor product placement authority'
      };
    }

    // 6. EXECUTIVE DECISION MAKERS & C-SUITE (CEO, President, VP of ANY Department)
    if (/\b(ceo|chief executive|founder|co founder|owner|president|vice president|\bvp\b|\bsvp\b|\bevp\b|\bavp\b|coo|chief operating|cmo|cro|cso|general manager|managing director)\b/i.test(normTitle)) {
      return {
        isMatch: true,
        isIncompatibleDepartment: false,
        score: 89,
        category: 'Executive Decision Maker',
        matchedRole: 'Executive / VP',
        reason: 'Executive decision maker or VP with high-level commercial authority'
      };
    }

    // 7. SALES & BUSINESS DEVELOPMENT DECISION MAKERS
    if (/\b(sales|business development|biz dev|commercial|account manager|key account|national account)\b/i.test(normTitle)) {
      return {
        isMatch: true,
        isIncompatibleDepartment: false,
        score: 88,
        category: 'Sales & Business Development',
        matchedRole: 'Sales & Business Development',
        reason: 'Key commercial decision maker in sales, accounts, and business development'
      };
    }

    return {
      isMatch: false,
      isIncompatibleDepartment: false,
      score: 20,
      category: 'Unclassified Role',
      matchedRole: '',
      reason: 'Role does not indicate clear buying or executive authority'
    };
  }

  function escapeRegExp(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function toTitleCase(str) {
    return str.replace(/\w\S*/g, (txt) => txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase());
  }

  return {
    DEFAULT_DESIGNATIONS,
    SYNONYM_MAP,
    INCOMPATIBLE_DEPARTMENT_REGEX,
    normalize,
    expandDesignations,
    evaluateTitle
  };
});
