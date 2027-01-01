import type { SupabaseClient } from '@supabase/supabase-js'
import type Stripe from 'stripe'

/** Load the Stripe client only for operations that actually call Stripe. */
async function stripe(): Promise<Stripe> {
  return (await import('./stripe')).getStripe()
}

export type ProfileSubscriptionStatus =
  | 'active'
  | 'inactive'
  | 'past_due'
  | 'canceled'
  | 'trialing'
  | 'unpaid'

type IdLike = string | { id: string } | null | undefined

export function idOf(value: IdLike): string | null {
  if (!value) return null
  return typeof value === 'string' ? value : value.id
}

export function appOrigin(request: Request): string {
  const configured = (process.env.NEXT_PUBLIC_APP_URL || '').replace(/\/$/, '')
  const origin = (request.headers.get('origin') || '').replace(/\/$/, '')
  if (configured && origin && configured === origin) return configured
  if (configured) return configured
  return origin || 'http://localhost:3000'
}

/** Period bounds live on SubscriptionItem in API 2026-02-25.clover+. */
export function subscriptionPeriod(sub: Stripe.Subscription): {
  start: string | null
  end: string | null
} {
  const item = sub.items.data[0]
  return {
    start: item?.current_period_start
      ? new Date(item.current_period_start * 1000).toISOString()
      : null,
    end: item?.current_period_end
      ? new Date(item.current_period_end * 1000).toISOString()
      : null,
  }
}

export function invoiceSubscriptionId(invoice: Stripe.Invoice): string | null {
  if (invoice.parent?.type !== 'subscription_details') return null
  return idOf(invoice.parent.subscription_details?.subscription)
}

export function priceIdFromSubscription(sub: Stripe.Subscription): string {
  return sub.items.data[0]?.price?.id || ''
}

export function billingCycleFromSubscription(
  sub: Stripe.Subscription
): 'monthly' | 'annual' {
  const interval = sub.items.data[0]?.price?.recurring?.interval
  return interval === 'year' ? 'annual' : 'monthly'
}

/** Map Stripe subscription status onto profiles.plan + subscription_status. */
export function accessFromSubscriptionStatus(
  status: Stripe.Subscription.Status
): { plan: 'free' | 'pro'; subscription_status: ProfileSubscriptionStatus } {
  switch (status) {
    case 'active':
      return { plan: 'pro', subscription_status: 'active' }
    case 'trialing':
      return { plan: 'pro', subscription_status: 'trialing' }
    case 'past_due':
      // Grace: keep Pro limits while Stripe retries.
      return { plan: 'pro', subscription_status: 'past_due' }
    case 'unpaid':
      return { plan: 'free', subscription_status: 'unpaid' }
    case 'canceled':
      return { plan: 'free', subscription_status: 'canceled' }
    case 'incomplete':
    case 'incomplete_expired':
    case 'paused':
    default:
      return { plan: 'free', subscription_status: 'inactive' }
  }
}

export async function resolveUserId(
  supabase: SupabaseClient,
  opts: {
    customerId?: string | null
    metadataUserId?: string | null
    clientReferenceId?: string | null
  }
): Promise<string | null> {
  const customerId = opts.customerId || null
  if (customerId) {
    const { data } = await supabase
      .from('profiles')
      .select('id')
      .eq('stripe_customer_id', customerId)
      .maybeSingle()
    if (data?.id) return data.id
  }

  const fromMeta = opts.metadataUserId || opts.clientReferenceId || null
  if (fromMeta) {
    const { data } = await supabase
      .from('profiles')
      .select('id')
      .eq('id', fromMeta)
      .maybeSingle()
    if (data?.id) return data.id
  }

  return null
}

async function assertProfileUpdate(
  supabase: SupabaseClient,
  userId: string,
  patch: Record<string, unknown>
): Promise<void> {
  const { data, error } = await supabase
    .from('profiles')
    .update(patch)
    .eq('id', userId)
    .select('id')
    .maybeSingle()

  if (error) {
    throw new Error(`profiles update failed for ${userId}: ${error.message}`)
  }
  if (!data?.id) {
    throw new Error(`profiles update matched zero rows for ${userId}`)
  }
}

export async function upsertSubscriptionRow(
  supabase: SupabaseClient,
  row: {
    user_id: string
    stripe_subscription_id: string
    stripe_customer_id: string
    stripe_price_id: string
    status: string
    current_period_start: string | null
    current_period_end: string | null
    cancel_at_period_end: boolean
  }
): Promise<void> {
  const { error } = await supabase.from('subscriptions').upsert(row, {
    onConflict: 'stripe_subscription_id',
  })
  if (error) {
    throw new Error(`subscriptions upsert failed: ${error.message}`)
  }
}

export async function syncSubscriptionToProfile(
  supabase: SupabaseClient,
  sub: Stripe.Subscription,
  fallbackUserId?: string | null
): Promise<string | null> {
  const customerId = idOf(sub.customer)
  const userId = await resolveUserId(supabase, {
    customerId,
    metadataUserId: sub.metadata?.userId || fallbackUserId || null,
  })
  if (!userId || !customerId) {
    console.error('[billing] Cannot resolve user for subscription', sub.id)
    return null
  }

  const access = accessFromSubscriptionStatus(sub.status)
  const period = subscriptionPeriod(sub)
  const priceId = priceIdFromSubscription(sub)
  const billingCycle = billingCycleFromSubscription(sub)

  await assertProfileUpdate(supabase, userId, {
    plan: access.plan,
    subscription_status: access.subscription_status,
    stripe_customer_id: customerId,
    stripe_subscription_id: sub.id,
    billing_cycle: billingCycle,
  })

  await upsertSubscriptionRow(supabase, {
    user_id: userId,
    stripe_subscription_id: sub.id,
    stripe_customer_id: customerId,
    stripe_price_id: priceId,
    status: sub.status,
    current_period_start: period.start,
    current_period_end: period.end,
    cancel_at_period_end: Boolean(sub.cancel_at_period_end),
  })

  return userId
}

