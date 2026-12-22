const { chromium } = require("playwright");
const sharp = require("sharp");
const { pathToFileURL } = require("node:url");
const assert = require("node:assert/strict");
const fs = require("node:fs");

async function compare(file, reference) {
  const pixels = (path) => sharp(path).removeAlpha().raw().toBuffer();
  const [a, b] = await Promise.all([pixels(file), pixels(reference)]);
  assert.equal(a.length, b.length);
  let total = 0;
  for (let i = 0; i < a.length; i++) total += Math.abs(a[i] - b[i]);
  console.log(
    file,
    "mean absolute RGB error",
    (total / a.length).toFixed(3),
    "/ 255",
  );
}

(async () => {
  fs.mkdirSync("checks", { recursive: true });
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    for (const width of [320, 390, 720, 768, 941, 1440, 1920]) {
      await page.setViewportSize({ width, height: width === 941 ? 1672 : 900 });
      await page.goto(pathToFileURL(process.cwd() + "/index.html").href);
      await page.evaluate(() => document.fonts.ready);
      const file = "checks/" + width + ".png";
      await page.screenshot({ path: file, fullPage: true });
      const size = await page.evaluate(() => [
        document.body.scrollWidth,
        document.body.scrollHeight,
      ]);
      console.log(size);
      assert.equal(size[0], width);
      for (const selector of ["header", "footer"]) {
        const box = await page.locator(selector).boundingBox();
        assert.equal(box.x, 0);
        assert.equal(box.width, width);
        if (selector === "header") assert.equal(box.y, 0);
      }
      if (width === 941) {
        if (process.argv[2]) await compare(file, process.argv[2]);
      }
      await page.getByLabel("Next testimonial").click();
      assert.equal(
        await page.locator(".quotes h4").first().innerText(),
        "Vanessa R.",
      );
      await page.getByLabel("Previous testimonial").click();
      assert.equal(
        await page.locator(".quotes h4").first().innerText(),
        "Marco G.",
      );
    }
  } finally {
    await browser.close();
  }
})();
