// Run after Jekyll builds _site, then rebuild so the PDFs reach the output.
// Requires Node.js, Playwright, Chrome and Chinese fonts.
const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const css = fs.readFileSync(path.join(root, "_site/assets/css/main.css"), "utf8");
const site = "https://jcwu411.github.io";

(async () => {
  const browser = await chromium.launch({channel: "chrome", headless: true});
  try {
    const page = await browser.newPage();
    await page.emulateMedia({media: "print"});
    await page.route("**/*", request => request.abort());
    for (const prefix of ["", "zh-cn/", "zh/"]) {
      const html = fs.readFileSync(path.join(root, "_site", prefix, "cv/index.html"), "utf8");
      const markup = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
        .replace(/<link\b[^>]*>/gi, "")
        .replace("</head>", () => "<style>" + css + "</style></head>");
      await page.setContent(markup);
      const file = await page.evaluate(async url => {
        document.querySelector(".cv-contacts a:nth-of-type(2)").href = url;
        const name = document.querySelector(".cv-print h1").firstChild.textContent;
        document.title = name + " | " + document.querySelector(".cv-running span").textContent + " | 2026";
        if (document.querySelectorAll(".cv-sheet").length !== 2) throw Error("Incomplete CV");
        await document.fonts.ready;
        return document.querySelector(".cv-download a").getAttribute("href").split("/").pop();
      }, site + "/" + prefix);
      if (!/^Jiacheng-Wu-CV-2026-(en|zh-Hans|zh-Hant)\.pdf$/.test(file)) throw Error("Unexpected filename");
      await page.pdf({
        path: path.join(root, "files", file),
        format: "A4",
        printBackground: true,
        displayHeaderFooter: true,
        headerTemplate: "<span></span>",
        footerTemplate: '<div style="margin:0 17mm;width:100%;display:flex;justify-content:space-between;border-top:1px solid #b6cecc;color:#425d68;font:9pt Arial;padding-top:6pt"><span>Jiacheng Wu &nbsp; / &nbsp; jcwu411.github.io</span><span><span class="pageNumber"></span> &nbsp;/&nbsp; <span class="totalPages"></span></span></div>',
        margin: {top:"14mm",bottom:"19mm",left:"17mm",right:"17mm"}
      });
      console.log("Exported", file);
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
