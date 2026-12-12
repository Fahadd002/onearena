import httpStatus from 'http-status';
import config from '../../config/index';
import AppError from '../../config/errorHelpers/AppError';
import { SSLCommerzClient } from '../../core/sslcommerz.client';

/**
 * Validates that SSLCommerz gateway credentials and required config are present.
 */
export function validateSslCommerzConfig(): void {
  if (!config.sslcommerzStoreId || !config.sslcommerzStorePassword) {
    throw new AppError(httpStatus.INTERNAL_SERVER_ERROR, 'SSLCommerz credentials not configured');
  }
  if (!config.defaultCurrency || !config.defaultCountry) {
    throw new AppError(httpStatus.INTERNAL_SERVER_ERROR, 'SSLCommerz default currency/country not configured');
  }
}

/**
 * Returns and validates the SSLCommerz callback base URL.
 */
export function getSslCommerzCallbackBase(): string {
  const value = config.sslcommerzCallbackBaseUrl;
  if (!value) {
    throw new AppError(httpStatus.INTERNAL_SERVER_ERROR, 'SSLCommerz callback URL not configured');
  }
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new AppError(httpStatus.INTERNAL_SERVER_ERROR, 'Invalid SSLCommerz callback URL');
  }
  const isDev = config.env === 'development';
  if ((!isDev && url.protocol !== 'https:') || url.username || url.password || url.search || url.hash ||
    url.pathname.replace(/\/+$/, '') !== `/${config.apiPrefix}`) {
    throw new AppError(httpStatus.INTERNAL_SERVER_ERROR, 'SSLCommerz callback URL must be an HTTPS API base URL (or HTTP in development)');
  }
  try {
    const frontend = new URL(config.frontendUrl);
    if (!['http:', 'https:'].includes(frontend.protocol)) throw new Error('Invalid protocol');
  } catch {
    throw new AppError(httpStatus.INTERNAL_SERVER_ERROR, 'Invalid frontend URL for SSLCommerz returns');
  }
  return url.toString().replace(/\/+$/, '');
}

/**
 * Creates an SSLCommerz gateway client from configuration.
 */
export function createSslCommerzClient(): SSLCommerzClient {
  return new SSLCommerzClient({
    storeId: config.sslcommerzStoreId || '',
    storePassword: config.sslcommerzStorePassword || '',
    environment: config.sslcommerzIsLive ? 'live' : 'sandbox',
    timeoutMs: 30_000,
  });
}
