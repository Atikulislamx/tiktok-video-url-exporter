// Receives the finished PDF from the content script and downloads it
// through Chrome's downloads API, which is more reliable than a page click.
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || message.type !== "ttve-download-pdf") return;
  const dataUrl = "data:application/pdf;base64," + message.base64;
  chrome.downloads.download(
    { url: dataUrl, filename: message.filename, saveAs: false },
    (downloadId) => {
      if (chrome.runtime.lastError || downloadId === undefined) {
        sendResponse({ ok: false, error: chrome.runtime.lastError ? chrome.runtime.lastError.message : "download failed" });
      } else {
        sendResponse({ ok: true, downloadId });
      }
    }
  );
  return true; // keep the message channel open for the async response
});
