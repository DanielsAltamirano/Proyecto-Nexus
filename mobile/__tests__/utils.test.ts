import {
  formatCurrencyMXN,
  formatDateShort,
  normalizeRfc,
  normalizeSku,
} from '../src/utils/formatters';
import {
  isPositiveAmount,
  isValidCedulaMedica,
  isValidEmail,
  isValidPhoneMX,
  isValidRfc,
} from '../src/utils/validators';

describe('formatters', () => {
  describe('formatCurrencyMXN', () => {
    it('formats positive numbers with commas and two decimals', () => {
      expect(formatCurrencyMXN(1250)).toBe('$1,250.00');
      expect(formatCurrencyMXN(45.5)).toBe('$45.50');
      expect(formatCurrencyMXN('1234567.89')).toBe('$1,234,567.89');
      expect(formatCurrencyMXN(0)).toBe('$0.00');
    });

    it('formats negative numbers and handles invalid inputs safely', () => {
      expect(formatCurrencyMXN(-150.5)).toBe('-$150.50');
      expect(formatCurrencyMXN(-0.001)).toBe('$0.00');
      expect(formatCurrencyMXN(null)).toBe('$0.00');
      expect(formatCurrencyMXN(undefined)).toBe('$0.00');
      expect(formatCurrencyMXN('')).toBe('$0.00');
      expect(formatCurrencyMXN('abc')).toBe('$0.00');
      expect(formatCurrencyMXN(Number.NaN)).toBe('$0.00');
    });
  });

  describe('formatDateShort', () => {
    it('formats YYYY-MM-DD and ISO strings into DD/MM/YYYY', () => {
      expect(formatDateShort('2026-12-01')).toBe('01/12/2026');
      expect(formatDateShort('2026-01-05 14:30:00')).toBe('05/01/2026');
      expect(formatDateShort('2026-12-07T18:07:05.000000Z')).toBe('07/12/2026');
      expect(formatDateShort('2024-02-29')).toBe('29/02/2024');
    });

    it('formats Date objects and rejects invalid dates', () => {
      expect(formatDateShort(new Date(2026, 10, 9))).toBe('09/11/2026');
      expect(formatDateShort('2026-02-30')).toBe('');
      expect(formatDateShort('2026-13-01')).toBe('');
      expect(formatDateShort('not-a-date')).toBe('');
      expect(formatDateShort('')).toBe('');
      expect(formatDateShort(null)).toBe('');
      expect(formatDateShort(undefined)).toBe('');
    });
  });

  describe('normalizeSku', () => {
    it('trims, removes internal spaces, and uppercases SKU', () => {
      expect(normalizeSku('  med-001 ')).toBe('MED-001');
      expect(normalizeSku('nx 123 ab')).toBe('NX123AB');
      expect(normalizeSku(null)).toBe('');
      expect(normalizeSku('   ')).toBe('');
    });
  });

  describe('normalizeRfc', () => {
    it('trims, removes spaces/hyphens, and uppercases RFC', () => {
      expect(normalizeRfc(' xaxx-010101-000 ')).toBe('XAXX010101000');
      expect(normalizeRfc('abc 900101 xy1')).toBe('ABC900101XY1');
      expect(normalizeRfc(undefined)).toBe('');
    });
  });
});

describe('validators', () => {
  describe('isValidRfc', () => {
    it('accepts 12 or 13 alphanumeric characters', () => {
      expect(isValidRfc('XAXX010101000')).toBe(true);
      expect(isValidRfc('  tech010203ab1  ')).toBe(true);
      expect(isValidRfc('TEC010203AB1')).toBe(true);
    });

    it('rejects invalid length, symbols, or empty values', () => {
      expect(isValidRfc('SHORT123')).toBe(false);
      expect(isValidRfc('XAXX0101010001')).toBe(false);
      expect(isValidRfc('XAXX-010101-00')).toBe(false);
      expect(isValidRfc('')).toBe(false);
      expect(isValidRfc(null)).toBe(false);
    });
  });

  describe('isValidEmail', () => {
    it('validates well-formed emails and rejects invalid ones', () => {
      expect(isValidEmail('admin@nexuserp.com')).toBe(true);
      expect(isValidEmail('  ventas.norte@clinica.mx  ')).toBe(true);
      expect(isValidEmail('sin-arroba.com')).toBe(false);
      expect(isValidEmail('usuario@dominio')).toBe(false);
      expect(isValidEmail('usuario @dominio.com')).toBe(false);
      expect(isValidEmail('')).toBe(false);
      expect(isValidEmail(undefined)).toBe(false);
    });
  });

  describe('isValidPhoneMX', () => {
    it('accepts 10-digit Mexican phone numbers', () => {
      expect(isValidPhoneMX('4431234567')).toBe(true);
      expect(isValidPhoneMX('(443) 123-4567')).toBe(true);
      expect(isValidPhoneMX('443-123-4567')).toBe(true);
    });

    it('rejects wrong digit counts or non-numeric characters', () => {
      expect(isValidPhoneMX('443123456')).toBe(false);
      expect(isValidPhoneMX('44312345678')).toBe(false);
      expect(isValidPhoneMX('443123456a')).toBe(false);
      expect(isValidPhoneMX('')).toBe(false);
      expect(isValidPhoneMX(null)).toBe(false);
    });
  });

  describe('isValidCedulaMedica', () => {
    it('requires at least 4 non-whitespace characters', () => {
      expect(isValidCedulaMedica('CED1')).toBe(true);
      expect(isValidCedulaMedica('  CED-998877  ')).toBe(true);
      expect(isValidCedulaMedica('123')).toBe(false);
      expect(isValidCedulaMedica('   a   ')).toBe(false);
      expect(isValidCedulaMedica('')).toBe(false);
      expect(isValidCedulaMedica(undefined)).toBe(false);
    });
  });

  describe('isPositiveAmount', () => {
    it('returns true only for finite positive amounts', () => {
      expect(isPositiveAmount(0.01)).toBe(true);
      expect(isPositiveAmount(1200)).toBe(true);
      expect(isPositiveAmount('250.75')).toBe(true);
      expect(isPositiveAmount(0)).toBe(false);
      expect(isPositiveAmount('0')).toBe(false);
      expect(isPositiveAmount(-50)).toBe(false);
      expect(isPositiveAmount('-10.5')).toBe(false);
      expect(isPositiveAmount('')).toBe(false);
      expect(isPositiveAmount('abc')).toBe(false);
      expect(isPositiveAmount(Number.POSITIVE_INFINITY)).toBe(false);
      expect(isPositiveAmount(null)).toBe(false);
    });
  });
});
