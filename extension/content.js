// Inject a script into the host page so Wavelength knows the extension is installed
const script = document.createElement('script');
script.textContent = `window.WAVELENGTH_EXTENSION_INSTALLED = true;`;
(document.head || document.documentElement).appendChild(script);
script.remove();

// Listen for play events from Wavelength
window.addEventListener('wavelength-play', (event) => {
  const detail = event.detail;
  if (!detail) return;

  // Save to Chrome extension local storage
  chrome.storage.local.set({
    wavelengthState: detail
  });

  // Tell background script to open the side panel
  chrome.runtime.sendMessage({ action: 'OPEN_SIDE_PANEL' });
});
