import ejs from 'ejs';
import * as fs from 'node:fs';
import * as path from 'node:path';
import puppeteer, { Browser } from 'puppeteer';
import config from '../../config/index';

const templateDir = (): string =>
  config.env === 'production'
    ? path.resolve(process.cwd(), 'dist/app/templates')
    : path.resolve(process.cwd(), 'src/app/templates');

const renderInvoiceHtml = async (
  templateName: string,
  templateData: Record<string, unknown>,
): Promise<string> => {
  const templatePath = path.resolve(templateDir(), `${templateName}.ejs`);
  return ejs.renderFile(templatePath, templateData);
};

const formatPrintDate = (date = new Date()): string => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Dhaka',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((part) => part.type === type)?.value ?? '';
  return `${get('day')}-${get('month')}-${get('year')} ${get('hour')}:${get('minute')}:${get('second')}`;
};

const buildFooterTemplate = (printDate: string): string => `
  <div style="width:100%;padding:0 10mm 4mm 10mm;font-family:Calibri,'Segoe UI',sans-serif;font-size:8px;color:#475569;box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact;">
    <div style="border-top:1px solid #94a3b8;margin-bottom:3px;width:100%;"></div>
    <div style="display:flex;justify-content:space-between;align-items:center;white-space:nowrap;gap:8px;">
      <span>Print Date:${printDate}</span>
      <span>Developed and maintained by <a href="https://onersystems.com/" style="color:#2563eb;text-decoration:none;">Oner Systems Ltd.</a></span>
      <span>Page: <span class="pageNumber"></span> of <span class="totalPages"></span></span>
    </div>
  </div>
`;

const mimeFromPath = (filePath: string): string => {
  const ext = path.extname(filePath).slice(1).toLowerCase();
  return (
    ({ jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', svg: 'image/svg+xml', webp: 'image/webp', gif: 'image/gif' } as Record<
      string,
      string
    >)[ext] ?? 'application/octet-stream'
  );
};

// Read a bundled image and return it as a base64 data URI so the PDF never needs
// network access to load logos/stamps (which is why they were missing in prod).
export const getAssetDataUri = (filename: string): string => {
  const assetPath = path.resolve(templateDir(), 'assets', filename);
  const buffer = fs.readFileSync(assetPath);
  return `data:${mimeFromPath(assetPath)};base64,${buffer.toString('base64')}`;
};

let jsBarcodeScriptCache: string | null = null;

export const getJsBarcodeScript = (): string => {
  if (!jsBarcodeScriptCache) {
    const scriptPath = path.resolve(process.cwd(), 'node_modules/jsbarcode/dist/JsBarcode.all.min.js');
    jsBarcodeScriptCache = fs.readFileSync(scriptPath, 'utf8');
  }
  return jsBarcodeScriptCache;
};

// Resolve a local uploaded file (/uploads/...) to a data URI so Puppeteer can
// render it without network access. External URLs are returned unchanged.
export const getUploadDataUri = (value: string | null | undefined): string => {
  if (!value) return '';
  if (value.startsWith('data:')) return value;

  const uploadPrefix = '/uploads/';
  let relative = '';
  if (value.startsWith(uploadPrefix)) {
    relative = value.slice(1);
  } else if (/^https?:\/\//i.test(value)) {
    try {
      const url = new URL(value);
      if (url.pathname.startsWith(uploadPrefix)) relative = url.pathname.slice(1);
    } catch {
      return value;
    }
    if (!relative) return value;
  } else {
    return value;
  }

  const filePath = path.resolve(process.cwd(), relative);
  if (!fs.existsSync(filePath)) return value;
  const buffer = fs.readFileSync(filePath);
  return `data:${mimeFromPath(filePath)};base64,${buffer.toString('base64')}`;
};

export const renderBookingInvoiceHtml = (templateData: Record<string, unknown>): Promise<string> =>
  renderInvoiceHtml('booking-invoice', templateData);

export const renderSubscriptionInvoiceHtml = (templateData: Record<string, unknown>): Promise<string> =>
  renderInvoiceHtml('subscription-invoice', templateData);

export const renderPaymentReceiptHtml = (templateData: Record<string, unknown>): Promise<string> =>
  renderInvoiceHtml('payment-receipt', templateData);

export const renderPaymentReceiptThermalHtml = (templateData: Record<string, unknown>): Promise<string> =>
  renderInvoiceHtml('payment-receipt-thermal', templateData);

export const renderUserLedgerHtml = (templateData: Record<string, unknown>): Promise<string> =>
  renderInvoiceHtml('user-ledger', templateData);

export const renderAdminLedgerHtml = (templateData: Record<string, unknown>): Promise<string> =>
  renderInvoiceHtml('admin-ledger', templateData);

export const renderChartOfAccountsHtml = (templateData: Record<string, unknown>): Promise<string> =>
  renderInvoiceHtml('chart-of-accounts', templateData);

// One shared browser avoids a multi-second Chrome launch on every PDF request.
let browserPromise: Promise<Browser> | null = null;

const getBrowser = (): Promise<Browser> => {
  if (!browserPromise) {
    browserPromise = puppeteer
      .launch({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
      })
      .then((browser) => {
        browser.on('disconnected', () => {
          browserPromise = null;
        });
        return browser;
      })
      .catch((error) => {
        browserPromise = null;
        throw error;
      });
  }
  return browserPromise;
};

export const generateBookingInvoicePdfFromHtml = async (
  html: string,
  format: 'A4' | 'A5' | '80mm' | '58mm' | '76mm' = 'A4',
): Promise<Buffer> => {
  const browser = await getBrowser();
  const page = await browser.newPage();
  try {
    // Images are embedded as data URIs, so `load` resolves immediately and the
    // logo/stamp are always present in the rendered PDF.
    await page.setContent(html, { waitUntil: 'load' });
    const isPagedFormat = format === 'A4' || format === 'A5';
    const pdfOptions: Record<string, unknown> = {
      printBackground: true,
      preferCSSPageSize: true,
      margin: isPagedFormat
        ? { top: '0', right: '0', bottom: '16mm', left: '0' }
        : { top: '0', right: '0', bottom: '0', left: '0' },
      displayHeaderFooter: isPagedFormat,
      headerTemplate: '<span></span>',
      footerTemplate: isPagedFormat ? buildFooterTemplate(formatPrintDate()) : '<span></span>',
    };
    if (isPagedFormat) {
      pdfOptions.format = format;
    } else {
      const mm = format.replace('mm', '');
      pdfOptions.width = `${mm}mm`;
      pdfOptions.height = '300mm';
    }
    const pdf = await page.pdf(pdfOptions);
    return Buffer.from(pdf);
  } finally {
    await page.close();
  }
};