/**
 * Valida que un RFC tenga entre 12 y 13 caracteres alfanuméricos.
 */
export function isValidRfc(rfc: string | null | undefined): boolean {
  if (typeof rfc !== 'string') {
    return false;
  }
  const normalized = rfc.trim().toUpperCase();
  return /^[A-Z0-9]{12,13}$/.test(normalized);
}

/**
 * Valida el formato básico de un correo electrónico.
 */
export function isValidEmail(email: string | null | undefined): boolean {
  if (typeof email !== 'string') {
    return false;
  }
  const trimmed = email.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}

/**
 * Valida un número telefónico mexicano de 10 dígitos.
 */
export function isValidPhoneMX(phone: string | null | undefined): boolean {
  if (typeof phone !== 'string') {
    return false;
  }
  const digits = phone.replace(/[\s()-]/g, '');
  return /^\d{10}$/.test(digits);
}

/**
 * Valida una cédula médica con al menos 4 caracteres no vacíos.
 */
export function isValidCedulaMedica(
  cedula: string | null | undefined,
): boolean {
  if (typeof cedula !== 'string') {
    return false;
  }
  return cedula.trim().length >= 4;
}

/**
 * Valida que un monto sea un número finito estrictamente mayor a 0.
 */
export function isPositiveAmount(
  value: number | string | null | undefined,
): boolean {
  if (value === null || value === undefined) {
    return false;
  }

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) {
      return false;
    }
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) && parsed > 0;
  }

  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}
