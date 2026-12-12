const { test } = require('node:test');
const assert = require('node:assert/strict');
require('reflect-metadata');

const prisma = { user: { findUnique() {} } };
const prismaPath = require.resolve('../dist/shared/prisma');
require.cache[prismaPath] = {
  id: prismaPath,
  filename: prismaPath,
  loaded: true,
  exports: prisma,
};

const { Prisma } = require('../dist/generated/prisma/client');
const { UserRole } = require('../dist/generated/prisma/enums');
const { UserLedgerService } = require('../dist/app/modules/user-ledger/user-ledger.service');

test('date-filtered ledger shows chronological transactions with post-transaction balances', async (t) => {
  t.mock.method(prisma.user, 'findUnique', async () => ({
    id: 'customer',
    name: 'Customer',
    email: null,
    phoneNumber: null,
  }));

  const decimal = (amount) => new Prisma.Decimal(amount);
  const transaction = (id, date, dr, cr, timezone = 'Asia/Dhaka') => ({
    id,
    date: new Date(date),
    transactionType: dr === '0' ? 'Collection' : 'Sales',
    particular: id,
    particularDetail: id,
    transactionNo: id,
    dr: decimal(dr),
    cr: decimal(cr),
    balance: decimal(0),
    drCr: '-',
    type: dr === '0' ? 'payment' : 'invoice',
    referenceId: id,
    timezone,
  });

  const groups = [{
    invoice: transaction('invoice', '2026-11-05T10:02:00Z', '2000', '0'),
    payments: [
      transaction('payment-2', '2026-11-08T07:25:00Z', '0', '200'),
      transaction('payment-before-start', '2026-11-05T19:29:00Z', '0', '900'),
      transaction('payment-3', '2026-11-08T10:27:00Z', '0', '500'),
      transaction('payment-after-end', '2026-11-08T18:30:00Z', '0', '50'),
    ],
    refunds: [],
  }];

  let invoiceDateFilter;
  const service = new UserLedgerService();
  service.getInvoiceGroups = async (_userId, filter) => {
    invoiceDateFilter = filter;
    return groups;
  };

  const report = await service.getUserLedger(
    { role: UserRole.USER, userId: 'customer' },
    'customer',
    {
      startDate: new Date('2026-11-08T00:00:00Z'),
      endDate: new Date('2026-11-08T00:00:00Z'),
    },
  );

  assert.equal(invoiceDateFilter.gte, undefined);
  assert.equal(invoiceDateFilter.lte.toISOString(), '2026-11-10T23:59:59.999Z');
  const opening = report.transactions[0];
  assert.equal(opening.balance.toString(), '-1100');
  assert.equal(opening.drCr, 'Dr');
  assert.equal(opening.transactionType, 'Opening');
  assert.equal(opening.timezone, 'Asia/Dhaka');
  assert.equal(
    new Intl.DateTimeFormat('en-CA', { timeZone: opening.timezone }).format(opening.date),
    '2026-11-08',
  );
  const dateTimes = report.transactions.slice(1).map(({ date }) => date.getTime());
  assert.deepEqual(dateTimes, [...dateTimes].sort((a, b) => a - b));
  assert.deepEqual(
    report.transactions.slice(1).map(({ id, balance }) => [id, balance.toString()]),
    [
      ['payment-2', '-900'],
      ['payment-3', '-400'],
    ],
  );
  assert.equal(report.summary.openingBalance.toString(), '-1100');
  assert.equal(report.summary.closingBalance.toString(), '-400');

  const unfiltered = await service.getUserLedger(
    { role: UserRole.USER, userId: 'customer' },
    'customer',
    { endDate: '2026-11-08' },
  );
  assert.equal(unfiltered.transactions[0].date.toISOString(), '2026-11-04T18:00:00.000Z');
  assert.equal(unfiltered.transactions[0].balance.toString(), '0');

  const olderPage = await service.getUserLedger(
    { role: UserRole.USER, userId: 'customer' },
    'customer',
    { endDate: '2026-11-08', page: 3, limit: 1 },
  );
  assert.equal(olderPage.transactions[1].id, 'payment-2');
  assert.equal(olderPage.transactions[0].date.toISOString(), '2026-11-04T18:00:00.000Z');

  const multipleDays = await service.getUserLedger(
    { role: UserRole.USER, userId: 'customer' },
    'customer',
    { startDate: '2026-11-05', endDate: '2026-11-08' },
  );
  assert.equal(multipleDays.transactions[0].date.toISOString(), '2026-11-04T18:00:00.000Z');

  for (const [page, expectedId, expectedBalance] of [
    [1, 'payment-2', '-900'],
    [2, 'payment-3', '-400'],
  ]) {
    const paginated = await service.getUserLedger(
      { role: UserRole.USER, userId: 'customer' },
      'customer',
      { startDate: '2026-11-08', endDate: '2026-11-08', page, limit: 1 },
    );
    assert.equal(paginated.transactions[0].transactionType, 'Opening');
    assert.equal(paginated.transactions[1].id, expectedId);
    assert.equal(paginated.transactions[1].balance.toString(), expectedBalance);
  }
  const fullReport = await service.getUserLedger(
    { role: UserRole.USER, userId: 'customer' },
    'customer',
    { startDate: '2026-11-08', endDate: '2026-11-08', limit: 1, includeAllTransactions: true },
  );
  assert.deepEqual(fullReport.transactions.map(({ id }) => id), ['opening-balance', 'payment-2', 'payment-3']);
  assert.equal(fullReport.transactions[0].date.toISOString(), '2026-11-07T18:00:00.000Z');

  const pdfUtils = require('../dist/app/utils/bookingInvoicePdf');
  const { UserLedgerController } = require('../dist/app/modules/user-ledger/user-ledger.controller');
  let pdfHtml;
  t.mock.method(pdfUtils, 'generateBookingInvoicePdfFromHtml', async (html) => {
    pdfHtml = html;
    return Buffer.from('%PDF-test');
  });
  let sentPdf;
  const response = {
    set(headers) { assert.equal(headers['Content-Type'], 'application/pdf'); },
    send(pdf) { sentPdf = pdf; },
  };
  await new UserLedgerController(service).downloadUserLedgerReport(
    { role: UserRole.USER, userId: 'customer' },
    response,
    'customer',
    undefined,
    '2026-11-08',
  );
  assert.equal(sentPdf.toString(), '%PDF-test');
  const tableBody = pdfHtml.split('<tbody>')[1].split('</tbody>')[0];
  const openingIndex = tableBody.indexOf('Opening Balance');
  const invoiceIndex = tableBody.indexOf('invoice');
  const payment2Index = tableBody.indexOf('payment-2');
  const payment3Index = tableBody.indexOf('payment-3');
  assert.ok(openingIndex >= 0 && openingIndex < invoiceIndex);
  assert.ok(invoiceIndex < payment2Index && payment2Index < payment3Index);
  assert.match(tableBody, /05 Nov 2026, 16:02:00/);
  assert.match(tableBody, /08 Nov 2026, 13:25:00/);
  assert.match(tableBody, /৳ 2,000\.00/);
  assert.match(tableBody, /<td class="number">—<\/td>/);

  groups[0].payments.push(
    transaction('payment-la-before-start', '2026-11-08T00:30:00Z', '0', '300', 'America/Los_Angeles'),
  );
  const timezoneReport = await service.getUserLedger(
    { role: UserRole.USER, userId: 'customer' },
    'customer',
    {
      startDate: '2026-11-08',
      endDate: '2026-11-08',
    },
  );
  assert.equal(timezoneReport.summary.openingBalance.toString(), '-800');

  service.getInvoiceGroups = async () => [{
    invoice: transaction('la-invoice', '2026-11-08T15:00:00Z', '100', '0', 'America/Los_Angeles'),
    payments: [],
    refunds: [],
  }];
  const laReport = await service.getUserLedger(
    { role: UserRole.USER, userId: 'customer' },
    'customer',
    { startDate: '2026-11-08', endDate: '2026-11-08' },
  );
  const laOpening = laReport.transactions[0];
  assert.equal(laOpening.timezone, 'America/Los_Angeles');
  assert.equal(laOpening.date.toISOString(), '2026-11-08T08:00:00.000Z');
  const openingDateParts = new Intl.DateTimeFormat('en-US', {
    timeZone: laOpening.timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(laOpening.date);
  assert.equal(
    `${openingDateParts.find(({ type }) => type === 'year').value}-${openingDateParts.find(({ type }) => type === 'month').value}-${openingDateParts.find(({ type }) => type === 'day').value}`,
    '2026-11-08',
  );
  await new UserLedgerController(service).downloadUserLedgerReport(
    { role: UserRole.USER, userId: 'customer' },
    response,
    'customer',
    '2026-11-08',
    '2026-11-08',
  );
  assert.match(pdfHtml, /08 Nov 2026, 07:00:00/);

  const emptyReport = await service.getUserLedger(
    { role: UserRole.USER, userId: 'customer' },
    'customer',
    { startDate: '2026-11-09', endDate: '2026-11-09' },
  );
  assert.equal(emptyReport.transactions.length, 1);
  assert.equal(emptyReport.transactions[0].date.toISOString(), '2026-11-09T08:00:00.000Z');
  assert.equal(emptyReport.transactions[0].balance.toString(), '-100');
});
