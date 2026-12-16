export function getSiteUrl(): string {
  const raw =
    process.env.APP_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    'https://www.mibs.co.zw';
  return raw.replace(/\/+$/, '');
}
