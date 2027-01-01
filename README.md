# TikTok Video URL Exporter

A Chrome extension that collects **every video URL from a TikTok profile** and exports the list as a **PDF** — title page header, total count, a numbered table of clickable video links, and page numbers.

Developed by [Atikul Islam Rabbi](https://atikulislam.me).

## How it works

1. Click the extension icon.
2. Type a TikTok username (for example `masfi82`) — a full profile URL works too.
3. The profile opens in a new tab. The extension scrolls through the profile automatically and collects every `/video/` link it finds, showing a live count in the corner panel.
4. When no new videos appear after repeated checks, it stops and downloads `tiktok_<username>_video_urls.pdf`.
5. In a hurry? Press **Stop & export PDF now** on the panel to export whatever has been found so far.

Profiles with thousands of videos can take several minutes — keep the profile tab open and in front while it scrolls.

## Install (load unpacked)

1. Download this repository as a ZIP (**Code → Download ZIP**) and unzip it, or clone it.
2. Open `chrome://extensions` in Chrome.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and select the unzipped folder.
5. Pin the extension icon and click it to start.

Works in Chrome and other Chromium browsers (Edge, Brave, Opera).

## Notes and limits

- Only public videos visible on the profile grid are collected. Private accounts, private videos, and photo posts are not included.
- If TikTok shows a login or captcha wall, log in to TikTok first, then run the extension again.
- The extension runs entirely in your browser. Nothing is uploaded anywhere; the PDF is generated locally.
- Use it only for profiles and purposes you have the right to collect, and respect TikTok's terms.

## Files

- `manifest.json` — extension manifest (Manifest V3)
- `popup.html` / `popup.css` / `popup.js` — username input popup
- `content.js` — profile scroller, URL collector, and built-in PDF generator
