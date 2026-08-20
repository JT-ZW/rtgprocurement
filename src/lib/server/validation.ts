export const ADMIN_ROLES = ['SYSTEM_ADMIN', 'PROCUREMENT_MANAGER', 'PROCUREMENT_OFFICER', 'PRICE_TRACKER'] as const;

export function isEmail(value: string) {
  // Supabase remains the authoritative email validator. Keep the client-side
  // check permissive enough for test/local domains such as test@localhost.
  return value.length <= 254 && /^[^\s@]+@[^\s@]+$/.test(value);
}

export function passwordPolicyError(password: string) {
  if (password.length < 12 || password.length > 128) return 'Use a password between 12 and 128 characters.';
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/\d/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
    return 'Include an uppercase letter, lowercase letter, number, and special character.';
  }
  return null;
}

export function cleanText(value: FormDataEntryValue | null, maximum = 500) {
  return String(value || '').trim().slice(0, maximum);
}

export function isHttpUrl(value: string) {
  if (!value) return true;
  const candidate = /^www\./i.test(value) ? `https://${value}` : value;
  try {
    const url = new URL(candidate);
    return ['http:', 'https:'].includes(url.protocol) && candidate.length <= 500;
  } catch {
    return false;
  }
}

export function normalizeWebsite(value: string) {
  const trimmed = value.trim();
  return trimmed && /^www\./i.test(trimmed) ? `https://${trimmed}` : trimmed || null;
}
