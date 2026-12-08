/**
 * Formatea un monto numérico a moneda mexicana ($1,250.00).
 */
export function formatCurrencyMXN(
  amount: number | string | null | undefined,
): string {
  if (amount === null || amount === undefined || amount === '') {
    return '$0.00';
  }

  const parsed = typeof amount === 'string' ? Number(amount.trim()) : amount;
  if (!Number.isFinite(parsed)) {
    return '$0.00';
  }

  const rounded = Math.round(parsed * 100) / 100;
  const isNegative = rounded < 0;
  const absValue = Math.abs(rounded);
  const [integerPart, decimalPart] = absValue.toFixed(2).split('.');
  const formattedInteger = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');

  return `${isNegative ? '-' : ''}$${formattedInteger}.${decimalPart}`;
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Convierte una fecha YYYY-MM-DD, YYYY-MM-DD HH:mm:ss, ISO-8601 o Date a DD/MM/YYYY.
 */
export function formatDateShort(
  value: string | Date | null | undefined,
): string {
  if (!value) {
    return '';
  }

  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) {
      return '';
    }
    const day = String(value.getDate()).padStart(2, '0');
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const year = value.getFullYear();
    return `${day}/${month}/${year}`;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return '';
  }

  const match = /^(\d{4})-(\d{2})-(\d{2})(?:[T\s].*)?$/.exec(trimmed);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    if (!isValidCalendarDate(year, month, day)) {
      return '';
    }
    return `${match[3]}/${match[2]}/${match[1]}`;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return '';
  }

  const day = String(parsed.getDate()).padStart(2, '0');
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const year = parsed.getFullYear();
  return `${day}/${month}/${year}`;
}

/**
 * Normaliza un SKU eliminando espacios y convirtiendo a mayúsculas.
 */
export function normalizeSku(sku: string | null | undefined): string {
  if (typeof sku !== 'string') {
    return '';
  }
  return sku.trim().replace(/\s+/g, '').toUpperCase();
}

/**
 * Normaliza un RFC eliminando espacios y guiones y convirtiendo a mayúsculas.
 */
export function normalizeRfc(rfc: string | null | undefined): string {
  if (typeof rfc !== 'string') {
    return '';
  }
  return rfc.trim().replace(/[\s-]+/g, '').toUpperCase();
}
