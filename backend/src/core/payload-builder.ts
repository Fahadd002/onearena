import { InitiatePaymentRequest } from "../types/sslCommerz";


export function buildInitiatePayload(
  data: InitiatePaymentRequest,
  credentials: { store_id: string; store_passwd: string },
): Record<string, string | number> {
  const { store_id, store_passwd } = credentials;

  const base = {
    store_id,
    store_passwd,
    total_amount: data.total_amount,
    currency: data.currency,
    tran_id: data.tran_id,
    product_category: data.product_category,
    success_url: data.success_url,
    fail_url: data.fail_url,
    cancel_url: data.cancel_url,
    ipn_url: data.ipn_url ?? '',
    multi_card_name: data.multi_card_name ?? '',
    allowed_bin: data.allowed_bin ?? '',
    emi_option: data.emi_option ?? 0,
    emi_max_inst_option: data.emi_max_inst_option ?? '',
    emi_selected_inst: data.emi_selected_inst ?? '',
    emi_allow_only: data.emi_allow_only ?? '',
    cus_name: data.cus_name,
    cus_email: data.cus_email,
    cus_add1: data.cus_add1,
    cus_add2: data.cus_add2 ?? '',
    cus_city: data.cus_city,
    cus_state: data.cus_state ?? '',
    cus_postcode: data.cus_postcode,
    cus_country: data.cus_country,
    cus_phone: data.cus_phone,
    cus_fax: data.cus_fax ?? '',
    shipping_method: data.shipping_method ?? 'NO',
    num_of_item: data.num_of_item ?? 1,
    ship_name: data.ship_name ?? '',
    ship_add1: data.ship_add1 ?? '',
    ship_add2: data.ship_add2 ?? '',
    ship_city: data.ship_city ?? '',
    ship_state: data.ship_state ?? '',
    ship_postcode: data.ship_postcode ?? '',
    ship_country: data.ship_country ?? '',
    product_name: data.product_name,
    product_profile: data.product_profile,
    product_amount: data.product_amount ?? '',
    vat: data.vat ?? '',
    discount_amount: data.discount_amount ?? '',
    convenience_fee: data.convenience_fee ?? '',
    cart: data.cart ?? '',
    value_a: data.value_a ?? '',
    value_b: data.value_b ?? '',
    value_c: data.value_c ?? '',
    value_d: data.value_d ?? '',
  };

  // Only include fields with non-empty values
  const result: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(base)) {
    if (value !== '' && value !== undefined && value !== null) {
      result[key] = value;
    }
  }
  return result;
}