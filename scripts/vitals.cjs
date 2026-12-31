// Misura LCP, CLS e peso su un telefono medio simulato (CPU 4x più lenta, 1,6 Mbps, 150 ms). Uso: node scripts/vitals.cjs [url base]
const { chromium } = require("playwright");
const base = process.argv[2] || "http://localhost:3000";
const paths = ["/", "/scarpe", "/prodotti/stivaletto-donna-stile-chelsea-con-tacco-largo-bordeaux"];
(async () => {
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  for (const path of paths) {
    const runs = [];
    for (let i = 0; i < 3; i++) {
      const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true })).newPage();
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Network.enable");
      await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 200_000, uploadThroughput: 94_000 });
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
      const kb = {}; const types = {};
      cdp.on("Network.responseReceived", (e) => (types[e.requestId] = e.type));
      cdp.on("Network.loadingFinished", (e) => { const t = types[e.requestId]; kb[t] = (kb[t] || 0) + e.encodedDataLength / 1024; });
      await page.addInitScript(() => {
        window.v = { cls: 0 };
        new PerformanceObserver((l) => l.getEntries().forEach((e) => { v.lcp = Math.round(e.startTime); v.el = e.element?.tagName + " " + (e.url || "").slice(-60); })).observe({ type: "largest-contentful-paint", buffered: true });
        new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) v.cls += e.value; })).observe({ type: "layout-shift", buffered: true });
      });
      await page.goto(base + path, { waitUntil: "networkidle" });
      await page.waitForTimeout(300);
      runs.push({ ...(await page.evaluate(() => v)), js: Math.round(kb.Script || 0), font: Math.round(kb.Font || 0), img: Math.round(kb.Image || 0) });
      await page.context().close();
    }
    runs.sort((a, b) => a.lcp - b.lcp);
    console.log(path, JSON.stringify(runs[1]));
  }
  await browser.close();
})();
