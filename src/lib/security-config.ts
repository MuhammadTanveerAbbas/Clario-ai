export const COOKIE_CONFIG = {
  httpOnly: false,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  maxAge: 60 * 60 * 24 * 365,
  path: '/',
  domain: process.env.NODE_ENV === 'production' ? process.env.NEXT_PUBLIC_DOMAIN : undefined,
}

export const SESSION_CONFIG = {
  maxAge: 60 * 60 * 24 * 365,
  refreshThreshold: 60 * 60 * 24,
  autoRefresh: true,
  flowType: 'pkce' as const,
}


