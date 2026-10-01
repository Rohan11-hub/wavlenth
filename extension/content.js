// Inject a script into the host page so Wavlenth knows the extension is installed
const script = document.createElement('script');
script.textContent = `window.WAVLENTH_EXTENSION_INSTALLED = true;`;
(document.head || document.documentElement).appendChild(script);
script.remove();

// Listen for play events from Wavlenth
window.addEventListener('wavlenth-play', (event) => {
  const detail = event.detail;
  if (!detail) return;

  // Save to Chrome extension local storage
  chrome.storage.local.set({
    wavlenthState: detail
  });

  // Tell background script to open the side panel
  chrome.runtime.sendMessage({ action: 'OPEN_SIDE_PANEL' });
});
