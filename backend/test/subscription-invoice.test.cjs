const { test } = require('node:test');
const assert = require('node:assert/strict');
const ejs = require('ejs');
require('reflect-metadata');

const prisma = {
  invoice: { findUnique() {} },
  subscription: { findUnique() {} },
  subscriptionPlan: { findUnique() {} },
  $transaction() {},
};
const installMock = (path, exports) => {
  const resolved = require.resolve(path);
  require.cache[resolved] = { id: resolved, filename: resolved, loaded: true, exports };
};
installMock('../dist/shared/prisma', prisma);
const email = { sendEmail() {} };
const pdf = {
  renderSubscriptionInvoiceHtml() {},
  generateBookingInvoicePdfFromHtml() {},
};
installMock('../dist/app/utils/email', email);
installMock('../dist/app/utils/bookingInvoicePdf', pdf);
const { InvoiceService } = require('../dist/app/modules/invoice/invoice.service');
const { InvoiceFor, UserRole } = require('../dist/generated/prisma/enums');

test('subscription invoice PDFs are limited to super admins and the invoice owner', async (t) => {
  const invoice = {
    userId: 'owner', invoiceFor: InvoiceFor.O, invoiceNumber: 'INV-123', invoiceDate: new Date('2026-01-01T10:00:00Z'),
    status: 'PAID', subtotal: '1000', discount: '100', totalAmount: '900', isFullPaid: true,
    user: { name: 'Owner', email: null, phoneNumber: null },
    subscriptionLog: { action: 'UPGRADED', period: 'MONTHLY', status: 'ACTIVE', startDate: new Date('2026-01-01'), endDate: new Date('2026-02-01') },
    payments: [{ paymentNumber: 'PAY-1', method: 'CASH', status: 'PAID', amount: '900' }],
  };
  const find = t.mock.method(prisma.invoice, 'findUnique', async () => invoice);
  let templateData;
  t.mock.method(pdf, 'renderSubscriptionInvoiceHtml', async (data) => { templateData = data; return 'html'; });
  t.mock.method(pdf, 'generateBookingInvoicePdfFromHtml', async () => Buffer.from('%PDF'));
  const service = new InvoiceService();
  await assert.rejects(service.downloadSubscriptionInvoicePdf({ role: UserRole.USER }, 'invoice'), { statusCode: 403 });
  assert.equal(find.mock.calls.length, 0);
  await assert.rejects(service.downloadSubscriptionInvoicePdf({ role: UserRole.ADMIN, userId: 'other-owner' }, 'invoice'), { statusCode: 403 });
  const ownerResult = await service.downloadSubscriptionInvoicePdf({ role: UserRole.ADMIN, userId: 'owner' }, 'invoice');
  assert.equal(ownerResult.pdf.toString(), '%PDF');
  const result = await service.downloadSubscriptionInvoicePdf({ role: UserRole.SUPER_ADMIN }, 'invoice');
  assert.equal(result.pdf.toString(), '%PDF');
  assert.equal(result.invoiceNumber, 'INV-123');
  assert.equal(templateData.planName, 'Not recorded for this invoice');
  assert.equal(templateData.paid, '900.00');
  assert.equal(templateData.due, '0.00');
  assert.equal(templateData.customerEmail, '-');
  assert.equal(templateData.startDate, '2026-01-01');
  invoice.subscriptionLog = null;
  await assert.rejects(service.downloadSubscriptionInvoicePdf({ role: UserRole.SUPER_ADMIN }, 'invoice'), { statusCode: 404 });
  invoice.invoiceFor = InvoiceFor.U;
  invoice.subscriptionLog = { action: 'SUBSCRIBED' };
  await assert.rejects(service.downloadSubscriptionInvoicePdf({ role: UserRole.SUPER_ADMIN }, 'invoice'), { statusCode: 404 });
});

