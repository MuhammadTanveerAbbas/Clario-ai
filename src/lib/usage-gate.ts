import type { SupabaseClient } from '@supabase/supabase-js'
import { createAdminClient } from '@/lib/supabase/admin'

export interface UsageReservation {
  /** usage_tracking row id, empty when the limit was bypassed */
  eventId: string
  used: number
  limit: number
}

export type UsageReserveResult =
  | { ok: true; reservation: UsageReservation }
  | { ok: false; status: 403 | 500; error: string; message?: string }

interface ReserveRow {
  allowed: boolean
  requests_used: number
  requests_limit: number
  event_id: string | null
}

/**
 * Atomically checks the plan limit and records one usage event before the AI
 * call runs. Callers must honor `ok` and call releaseUsage when the AI call
 * fails, otherwise a failed request would consume quota.
 */
export async function reserveUsage(
  supabase: SupabaseClient,
  userId: string,
  type: string,
  options: { bypassLimit?: boolean; metadata?: Record<string, unknown> } = {}
): Promise<UsageReserveResult> {
  const { data, error } = await supabase.rpc('reserve_usage', {
    p_user_id: userId,
    p_type: type,
    p_metadata: options.metadata ?? {},
  })

  if (error) {
    console.error('[usage] reserve_usage failed:', error.message)
    return { ok: false, status: 500, error: 'Could not verify usage limits.' }
  }

  const row = (Array.isArray(data) ? data[0] : data) as ReserveRow | null

  if (row?.allowed) {
    return {
      ok: true,
      reservation: {
        eventId: row.event_id ?? '',
        used: row.requests_used,
        limit: row.requests_limit,
      },
    }
  }

  if (options.bypassLimit) {
    // Admins keep working at the limit. Nothing is recorded because the
    // database refused the event, which is the same behavior as before.
    return {
      ok: true,
      reservation: {
        eventId: '',
        used: row?.requests_used ?? 0,
        limit: row?.requests_limit ?? 0,
      },
    }
  }

  return {
    ok: false,
    status: 403,
    error: 'Usage limit reached',
    message: `You've used all ${row?.requests_limit ?? 0} requests on your plan this month. Upgrade to continue.`,
  }
}

/**
 * Refunds a reservation after a failed AI call. Uses the service role because
 * users must never be able to release their own quota.
 */
export async function releaseUsage(eventId: string | null | undefined): Promise<void> {
  if (!eventId) return
  try {
    const admin = createAdminClient()
    const { error } = await admin.rpc('release_usage', { p_event_id: eventId })
    if (error) console.error('[usage] release_usage failed:', error.message)
  } catch (error) {
    console.error('[usage] release_usage threw:', error)
  }
}

export function isAdminEmail(email: string | null | undefined): boolean {
  const adminEmail = process.env.ADMIN_EMAIL
  return Boolean(adminEmail && email && email.toLowerCase() === adminEmail.toLowerCase())
}
