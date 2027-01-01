import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { COOKIE_CONFIG, SESSION_CONFIG } from '../security-config'

type CookieToSet = {
  name: string
  value: string
  options?: Record<string, unknown>
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || '',
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet: CookieToSet[]) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) => {
            try {
              supabaseResponse.cookies.set(name, value, {
                ...options,
                secure: process.env.NODE_ENV === 'production',
                sameSite: 'lax',
                path: '/',
                maxAge: 60 * 60 * 24 * 365, // 1 year
              })
            } catch (error) {
              // Ignore cookie errors
            }
          })
        },
      },
      auth: {
        flowType: SESSION_CONFIG.flowType,
        autoRefreshToken: SESSION_CONFIG.autoRefresh,
        detectSessionInUrl: true,
        persistSession: true,
      },
    }
  )

  // IMPORTANT: Avoid writing any logic between createServerClient and
  // supabase.auth.getUser(). A simple mistake could make it very hard to debug
  // issues with users being randomly logged out.

  const {
    data: { user },
  } = await supabase.auth.getUser()

  // Skip all processing for cron jobs middleware won't even run for these
  // (the matcher in middleware.ts excludes /api/cron), but guard here too.
  if (request.nextUrl.pathname.startsWith('/api/cron')) {
    return supabaseResponse
  }

  const protectedPrefixes = [
    '/admin',
    '/ai-memory',
    '/brand-voice',
    '/calendar',
    '/chat',
    '/comments',
    '/dashboard',
    '/downloader',
    '/history',
    '/queue',
    '/remix',
    '/repurpose',
    '/settings',
    '/summarizer',
    '/templates',
    '/toolkit',
  ]
  const isProtectedPath = protectedPrefixes.some(
    (prefix) =>
      request.nextUrl.pathname === prefix ||
      request.nextUrl.pathname.startsWith(`${prefix}/`)
  )

  // Logged-in user visiting public/auth pages ➜ redirect to dashboard
  if (user && (
    request.nextUrl.pathname === '/' ||
    request.nextUrl.pathname.startsWith('/sign-in') ||
    request.nextUrl.pathname.startsWith('/sign-up')
  )) {
    const url = request.nextUrl.clone()
    url.pathname = '/dashboard'
    return NextResponse.redirect(url)
  }

  // Unauthenticated user visiting protected pages ➜ redirect to sign-in.
  // Unknown paths fall through so Next.js can render the 404 page.
  if (!user && isProtectedPath) {
    const url = request.nextUrl.clone()
    url.pathname = '/sign-in'
    url.searchParams.set('redirect', request.nextUrl.pathname)
    return NextResponse.redirect(url)
  }

  // IMPORTANT: You *must* return the supabaseResponse object as it is. If you're
  // creating a new response object with NextResponse.next() make sure to:
  // 1. Pass the request in it, like so:
  //    const myNewResponse = NextResponse.next({ request })
  // 2. Copy over the cookies, like so:
  //    myNewResponse.cookies.setAll(supabaseResponse.cookies.getAll())
  // 3. Change the myNewResponse object to fit your needs, but avoid changing
  //    the cookies!
  // 4. Finally:
  //    return myNewResponse
  // If this is not done, you may be causing the browser and server to go out
  // of sync and terminate the user's session prematurely.

  return supabaseResponse
}