test('subscription invoice email includes pending payment, accurate totals and PDF', async (t) => {
  const invoice = {
    id: 'invoice', invoiceNumber: 'INV-123', invoiceDate: new Date('2026-01-01T10:00:00Z'),
    status: 'DRAFT', subtotal: '1000', discount: '100', totalAmount: '900', paymentCharge: '25',
    user: { name: 'Owner <name>', email: 'owner@example.test', phoneNumber: null },
    isFullPaid: false,
    subscriptionLog: { action: 'UPGRADED', period: 'MONTHLY', status: 'ACTIVE', startDate: new Date('2026-01-01'), endDate: new Date('2026-02-01') },
    payments: [{
      paymentNumber: 'PAY-1', method: 'SSL_COMMERZ', status: 'PROCESSING',
      amount: '900', paymentCharge: '25', totalPayableAmount: '925',
    }],
  };
  t.mock.method(prisma.invoice, 'findUnique', async () => invoice);
  let templateData;
  t.mock.method(pdf, 'renderSubscriptionInvoiceHtml', async (data) => {
    templateData = data;
    return 'html';
  });
  t.mock.method(pdf, 'generateBookingInvoicePdfFromHtml', async () => Buffer.from('pdf'));
  let sent;
  t.mock.method(email, 'sendEmail', async (message) => { sent = message; });
  await new InvoiceService().sendSubscriptionInvoiceEmail('invoice', 'Premium');
  assert.equal(sent.to, 'owner@example.test');
  assert.equal(sent.templateName, 'subscription-invoice');
  assert.equal(sent.attachments[0].filename, 'INV-123.pdf');
  assert.equal(templateData.planName, 'Premium');
  assert.equal(templateData.paid, '0.00');
  assert.equal(templateData.due, '900.00');
  assert.equal(templateData.paymentCharge, '25.00');
  assert.equal(templateData.totalPayable, '925.00');
  assert.equal(templateData.payments[0].paymentCharge, '25.00');
  assert.equal(templateData.payments[0].totalPayable, '925.00');
  assert.equal(templateData.subscriptionActive, false);
  assert.equal(templateData.payments[0].status, 'Processing');
  const html = await ejs.renderFile('src/app/templates/subscription-invoice.ejs', templateData);
  assert.match(html, /Owner &lt;name&gt;/);
  assert.match(html, /Premium/);
  assert.match(html, /900\.00/);
  assert.match(html, /Payment charge/);
  assert.match(html, /925\.00/);
  assert.doesNotMatch(html, /your plan is active/);
  invoice.isFullPaid = true;
  invoice.status = 'PAID';
  invoice.payments[0].status = 'PAID';
  await new InvoiceService().sendSubscriptionInvoiceEmail('invoice', 'Premium');
  const paidHtml = await ejs.renderFile('src/app/templates/subscription-invoice.ejs', templateData);
  assert.match(paidHtml, /your plan is active/);
  assert.match(paidHtml, /2026-02-01/);
  assert.equal(templateData.paid, '900.00');
  assert.equal(templateData.due, '0.00');
});

test('subscription invoice still sends without PDF and skips owners without email', async (t) => {
  const invoice = {
    invoiceNumber: 'INV-2', invoiceDate: new Date(), status: 'DRAFT',
    subtotal: '100', discount: '0', totalAmount: '100',
    user: { name: 'Owner', email: 'owner@example.test', phoneNumber: null },
    subscriptionLog: { action: 'RENEWED', period: 'MONTHLY' }, payments: [],
  };
  t.mock.method(prisma.invoice, 'findUnique', async () => invoice);
  t.mock.method(pdf, 'renderSubscriptionInvoiceHtml', async () => { throw new Error('PDF unavailable'); });
  const send = t.mock.method(email, 'sendEmail', async () => {});
  t.mock.method(console, 'error', () => {});
  const service = new InvoiceService();
  await service.sendSubscriptionInvoiceEmail('invoice', 'Basic');
  assert.equal(send.mock.calls.length, 1);
  assert.equal(send.mock.calls[0].arguments[0].attachments, undefined);
  invoice.user.email = null;
  await service.sendSubscriptionInvoiceEmail('invoice', 'Basic');
  assert.equal(send.mock.calls.length, 1);
});

test('a scheduled upgrade invoice displays the purchased plan and dates', async (t) => {
  const invoice = {
    userId: 'owner', invoiceFor: InvoiceFor.O, invoiceNumber: 'INV-3', invoiceDate: new Date('2026-01-01'),
    status: 'PAID', subtotal: '1000', discount: '0', totalAmount: '1000', isFullPaid: true,
    user: { name: 'Owner', email: null, phoneNumber: null },
    subscriptionLog: {
      action: 'UPGRADED', period: 'MONTHLY', status: 'ACTIVE', purchasedPlanId: 'premium',
      purchasedPlan: { name: 'Premium' }, subscription: { plan: { name: 'Basic' }, startDate: new Date('2026-01-01') },
      startDate: new Date('2026-02-01'), endDate: new Date('2026-03-01'),
    },
    payments: [],
  };
  t.mock.method(prisma.invoice, 'findUnique', async () => invoice);
  let templateData;
  t.mock.method(pdf, 'renderSubscriptionInvoiceHtml', async (data) => { templateData = data; return 'html'; });
  t.mock.method(pdf, 'generateBookingInvoicePdfFromHtml', async () => Buffer.from('%PDF'));
  await new InvoiceService().downloadSubscriptionInvoicePdf({ role: UserRole.ADMIN, userId: 'owner' }, 'invoice');
  assert.equal(templateData.planName, 'Premium');
  assert.equal(templateData.subscriptionScheduled, true);
  assert.equal(templateData.subscriptionActive, false);
  const html = await ejs.renderFile('src/app/templates/subscription-invoice.ejs', templateData);
  assert.match(html, /your plan is scheduled/);
  assert.match(html, /Start date/);
  assert.match(html, /End date/);
});


