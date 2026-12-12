import { createHash } from 'node:crypto';
import config from '../../../config/index';
import { IpnStatus } from '../../../generated/prisma/enums';

export function verifyIpnHash(payload: Record<string, string>, storePassword: string): boolean {
  const providedSign = payload.verify_sign;
  const verifyKey = payload.verify_key;

  if (!providedSign || !verifyKey) {
    return false;
  }

  const keys = verifyKey.split(',').map(k => k.trim()).filter(Boolean);
  const sortedKeys = [...keys, 'store_passwd'].sort();

  const hashString = sortedKeys
    .map(key => {
      if (key === 'store_passwd') {
        return `${key}=${createHash('md5').update(storePassword).digest('hex')}`;
      }
      return `${key}=${payload[key] ?? ''}`;
    })
    .join('&');

  const expectedSign = createHash('md5').update(hashString).digest('hex');

  return expectedSign === providedSign;
}

export function isValidIpnStatus(status: string): status is IpnStatus {
  return Object.values(IpnStatus).includes(status as IpnStatus);
}

export function getIpnAllowList(): string[] {
  return config.sslcommerzIpnAllowList ?? [];
}

export function isIpnIpAllowed(clientIp: string): boolean {
  const allowList = getIpnAllowList();
  if (allowList.length === 0) return true; // Allow all if not configured
  return allowList.includes(clientIp);
}