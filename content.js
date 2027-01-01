(() => {
  if (window.__tiktokUrlExporterRunning) return;
  window.__tiktokUrlExporterRunning = true;

  const username = (location.pathname.match(/^\/@([A-Za-z0-9._]+)/) || [])[1] || "profile";
  const found = new Map(); // video id -> url, keeps profile order
  let stopped = false;
  let finished = false;

  const panel = document.createElement("div");
  panel.style.cssText = [
    "position:fixed", "right:16px", "bottom:16px", "z-index:2147483647",
    "width:290px", "padding:14px 16px", "border-radius:12px",
    "background:#0f0f12", "color:#f4f4f6", "border:1px solid #33333d",
    "font-family:'Segoe UI',system-ui,sans-serif", "box-shadow:0 10px 34px rgba(0,0,0,.5)"
  ].join(";");
  panel.innerHTML =
    '<div style="font-size:14px;font-weight:700;margin-bottom:4px">TikTok Video URL Exporter</div>' +
    '<div style="font-size:12px;color:#b9b9c4;margin-bottom:10px">Collecting videos from @' + username + '. Keep this tab open.</div>' +
    '<div id="ttve-count" style="font-size:26px;font-weight:800;line-height:1">0</div>' +
    '<div style="font-size:11px;color:#8b8b98;margin:2px 0 12px">video URLs found so far</div>' +
    '<button id="ttve-stop" style="width:100%;padding:10px;border:0;border-radius:8px;background:#fe2c55;color:#fff;font-weight:700;cursor:pointer">Stop &amp; export PDF now</button>' +
    '<div id="ttve-status" style="font-size:11px;color:#25f4ee;margin-top:9px;min-height:14px">Scrolling…</div>';
  document.body.appendChild(panel);

  const countEl = panel.querySelector("#ttve-count");
  const statusEl = panel.querySelector("#ttve-status");
  panel.querySelector("#ttve-stop").addEventListener("click", () => {
    stopped = true;
    statusEl.textContent = "Stopping and preparing the PDF…";
  });

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function collect() {
    let added = 0;
    document.querySelectorAll('a[href*="/video/"]').forEach((anchor) => {
      const match = anchor.href.match(/tiktok\.com\/@([A-Za-z0-9._]+)\/video\/(\d+)/);
      if (!match) return;
      if (match[1].toLowerCase() !== username.toLowerCase()) return;
      const id = match[2];
      if (!found.has(id)) {
        found.set(id, "https://www.tiktok.com/@" + match[1] + "/video/" + id);
        added += 1;
      }
    });
    countEl.textContent = String(found.size);
    return added;
  }

  async function run() {
    let idleRounds = 0;
    let lastHeight = 0;
    collect();
    while (!stopped && idleRounds < 10) {
      window.scrollBy(0, Math.max(600, window.innerHeight * 0.9));
      await sleep(1400);
      const added = collect();
      const height = document.documentElement.scrollHeight;
      if (added === 0 && height === lastHeight) {
        idleRounds += 1;
        statusEl.textContent = "No new videos… checking again (" + idleRounds + "/10)";
        await sleep(900);
      } else {
        idleRounds = 0;
        statusEl.textContent = "Scrolling…";
      }
      lastHeight = height;
    }
    finish();
  }

  function finish() {
    if (finished) return;
    finished = true;
    const urls = Array.from(found.values());
    if (!urls.length) {
      statusEl.textContent = "No video URLs found. The profile may be private, empty, or TikTok blocked the page. Log in to TikTok and try again.";
      statusEl.style.color = "#ff7a93";
      window.__tiktokUrlExporterRunning = false;
      return;
    }
    statusEl.textContent = "Building PDF with " + urls.length + " URLs…";
    const pdf = buildPdf(username, urls);
    const filename = "tiktok_" + username + "_video_urls.pdf";
    downloadPdf(pdf, filename, urls.length);
    panel.querySelector("#ttve-stop").textContent = "Close";
    panel.querySelector("#ttve-stop").onclick = () => panel.remove();
    window.__tiktokUrlExporterRunning = false;
  }


  function downloadPdf(pdf, filename, count) {
    const done = (message) => { statusEl.textContent = message; };
    try {
      const base64 = btoa(pdf);
      chrome.runtime.sendMessage(
        { type: "ttve-download-pdf", filename: filename, base64: base64 },
        (response) => {
          if (chrome.runtime.lastError || !response || !response.ok) {
            fallbackDownload(pdf, filename);
            done("Done — PDF downloaded with " + count + " video URLs.");
          } else {
            done("Done — PDF downloaded with " + count + " video URLs. Check your Downloads folder.");
          }
        }
      );
    } catch (error) {
      fallbackDownload(pdf, filename);
      done("Done — PDF downloaded with " + count + " video URLs.");
    }
  }

  function fallbackDownload(pdf, filename) {
    const blob = new Blob([pdf], { type: "application/pdf" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    setTimeout(() => {
      URL.revokeObjectURL(link.href);
      link.remove();
    }, 4000);
  }

  // ---- Minimal PDF writer (A4, clickable links, page footer) ----
  function buildPdf(user, urls) {
    const PAGE_W = 595, PAGE_H = 842, MARGIN = 48;
    const ROW_H = 18;
    const firstRows = 27;
    const otherRows = 36;
    const pages = [];
    pages.push(urls.slice(0, firstRows));
    for (let i = firstRows; i < urls.length; i += otherRows) {
      pages.push(urls.slice(i, i + otherRows));
    }
    if (!pages.length) pages.push([]);

    const objects = []; // 1-based, objects[n-1] = body string
    const addObject = (body) => { objects.push(body); return objects.length; };

    const fontRegular = addObject("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
    const fontBold = addObject("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>");
    const pagesIdPlaceholder = addObject(""); // filled in later

    const pageIds = [];
    let rowNumber = 0;

    pages.forEach((pageUrls, pageIndex) => {
      const lines = [];
      const annots = [];
      const text = (x, y, size, font, str, color) => {
        lines.push(
          "BT /F" + font + " " + size + " Tf " + (color || "0 0 0") + " rg " +
          x.toFixed(1) + " " + y.toFixed(1) + " Td (" + escapePdf(str) + ") Tj ET"
        );
      };
      const centered = (y, size, font, str, color) => {
        const width = str.length * size * (font === 2 ? 0.58 : 0.52);
        text((PAGE_W - width) / 2, y, size, font, str, color);
      };

      let y;
      if (pageIndex === 0) {
        centered(782, 22, 2, "TikTok Profile Video URLs");
        centered(756, 11, 1, "Complete extracted list of video links from @" + user, "0.35 0.35 0.4");
        // Total box
        lines.push("0.96 0.96 0.98 rg " + MARGIN + " 700 " + (PAGE_W - MARGIN * 2) + " 34 re f");
        lines.push("0.85 0.85 0.9 RG " + MARGIN + " 700 " + (PAGE_W - MARGIN * 2) + " 34 re S");
        centered(712, 13, 2, "Total Videos Exported: " + urls.length);
        y = 668;
      } else {
        text(MARGIN, 792, 12, 2, "TikTok Profile Video URLs — @" + user);
        y = 756;
      }

      // Table header
      lines.push("0.07 0.07 0.1 rg " + MARGIN + " " + (y - 6) + " " + (PAGE_W - MARGIN * 2) + " 22 re f");
      text(MARGIN + 12, y, 10, 2, "#", "1 1 1");
      text(MARGIN + 58, y, 10, 2, "VIDEO URL", "1 1 1");
      y -= ROW_H + 8;

      pageUrls.forEach((url, i) => {
        rowNumber += 1;
        if (i % 2 === 1) {
          lines.push("0.97 0.97 0.99 rg " + MARGIN + " " + (y - 5) + " " + (PAGE_W - MARGIN * 2) + " " + ROW_H + " re f");
        }
        text(MARGIN + 12, y, 9.5, 1, String(rowNumber), "0.3 0.3 0.35");
        text(MARGIN + 58, y, 9.5, 1, url, "0.05 0.25 0.75");
        annots.push(
          "<< /Type /Annot /Subtype /Link /Rect [" + (MARGIN + 58) + " " + (y - 4) + " " +
          (PAGE_W - MARGIN) + " " + (y + 11) + "] /Border [0 0 0] " +
          "/A << /S /URI /URI (" + escapePdf(url) + ") >> >>"
        );
        y -= ROW_H;
      });

      // Footer
      lines.push("0.85 0.85 0.9 RG " + MARGIN + " 46 " + (PAGE_W - MARGIN) + " 46 m S");
      text(MARGIN, 32, 9, 1, "TikTok Video URLs Export", "0.45 0.45 0.5");
      const pageLabel = "Page " + (pageIndex + 1) + " of " + pages.length;
      text(PAGE_W - MARGIN - pageLabel.length * 4.8, 32, 9, 1, pageLabel, "0.45 0.45 0.5");

      const stream = lines.join("\n");
      const contentId = addObject("<< /Length " + stream.length + " >>\nstream\n" + stream + "\nendstream");
      const annotIds = annots.map((a) => addObject(a));
      const pageId = addObject(
        "<< /Type /Page /Parent " + pagesIdPlaceholder + " 0 R /MediaBox [0 0 " + PAGE_W + " " + PAGE_H + "] " +
        "/Resources << /Font << /F1 " + fontRegular + " 0 R /F2 " + fontBold + " 0 R >> >> " +
        "/Contents " + contentId + " 0 R" +
        (annotIds.length ? " /Annots [" + annotIds.map((id) => id + " 0 R").join(" ") + "]" : "") +
        " >>"
      );
      pageIds.push(pageId);
    });

    objects[pagesIdPlaceholder - 1] =
      "<< /Type /Pages /Kids [" + pageIds.map((id) => id + " 0 R").join(" ") + "] /Count " + pageIds.length + " >>";
    const catalogId = addObject("<< /Type /Catalog /Pages " + pagesIdPlaceholder + " 0 R >>");

    let pdf = "%PDF-1.7\n";
    const offsets = [0];
    objects.forEach((body, index) => {
      offsets[index + 1] = pdf.length;
      pdf += (index + 1) + " 0 obj\n" + body + "\nendobj\n";
    });
    const xrefStart = pdf.length;
    pdf += "xref\n0 " + (objects.length + 1) + "\n";
    pdf += "0000000000 65535 f \n";
    for (let i = 1; i <= objects.length; i += 1) {
      pdf += String(offsets[i]).padStart(10, "0") + " 00000 n \n";
    }
    pdf += "trailer\n<< /Size " + (objects.length + 1) + " /Root " + catalogId + " 0 R >>\n";
    pdf += "startxref\n" + xrefStart + "\n%%EOF";
    return pdf;
  }

  function escapePdf(str) {
    return String(str).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  }

  run();
})();
