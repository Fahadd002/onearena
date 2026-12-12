import { httpClient } from '@/lib/axios/httpClient';
import { API_ENDPOINTS } from '@/lib/api/config';
import type {
  ValidatePaymentResponse,
  InitiateRefundRequest,
  RefundResponse,
  RefundQueryResponse,
  TransactionQueryBySessionResponse,
  TransactionQueryByTranIdResponse,
} from '@/types/sslcommerz';

function replaceUrlParams(url: string, params: Record<string, string>): string {
  return url.replace(/:(\w+)/g, (_, key) => params[key] ?? '');
}

export const sslcommerzApi = {
  async validatePayment(
    valId: string,
  ): Promise<ValidatePaymentResponse> {
    const url = replaceUrlParams(API_ENDPOINTS.payments.subscriptionPayment.validate, {
      valId,
    });
    const response = await httpClient.get<ValidatePaymentResponse>(url);
    return response.data;
  },

  async queryTransactionBySession(
    sessionKey: string,
  ): Promise<TransactionQueryBySessionResponse> {
    const url = replaceUrlParams(
      API_ENDPOINTS.payments.subscriptionPayment.querySession,
      { sessionKey },
    );
    const response = await httpClient.get<TransactionQueryBySessionResponse>(url);
    return response.data;
  },

  async queryTransactionByTranId(
    tranId: string,
  ): Promise<TransactionQueryByTranIdResponse> {
    const url = replaceUrlParams(
      API_ENDPOINTS.payments.subscriptionPayment.queryTransaction,
      { tranId },
    );
    const response = await httpClient.get<TransactionQueryByTranIdResponse>(url);
    return response.data;
  },

  async initiateRefund(
    data: InitiateRefundRequest,
  ): Promise<RefundResponse> {
    const response = await httpClient.post<RefundResponse>(
      '/api/v1/sslcommerz/refund/initiate',
      data,
    );
    return response.data;
  },

  async queryRefund(
    refundRefId: string,
  ): Promise<RefundQueryResponse> {
    const response = await httpClient.get<RefundQueryResponse>(
      `/api/v1/sslcommerz/refund/query/${refundRefId}`,
    );
    return response.data;
  },
};