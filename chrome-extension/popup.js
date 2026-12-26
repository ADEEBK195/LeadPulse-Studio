document.addEventListener('DOMContentLoaded', async () => {
  const apiKeyInput = document.getElementById('apiKey');
  const filterTitlesInput = document.getElementById('filterTitles');
  const saveBtn = document.getElementById('saveBtn');
  const testBtn = document.getElementById('testBtn');
  const statusMessage = document.getElementById('statusMessage');

  // Load existing settings
  const stored = await chrome.storage.local.get(['apiKey', 'filterTitles']);
  if (stored.apiKey) apiKeyInput.value = stored.apiKey;
  if (stored.filterTitles) filterTitlesInput.value = stored.filterTitles;

  function showStatus(text, isError = false) {
    statusMessage.textContent = text;
    statusMessage.className = isError ? 'status-error' : 'status-success';
    statusMessage.style.display = 'block';
    setTimeout(() => {
      // Keep error visible longer
      if (!isError) {
        statusMessage.style.display = 'none';
      }
    }, 4000);
  }

  saveBtn.addEventListener('click', async () => {
    const key = apiKeyInput.value.trim();
    const titles = filterTitlesInput.value.trim();

    if (!key) {
      showStatus('Please enter your Apollo API Key.', true);
      return;
    }

    await chrome.storage.local.set({
      apiKey: key,
      filterTitles: titles
    });

    showStatus('Settings saved successfully!');
  });

  testBtn.addEventListener('click', async () => {
    const key = apiKeyInput.value.trim();
    if (!key) {
      showStatus('Please enter an API Key to test.', true);
      return;
    }

    testBtn.textContent = 'Testing...';
    testBtn.disabled = true;

    try {
      chrome.runtime.sendMessage({ action: 'test_api_key', apiKey: key }, (response) => {
        testBtn.textContent = 'Test Key';
        testBtn.disabled = false;

        if (response && response.success) {
          showStatus(response.message || 'API Key is verified and valid!');
        } else {
          showStatus(response?.error || 'Validation failed. Check your API Key.', true);
        }
      });
    } catch (err) {
      testBtn.textContent = 'Test Key';
      testBtn.disabled = false;
      showStatus('Error communicating with service worker: ' + err.message, true);
    }
  });
});