export async function fulfillCheckoutSession(
  supabase: SupabaseClient,
  session: Stripe.Checkout.Session
): Promise<void> {
  if (session.mode !== 'subscription') return
  // Card settles as paid immediately. Async methods stay unpaid until
  // checkout.session.async_payment_succeeded — do not grant access early.
  if (session.payment_status === 'unpaid') return

  const customerId = idOf(session.customer)
  if (!customerId) {
    throw new Error(`Checkout session ${session.id} missing customer`)
  }

  const userId = await resolveUserId(supabase, {
    customerId,
    metadataUserId: session.metadata?.userId || null,
    clientReferenceId: session.client_reference_id,
  })
  if (!userId) {
    throw new Error(
      `Checkout session ${session.id} could not resolve a profiles row`
    )
  }

  // Persist customer id even before the subscription retrieve succeeds.
  await assertProfileUpdate(supabase, userId, {
    stripe_customer_id: customerId,
  })

  const subscriptionId = idOf(session.subscription)
  if (!subscriptionId) {
    // Paid one-shot without a subscription id should not happen in mode=subscription.
    throw new Error(`Checkout session ${session.id} missing subscription`)
  }

  const stripeClient = await stripe()
  const sub = await stripeClient.subscriptions.retrieve(subscriptionId)
  // Ensure metadata survives even if checkout.session.metadata was the only source.
  if (!sub.metadata?.userId && userId) {
    await stripeClient.subscriptions.update(subscriptionId, {
      metadata: { ...sub.metadata, userId, priceId: session.metadata?.priceId || '' },
    })
  }

  await syncSubscriptionToProfile(supabase, sub, userId)
}

export async function markSubscriptionPastDue(
  supabase: SupabaseClient,
  subscriptionId: string,
  customerId?: string | null
): Promise<void> {
  const { error } = await supabase
    .from('subscriptions')
    .update({ status: 'past_due' })
    .eq('stripe_subscription_id', subscriptionId)
  if (error) {
    throw new Error(`subscriptions past_due update failed: ${error.message}`)
  }

  if (customerId) {
    const userId = await resolveUserId(supabase, { customerId })
    if (userId) {
      await assertProfileUpdate(supabase, userId, {
        subscription_status: 'past_due',
      })
    }
  }
}

export async function revokeAccessForSubscription(
  supabase: SupabaseClient,
  subscriptionId: string,
  reason: string
): Promise<void> {
  const { data: row } = await supabase
    .from('subscriptions')
    .select('user_id, stripe_customer_id')
    .eq('stripe_subscription_id', subscriptionId)
    .maybeSingle()

  let userId = row?.user_id as string | undefined
  if (!userId) {
    const sub = await (await stripe()).subscriptions.retrieve(subscriptionId)
    userId =
      (await resolveUserId(supabase, {
        customerId: idOf(sub.customer),
        metadataUserId: sub.metadata?.userId || null,
      })) || undefined
  }

  if (!userId) {
    console.error('[billing] revoke: no user for', subscriptionId, reason)
    return
  }

  console.warn('[billing] revoking access', { subscriptionId, userId, reason })

  await assertProfileUpdate(supabase, userId, {
    plan: 'free',
    subscription_status: 'unpaid',
  })

  await supabase
    .from('subscriptions')
    .update({ status: 'unpaid' })
    .eq('stripe_subscription_id', subscriptionId)
}

/** Basil+ path: PaymentIntent → InvoicePayment → Invoice → Subscription. */
export async function subscriptionIdsForPaymentIntent(
  paymentIntentId: string
): Promise<string[]> {
  const stripeClient = await stripe()
  const found = new Set<string>()
  let startingAfter: string | undefined

  for (;;) {
    const page = await stripeClient.invoicePayments.list({
      limit: 100,
      status: 'paid',
      payment: {
        type: 'payment_intent',
        payment_intent: paymentIntentId,
      },
      ...(startingAfter ? { starting_after: startingAfter } : {}),
    })

    for (const payment of page.data) {
      const invoiceId = idOf(payment.invoice)
      if (!invoiceId) continue
      const invoice = await stripeClient.invoices.retrieve(invoiceId)
      const subId = invoiceSubscriptionId(invoice)
      if (subId) found.add(subId)
    }

    if (!page.has_more || page.data.length === 0) break
    startingAfter = page.data[page.data.length - 1].id
  }

  return [...found]
}

export async function paymentIntentIdFromChargeLike(opts: {
  paymentIntent?: IdLike
  charge?: IdLike
}): Promise<string | null> {
  const direct = idOf(opts.paymentIntent)
  if (direct) return direct

  const chargeId = idOf(opts.charge)
  if (!chargeId) return null

  const charge = await (await stripe()).charges.retrieve(chargeId)
  return idOf(charge.payment_intent)
}
