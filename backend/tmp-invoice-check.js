const ejs = require('ejs');
const path = require('path');
const puppeteer = require('puppeteer');

(async () => {
  const templatePath = path.resolve('src/app/templates/subscription-invoice.ejs');
  const html = await ejs.renderFile(templatePath, {
    brandLogoUrl: 'https://example.com/assets/brand.png',
    invoiceNumber: 'INV-2026-00001',
    invoiceDate: '21-Nov-2026 12:16:43',
    invoiceStatus: 'Paid',
    companyName: 'Green Spots Zone',
    companyEmail: 'owner@gmail.com',
    companyPhone: '01315972814',
    customerName: 'Green Spots Zone',
    customerEmail: 'owner@gmail.com',
    customerPhone: '01315972814',
    planName: 'Monthly Plan',
    action: 'Renew',
    billingPeriod: 'Monthly',
    subscriptionActive: true,
    subscriptionScheduled: false,
    startDate: '01-Nov-2026',
    endDate: '30-Nov-2026',
    subtotal: '1000.00',
    discount: '0.00',
    total: '1000.00',
    paymentCharge: '0.00',
    totalPayable: '1000.00',
    payments: [
      { number: 'PAY-0001', paidAt: '21-Nov-2026 12:16:43', method: 'Bkash', status: 'Paid', amount: '1000.00', paymentCharge: '0.00', totalPayable: '1000.00' },
    ],
  });

  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 800, height: 1200, deviceScaleFactor: 1 });
  await page.setContent(html, { waitUntil: 'networkidle0' });

  const metrics = await page.evaluate(() => {
    const rect = (el) => {
      const r = el.getBoundingClientRect();
      return { top: Math.round(r.top), height: Math.round(r.height), width: Math.round(r.width) };
    };
    const svgs = [...document.querySelectorAll('svg')].map(rect);
    return {
      scrollWidth: document.documentElement.scrollWidth,
      bodyWidth: document.body.getBoundingClientRect().width,
      svgs,
      headerText: rect(document.querySelector('img').closest('td')),
    };
  });

  await page.pdf({ path: process.argv[2], format: 'A4', printBackground: true, preferCSSPageSize: true });
  await browser.close();
  console.log(JSON.stringify(metrics, null, 2));
})();