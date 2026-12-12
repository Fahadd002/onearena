const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

test('generates a PDF using the installed Puppeteer browser', () => {
  const backendDir = path.resolve(__dirname, '..');
  const script = `
    (async () => {
      const fs = require('node:fs');
      const path = require('node:path');
      const puppeteer = require('puppeteer');
      const executable = await puppeteer.executablePath();
      const cache = path.join(process.cwd(), '.cache', 'puppeteer');
      if (!executable.startsWith(cache + path.sep) || !fs.existsSync(executable)) {
        throw new Error('Managed Chrome is missing from the project cache');
      }
      const { generateBookingInvoicePdfFromHtml } = require('./dist/app/utils/bookingInvoicePdf');
      const pdf = await generateBookingInvoicePdfFromHtml('<html><body>PDF test</body></html>');
      if (pdf.subarray(0, 5).toString() !== '%PDF-') throw new Error('Invalid PDF');
      process.exit(0);
    })().catch((error) => { console.error(error); process.exit(1); });
  `;
  const env = { ...process.env };
  delete env.PUPPETEER_EXECUTABLE_PATH;
  delete env.PUPPETEER_CACHE_DIR;
  const result = spawnSync(process.execPath, ['-e', script], {
    cwd: backendDir,
    env,
    encoding: 'utf8',
    timeout: 60000,
  });
  assert.ifError(result.error);
  assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
});
