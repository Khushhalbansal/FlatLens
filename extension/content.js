(function () {
  if (document.getElementById("flatlens-floating-pill")) return;

  const pageText = (document.body?.innerText || "").slice(0, 12000);
  const title = document.title || window.location.hostname;

  const warnings = [];
  if (/(token\s*(?:advance|amount)|visit\s*(?:fee|charge)|gate\s*pass)/i.test(pageText)) {
    warnings.push("Advance / Visit-Fee Keyword Detected");
  }
  if (/(\d{1,2}\s*min(?:s|utes?)?\s*(?:walk|away|from)\s*(?:metro|it\s*park|tech\s*park))/i.test(pageText)) {
    warnings.push("Unverified Metro Walk Claim");
  }
  if (/(\+\s*maint|maintenance\s*extra)/i.test(pageText)) {
    warnings.push("Extra Maintenance Flag");
  }

  const pill = document.createElement("div");
  pill.id = "flatlens-floating-pill";
  pill.style.cssText = [
    "position:fixed",
    "right:20px",
    "bottom:20px",
    "z-index:2147483647",
    "background:#0F172A",
    "color:#FFFFFF",
    "border:1px solid #334155",
    "border-radius:12px",
    "padding:12px 14px",
    "font-family:system-ui,-apple-system,sans-serif",
    "font-size:12px",
    "max-width:270px",
    "box-shadow:0 8px 24px rgba(15,23,42,0.22)",
  ].join(";");

  const header = document.createElement("div");
  header.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;";
  header.innerHTML = `<strong style="font-size:12px;color:#34D399;letter-spacing:0.04em;">FLATLENS TRUTH CHECK</strong><span style="font-family:monospace;font-size:11px;color:${
    warnings.length ? "#FB7185" : "#94A3B8"
  };">${warnings.length} signal(s)</span>`;

  const body = document.createElement("div");
  body.style.cssText = "color:#E2E8F0;line-height:1.4;margin-bottom:10px;";
  body.textContent =
    warnings.length > 0
      ? warnings.join(" · ")
      : "Check peak-hour commute, live AQI, flood elevation & deposit history.";

  const btn = document.createElement("button");
  btn.textContent = "Audit This Listing on FlatLens →";
  btn.style.cssText =
    "width:100%;padding:8px 10px;border:none;border-radius:8px;background:#059669;color:#FFFFFF;font-weight:600;font-size:12px;cursor:pointer;";

  btn.addEventListener("click", () => {
    chrome.storage.sync.get(
      { flatlensHost: "https://flatlens-one.vercel.app", workplace: "" },
      (cfg) => {
        const href = window.location.href;
        // Extract visible specs directly from hydrated portal/Google Maps DOM
        const moneyTokens =
          pageText.match(
            /(?:rent|deposit|security|maint(?:enance)?)\s*[:|\-\n\s]*(?:₹|rs\.?)\s*\d[\d,.]*\s*(?:k|lac|lakh|l)?|\b\d{3,4}\s*(?:sq\.?\s*ft\.?|sqft)\b|\b[1-5]\s*bhk\b|\bmaint(?:enance)?\s*(?:included|incl\.?|inclusive)\b/gi
          ) || [];
        const addrMatch = pageText.match(/(?:address|landmarks?)\s*[:|\-\n]+\s*([^\n]{5,90})/i);
        const isGoogleMaps = /google\.[^/]+\/maps/i.test(href);
        const snippet = isGoogleMaps
          ? href
          : `${href} ${title} ${addrMatch ? addrMatch[1] : ""} ${moneyTokens.slice(0, 6).join(" ")}`.slice(0, 460);
        const wpParam = cfg.workplace ? `&workplace=${encodeURIComponent(cfg.workplace)}` : "";
        const target = `${cfg.flatlensHost.replace(/\/$/, "")}/?q=${encodeURIComponent(
          snippet
        )}${wpParam}`;
        window.open(target, "_blank", "noopener");
      }
    );
  });

  pill.appendChild(header);
  pill.appendChild(body);
  pill.appendChild(btn);
  document.body.appendChild(pill);
})();
