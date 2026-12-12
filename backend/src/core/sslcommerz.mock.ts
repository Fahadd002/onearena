/**
 * Mock SSLCommerz Client for Testing
 * 
 * This module provides mock implementations of SSLCommerz API calls.
 * Useful for testing the payment flow without network access to SSLCommerz.
 * 
 * To enable mocking:
 * 1. Set environment variable: SSLCOMMERZ_MOCK=true
 * 2. Or manually import this in tests
 */

export interface MockOptions {
  failureRate?: number; // 0-1, e.g., 0.1 = 10% fail
  delayMs?: number;     // Simulate network delay
}

const globalMockOptions: MockOptions = {
  failureRate: 0,
  delayMs: 100,
};

export function configureMock(options: Partial<MockOptions>) {
  Object.assign(globalMockOptions, options);
}

export async function mockInitiatePayment(data: Record<string, any>) {
  await delay(globalMockOptions.delayMs || 0);

  // Simulate random failures based on failureRate
  if (Math.random() < (globalMockOptions.failureRate || 0)) {
    throw new Error('Mock: Simulated SSLCommerz API failure');
  }

  // Success response
  return {
    status: 'SUCCESS',
    GatewayPageURL: `https://sandbox.sslcommerz.com/test-gateway/checkout/${data.tran_id}`,
    sessionkey: `MOCK_SESSION_${Date.now()}_${data.tran_id}`,
    redirectGatewayURL: `https://sandbox.sslcommerz.com/test-gateway/checkout/${data.tran_id}`,
  };
}

export async function mockValidatePayment(valId: string) {
  await delay(globalMockOptions.delayMs || 0);

  if (Math.random() < (globalMockOptions.failureRate || 0)) {
    throw new Error('Mock: Simulated validation failure');
  }

  return {
    APIConnect: 'DONE',
    status: 'VALID',
    transactionStatus: 'VALID',
    amount: '100.00',
    currency: 'BDT',
    card_type: 'VISA',
    card_number: 'XXXXXXXXXXXX1234',
    tran_id: `MOCK_TRAN_${Date.now()}`,
    val_id: valId,
    card_issuer: 'MOCK_BANK',
    card_issuer_code: '001',
    card_brand: 'VISA',
    risk_level: '0',
    risk_title: 'Safe',
    base_fair: '0.00',
    value_a: `INVOICE_${Date.now()}`,
    value_b: `USER_${Date.now()}`,
    value_c: 'mock-ref',
    value_d: 'mock-data',
    cus_name: 'Mock Customer',
    cus_email: 'mock@example.com',
    cus_phone: '01700000000',
    store_id: 'mock-store-id',
  };
}

export async function mockInitiateRefund(data: Record<string, any>) {
  await delay(globalMockOptions.delayMs || 0);

  if (Math.random() < (globalMockOptions.failureRate || 0)) {
    throw new Error('Mock: Simulated refund failure');
  }

  return {
    APIConnect: 'DONE',
    status: 'success',
    refund_ref_id: `MOCK_REFUND_${Date.now()}`,
    refund_amount: data.refund_amount,
    base_fair: '0.00',
    value_a: data.refe_id || 'mock-ref',
  };
}

export async function mockQueryRefund(refundRefId: string) {
  await delay(globalMockOptions.delayMs || 0);

  return {
    APIConnect: 'DONE',
    status: 'success',
    refund_ref_id: refundRefId,
    refund_status: 'Refunded',
    refund_amount: '100.00',
  };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Example usage in tests:
 * 
 * import { configureMock, mockInitiatePayment } from './sslcommerz.mock';
 * 
 * describe('Subscription Payment', () => {
 *   beforeEach(() => {
 *     configureMock({ failureRate: 0, delayMs: 50 });
 *   });
 * 
 *   it('should initiate payment successfully', async () => {
 *     const result = await mockInitiatePayment({
 *       store_id: 'test',
 *       tran_id: 'TXN_123',
 *       total_amount: '100',
 *     });
 *     expect(result.status).toBe('SUCCESS');
 *     expect(result.GatewayPageURL).toBeDefined();
 *   });
 * 
 *   it('should validate payment successfully', async () => {
 *     const result = await mockValidatePayment('VAL_123');
 *     expect(result.status).toBe('VALID');
 *   });
 * });
 */
