import status from 'http-status';
import AppError from '../../config/errorHelpers/AppError';

export function generateNumberCode(size: number, currentValue: string): string {
  let current = 0;
  if (currentValue && currentValue.trim() !== '') {
    const parsed = Number.parseInt(currentValue, 10);
    current = Number.isNaN(parsed) ? 0 : parsed;
  }

  const next = current + 1;
  const code = String(next);
  if (code.length > size) {
    throw new AppError(status.BAD_REQUEST, 'Generated number exceeds max size limit.');
  }

  return code.padStart(size, '0');
}

export function nextCodeFromRows(codes: string[], size: number): string {
  const max = codes.reduce((m, code) => {
    const n = Number.parseInt(code, 10);
    if (Number.isNaN(n)) return m;
    return n > m ? n : m;
  }, 0);
  return generateNumberCode(size, String(max));
}
