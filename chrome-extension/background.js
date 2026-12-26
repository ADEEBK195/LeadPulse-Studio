// Service worker for Apollo API communication & background tasks

chrome.runtime.onInstalled.addListener(() => {
  console.log('LinkedIn Sales Nav to Apollo Lead Enricher installed.');
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'test_api_key') {
    (async () => {
      try {
        const apiKey = message.apiKey;
        if (!apiKey) {
          sendResponse({ success: false, error: 'API key is required.' });
          return;
        }

        // Test with a quick query
        const res = await fetch('https://api.apollo.io/v1/auth/health', {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            'X-Api-Key': apiKey
          }
        });

        if (res.ok) {
          sendResponse({ success: true, message: 'API key is valid!' });
        } else {
          // If auth/health is not available, try a minimal match test
          const testRes = await fetch('https://api.apollo.io/v1/people/match', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Api-Key': apiKey
            },
            body: JSON.stringify({
              first_name: 'Test',
              last_name: 'User',
              organization_name: 'Google'
            })
          });

          if (testRes.status === 401 || testRes.status === 403) {
            sendResponse({ success: false, error: 'Invalid Apollo API Key (Unauthorized).' });
          } else {
            sendResponse({ success: true, message: 'API Key authenticated successfully!' });
          }
        }
      } catch (err) {
        sendResponse({ success: false, error: err.message || 'Connection error' });
      }
    })();
    return true; // Keep channel open
  }

  if (message.action === 'match_person') {
    (async () => {
      try {
        const { apiKey } = await chrome.storage.local.get('apiKey');
        if (!apiKey) {
          sendResponse({
            success: false,
            error: 'Apollo API Key not set. Click the extension icon to add your API Key.'
          });
          return;
        }

        const payload = {
          first_name: message.data.first_name,
          last_name: message.data.last_name,
          organization_name: message.data.organization_name,
          reveal_personal_emails: true
        };

        if (message.data.domain) {
          payload.organization_domain = message.data.domain;
        }

        const res = await fetch('https://api.apollo.io/v1/people/match', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Cache-Control': 'no-cache',
            'X-Api-Key': apiKey
          },
          body: JSON.stringify(payload)
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          sendResponse({
            success: false,
            error: errData.message || `Apollo API error: HTTP ${res.status}`
          });
          return;
        }

        const json = await res.json();
        const person = json.person || null;
        if (person && !person.email && Array.isArray(person.personal_emails) && person.personal_emails.length > 0) {
          person.email = person.personal_emails[0];
        }

        sendResponse({
          success: true,
          person: person
        });
      } catch (err) {
        sendResponse({ success: false, error: err.message });
      }
    })();
    return true;
  }

  if (message.action === 'search_people_by_company') {
    (async () => {
      try {
        const { apiKey } = await chrome.storage.local.get('apiKey');
        if (!apiKey) {
          sendResponse({ success: false, error: 'Apollo API Key not set.' });
          return;
        }

        const company = message.company;
        const titles = message.titles || [];

        const cleanTitles = Array.isArray(titles) ? titles.slice(0, 25).map(t => t.trim()).filter(Boolean) : [];
        const payload = {
          page: 1,
          per_page: 25
        };
        if (company) {
          payload.q_organization_name = company;
        }
        if (cleanTitles.length > 0) {
          payload.person_titles = cleanTitles;
        }

        const res = await fetch('https://api.apollo.io/api/v1/mixed_people/api_search', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Cache-Control': 'no-cache',
            'X-Api-Key': apiKey
          },
          body: JSON.stringify(payload)
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          sendResponse({ success: false, error: errData.message || `HTTP ${res.status}` });
          return;
        }

        const json = await res.json();
        sendResponse({ success: true, data: json });
      } catch (err) {
        sendResponse({ success: false, error: err.message });
      }
    })();
    return true;
  }
});
