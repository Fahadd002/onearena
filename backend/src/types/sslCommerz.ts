// ─── Environment ───────────────────────────────────────────────
export type SSLCommerzEnvironment = 'sandbox' | 'live';

export type ProductProfile =  'general'
    | 'physical-goods'
    | 'non-physical-goods'
    | 'airline-tickets'
    | 'travel-vertical'
    | 'telecom-vertical';


export interface CartItem {
  sku?: string;
  product: string;
  quantity: string | number;
  amount: string | number;
  unitPrice?: string;
}
// ─── Initiate Payment ─────────────────────────────────────────
export interface InitiatePaymentRequest {
  // Required
  total_amount: number | string;
  currency: string;
  tran_id: string;
  product_category: string;
  success_url: string;
  fail_url: string;
  cancel_url: string;

  // Optional but recommended
  ipn_url?: string;
  multi_card_name?: string;
  allowed_bin?: string;

  // EMI
  emi_option?: 0 | 1;
  emi_max_inst_option?: number;
  emi_selected_inst?: number;
  emi_allow_only?: 0 | 1;

  // Customer
  cus_name: string;
  cus_email: string;
  cus_add1: string;
  cus_add2?: string;
  cus_city: string;
  cus_state?: string;
  cus_postcode: string;
  cus_country: string;
  cus_phone: string;
  cus_fax?: string;

  // Shipment
  shipping_method?: string;
  num_of_item?: number;
  ship_name?: string;
  ship_add1?: string;
  ship_add2?: string;
  ship_city?: string;
  ship_state?: string;
  ship_postcode?: string;
  ship_country?: string;

  // Product
  product_name: string;
  product_profile:ProductProfile,
   
  product_amount?: number | string;
  vat?: number | string;
  discount_amount?: number | string;
  convenience_fee?: number | string;
  cart?: string;

  // Custom
  value_a?: string;
  value_b?: string;
  value_c?: string;
  value_d?: string;
}

export interface InitiatePaymentResponse {
  status: 'SUCCESS' | 'FAILED';
  failedreason?: string;
  sessionkey?: string;
  gw?: Record<string, string>;
  GatewayPageURL?: string;
  redirectGatewayURL?: string;
  storeBanner?: string;
  storeLogo?: string;
  desc?: Array<{
    name: string;
    type: string;
    logo: string;
    gw: string;
    r_flag?: string;
    redirectGatewayURL?: string;
  }>;
  is_direct_pay_enable?: string;
}

// ─── IPN Payload ──────────────────────────────────────────────
export interface IpnPayload {
  status: 'VALID' | 'FAILED' | 'CANCELLED' | 'EXPIRED' | 'UNATTEMPTED';
  tran_date: string;
  tran_id: string;
  val_id: string;
  amount: string;
  store_amount: string;
  card_type: string;
  card_no: string;
  currency: string;
  bank_tran_id: string;
  card_issuer: string;
  card_brand: string;
  card_issuer_country: string;
  card_issuer_country_code: string;
  currency_type: string;
  currency_amount: string;
  currency_rate?: string;
  base_fair?: string;
  value_a?: string;
  value_b?: string;
  value_c?: string;
  value_d?: string;
  verify_sign: string;
  verify_key: string;
  risk_level: 0 | 1;
  risk_title: string;
  store_id?: string;
  cus_fax?: string;
  [key: string]: string | number | undefined;
}

// ─── Validation ───────────────────────────────────────────────
export interface ValidatePaymentResponse {
  status: 'VALID' | 'VALIDATED' | 'INVALID_TRANSACTION' | 'FAILED';
  tran_date: string;
  tran_id: string;
  val_id: string;
  amount: string;
  store_amount: string;
  currency: string;
  bank_tran_id: string;
  card_type: string;
  card_no: string;
  card_issuer: string;
  card_brand: string;
  card_issuer_country: string;
  card_issuer_country_code: string;
  currency_type: string;
  currency_amount: string;
  currency_rate: string;
  base_fair: string;
  value_a?: string;
  value_b?: string;
  value_c?: string;
  value_d?: string;
  emi_instalment?: string;
  emi_amount?: string;
  risk_title?: string;
  risk_level?: 0 | 1;
  APIConnect: string;
  validated_on?: string;
  gw_version?: string;
}

// ─── Refund ───────────────────────────────────────────────────
export interface InitiateRefundRequest {
  bank_tran_id: string;
  refund_trans_id: string;
  refund_amount: number | string;
  refund_remarks: string;
  refe_id?: string;
}

export interface RefundResponse {
  APIConnect: string;
  bank_tran_id?: string;
  trans_id?: string;
  refund_ref_id?: string;
  status?: 'success' | 'failed' | 'processing';
  errorReason?: string;
}

export interface RefundQueryResponse {
  APIConnect: string;
  bank_tran_id?: string;
  tran_id?: string;
  refund_ref_id?: string;
  initiated_on?: string;
  refunded_on?: string;
  status?: 'refunded' | 'processing' | 'cancelled';
  errorReason?: string;
}

// ─── Transaction Query ────────────────────────────────────────
export interface TransactionQueryBySessionResponse {
  APIConnect: string;
  status: 'VALID' | 'VALIDATED' | 'PENDING' | 'FAILED';
  sessionkey: string;
  tran_date?: string;
  tran_id?: string;
  val_id?: string;
  amount?: string;
  store_amount?: string;
  bank_tran_id?: string;
  card_type?: string;
  card_no?: string;
  card_issuer?: string;
  card_brand?: string;
  card_issuer_country?: string;
  card_issuer_country_code?: string;
  currency_type?: string;
  currency_amount?: string;
  currency_rate?: string;
  base_fair?: string;
  risk_title?: string;
  risk_level?: 0 | 1;
  [key: string]: unknown;
}

export interface TransactionElement {
  val_id: string;
  status: 'VALID' | 'VALIDATED' | 'PENDING' | 'FAILED';
  tran_date: string;
  tran_id: string;
  amount: string;
  store_amount: string;
  bank_tran_id: string;
  card_type: string;
  card_no: string;
  card_issuer: string;
  card_brand: string;
  card_issuer_country: string;
  card_issuer_country_code: string;
  currency: string;
  risk_title: string;
  risk_level: 0 | 1;
  error: string;
  [key: string]: unknown;
}

export interface TransactionQueryByTranIdResponse {
  APIConnect: string;
  no_of_trans_found?: number;
  element?: TransactionElement[];
}

// ─── Client Config ────────────────────────────────────────────
export interface SSLCommerzConfig {
  storeId: string;
  storePassword: string;
  environment?: SSLCommerzEnvironment;
  timeoutMs?: number;
}