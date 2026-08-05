import { env } from '$env/dynamic/public';
import { dev } from '$app/environment';

export function getTrustedAppOrigin(requestOrigin: string) {
  const configured = env.PUBLIC_APP_URL?.trim();
  if (configured) {
    const url = new URL(configured);
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error('PUBLIC_APP_URL must use http or https.');
    return url.origin;
  }
  if (dev) return requestOrigin;
  throw new Error('PUBLIC_APP_URL is required in production for secure authentication redirects.');
}
