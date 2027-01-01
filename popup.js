const input = document.getElementById("username");
const button = document.getElementById("start");
const status = document.getElementById("status");

function cleanUsername(raw) {
  let value = (raw || "").trim();
  // Accept a full profile URL too.
  const match = value.match(/tiktok\.com\/@([A-Za-z0-9._]+)/i);
  if (match) value = match[1];
  value = value.replace(/^@+/, "").replace(/\/.*$/, "");
  return value;
}

async function start() {
  const username = cleanUsername(input.value);
  status.className = "status";
  if (!/^[A-Za-z0-9._]{1,30}$/.test(username)) {
    status.textContent = "Enter a valid TikTok username, for example masfi82.";
    status.classList.add("error");
    return;
  }
  button.disabled = true;
  status.textContent = "Opening @" + username + " …";
  try {
    const tab = await chrome.tabs.create({
      url: "https://www.tiktok.com/@" + encodeURIComponent(username),
      active: true
    });
    await waitForTabLoad(tab.id);
    // Give TikTok a moment to render the video grid.
    await new Promise((resolve) => setTimeout(resolve, 2500));
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["content.js"]
    });
    status.textContent = "Collecting on the profile tab. Keep it open — the PDF downloads when it finishes.";
  } catch (error) {
    status.textContent = "Could not start: " + (error && error.message ? error.message : error);
    status.classList.add("error");
  } finally {
    button.disabled = false;
  }
}

function waitForTabLoad(tabId) {
  return new Promise((resolve) => {
    const timeout = setTimeout(() => {
      chrome.tabs.onUpdated.removeListener(listener);
      resolve();
    }, 30000);
    function listener(updatedTabId, info) {
      if (updatedTabId === tabId && info.status === "complete") {
        clearTimeout(timeout);
        chrome.tabs.onUpdated.removeListener(listener);
        resolve();
      }
    }
    chrome.tabs.onUpdated.addListener(listener);
  });
}

button.addEventListener("click", start);
input.addEventListener("keydown", (event) => {
  if (event.key === "Enter") start();
});
input.focus();
