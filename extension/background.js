chrome.sidePanel
  .setPanelBehavior({ openPanelOnActionClick: true })
  .catch((error) => console.error(error));

// Listen for messages from content script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'OPEN_SIDE_PANEL' && sender.tab) {
    chrome.sidePanel.open({ tabId: sender.tab.id })
      .catch((error) => console.error('Failed to open side panel:', error));
  }
});
