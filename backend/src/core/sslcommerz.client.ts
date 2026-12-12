import { httpCall } from './http-client';
import { buildInitiatePayload } from './payload-builder';
import { BASE_URLS, VALIDATION_URL } from '../config/sslcommerz-endpoints';
import {
  SSLCommerzConfig,
  InitiatePaymentRequest,
  InitiatePaymentResponse,
  ValidatePaymentResponse,
  InitiateRefundRequest,
  RefundResponse,
  RefundQueryResponse,
  TransactionQueryBySessionResponse,
  TransactionQueryByTranIdResponse,
  IpnPayload,
} from '../types/sslCommerz';

export class SSLCommerzError extends Error {
  constructor(
    message: string,
    public readonly apiStatus?: string,
    public readonly raw?: unknown,
  ) {
    super(message);
    this.name = 'SSLCommerzError';
  }
}

export class SSLCommerzClient {
  private readonly env: 'sandbox' | 'live';
  private readonly storeId: string;
  private readonly storePassword: string;
  private readonly timeoutMs: number;

  constructor(config: SSLCommerzConfig) {
    this.env = config.environment ?? 'sandbox';
    this.storeId = config.storeId;
    this.storePassword = config.storePassword;
    this.timeoutMs = config.timeoutMs ?? 30_000;
  }

  async initiatePayment( data: InitiatePaymentRequest): Promise<InitiatePaymentResponse> {
    const payload = buildInitiatePayload(data, { store_id: this.storeId,   store_passwd: this.storePassword });
    const res = await httpCall<InitiatePaymentResponse>({
      url: BASE_URLS[this.env].payment,
      method: 'POST',
      params: payload,
      timeoutMs: this.timeoutMs,
    });

    if (res.status !== 'SUCCESS' || !res.GatewayPageURL) {
      throw new SSLCommerzError(
        `Payment initiation failed: ${res.failedreason ?? 'unknown'}`,
        res.status,
        res,
      );
    }
    return res;
  }

  async validatePayment(valId: string): Promise<ValidatePaymentResponse> {
    const res = await httpCall<ValidatePaymentResponse>({
      url: VALIDATION_URL[this.env],
      method: 'GET',
      params: {
        val_id: valId,
        store_id: this.storeId,
        store_passwd: this.storePassword,
        format: 'json',
        v: 1,
      },
      timeoutMs: this.timeoutMs,
    });

    if (res.APIConnect !== 'DONE') {
      throw new SSLCommerzError(
        `SSLCommerz API connection failed: ${res.APIConnect}`,
        res.APIConnect,
        res,
      );
    }

    if (res.status !== 'VALID' && res.status !== 'VALIDATED') {
      throw new SSLCommerzError(
        `Validation failed: ${res.status}`,
        res.status,
        res,
      );
    }
    
    return res;
  }

  async initiateRefund(data: InitiateRefundRequest): Promise<RefundResponse> {
    const res = await httpCall<RefundResponse>({
      url: BASE_URLS[this.env].validator,
      method: 'GET',
      params: {
        bank_tran_id: data.bank_tran_id,
        refund_trans_id: data.refund_trans_id,
        refund_amount: data.refund_amount,
        refund_remarks: data.refund_remarks,
        refe_id: data.refe_id,
        store_id: this.storeId,
        store_passwd: this.storePassword,
        format: 'json',
        v: 1,
      },
      timeoutMs: this.timeoutMs,
    });

    if (res.APIConnect !== 'DONE') {
      throw new SSLCommerzError(
        `Refund API connection failed: ${res.APIConnect}`,
        res.APIConnect,
        res,
      );
    }

    if (res.status !== 'success') {
      throw new SSLCommerzError(
        `Refund failed: ${res.errorReason ?? res.status}`,
        res.APIConnect,
        res,
      );
    }
    return res;
  }

  async queryRefund(refundRefId: string): Promise<RefundQueryResponse> {
    return httpCall<RefundQueryResponse>({
      url: BASE_URLS[this.env].validator,
      method: 'GET',
      params: {
        refund_ref_id: refundRefId,
        store_id: this.storeId,
        store_passwd: this.storePassword,
        format: 'json',
      },
      timeoutMs: this.timeoutMs,
    });
  }

  async queryBySession(
    sessionkey: string,
  ): Promise<TransactionQueryBySessionResponse> {
    return httpCall<TransactionQueryBySessionResponse>({
      url: BASE_URLS[this.env].validator,
      method: 'GET',
      params: {
        sessionkey,
        store_id: this.storeId,
        store_passwd: this.storePassword,
        format: 'json',
      },
      timeoutMs: this.timeoutMs,
    });
  }

  async queryByTranId(
    tranId: string,
  ): Promise<TransactionQueryByTranIdResponse> {
    return httpCall<TransactionQueryByTranIdResponse>({
      url: BASE_URLS[this.env].validator,
      method: 'GET',
      params: {
        tran_id: tranId,
        store_id: this.storeId,
        store_passwd: this.storePassword,
        format: 'json',
      },
      timeoutMs: this.timeoutMs,
    });
  }

  async verifyIpn(
    ipn: IpnPayload,
    expected: { tran_id: string; amount: string; currency: string },
  ): Promise<ValidatePaymentResponse> {
    if (ipn.status !== 'VALID') {
      throw new SSLCommerzError(
        `IPN status not VALID: ${ipn.status}`,
        ipn.status,
      );
    }
    if (ipn.tran_id !== expected.tran_id) {
      throw new SSLCommerzError(
        `IPN tran_id mismatch: ${ipn.tran_id} vs ${expected.tran_id}`,
      );
    }

    const validation = await this.validatePayment(ipn.val_id);

    const incoming = Number(validation.amount);
    const expectedAmt = Number(expected.amount);
    if (!Number.isFinite(incoming) || Math.abs(incoming - expectedAmt) > 0.01) {
      throw new SSLCommerzError(
        `Amount mismatch: got ${validation.amount}, expected ${expected.amount}`,
      );
    }
    if (validation.currency !== expected.currency) {
      throw new SSLCommerzError(
        `Currency mismatch: got ${validation.currency}, expected ${expected.currency}`,
      );
    }

    return validation;
  }
}