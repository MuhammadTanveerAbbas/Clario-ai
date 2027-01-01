import { NextResponse } from 'next/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import type Stripe from 'stripe'
import { createAdminClient } from '@/lib/supabase/admin'
import { getStripe } from '@/lib/stripe'
import {
  fulfillCheckoutSession,
  idOf,
  invoiceSubscriptionId,
  markSubscriptionPastDue,
  paymentIntentIdFromChargeLike,
  revokeAccessForSubscription,
  subscriptionIdsForPaymentIntent,
  syncSubscriptionToProfile,
} from '@/lib/billing'

export const dynamic = 'force-dynamic'

async function handleRiskEvent(
  supabase: SupabaseClient,
  opts: {
    paymentIntent?: string | { id: string } | null
    charge?: string | { id: string } | null
    reason: string
  }
) {
  const paymentIntentId = await paymentIntentIdFromChargeLike({
    paymentIntent: opts.paymentIntent,
    charge: opts.charge,
  })
  if (!paymentIntentId) {
    console.warn('[Stripe] Risk event without resolvable PaymentIntent:', opts.reason)
    return
  }

  const subscriptionIds = await subscriptionIdsForPaymentIntent(paymentIntentId)
  for (const subscriptionId of subscriptionIds) {
    await revokeAccessForSubscription(supabase, subscriptionId, opts.reason)
  }
}

export async function POST(request: Request) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET
  if (!webhookSecret) {
    console.error('STRIPE_WEBHOOK_SECRET is not configured')
    return NextResponse.json({ error: 'Webhook not configured' }, { status: 500 })
  }

  const body = await request.text()
  const signature = request.headers.get('stripe-signature')

  let event: Stripe.Event
  try {
    event = getStripe().webhooks.constructEvent(body, signature ?? '', webhookSecret)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'unknown error'
    console.error('Webhook signature verification failed:', message)
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
  }

  const supabase = createAdminClient()

  try {
    // Idempotency: Stripe may deliver the same event more than once
    const { data: existing } = await supabase
      .from('processed_webhook_events')
      .select('id')
      .eq('id', event.id)
      .maybeSingle()

    if (existing) {
      return NextResponse.json({ received: true, duplicate: true })
    }

    switch (event.type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded': {
        await fulfillCheckoutSession(
          supabase,
          event.data.object as Stripe.Checkout.Session
        )
        break
      }

      case 'checkout.session.async_payment_failed': {
        const session = event.data.object as Stripe.Checkout.Session
        console.error('[Stripe] Async payment failed for session:', session.id)
        break
      }

      case 'customer.subscription.updated':
      case 'customer.subscription.deleted': {
        const sub = event.data.object as Stripe.Subscription
        const synced = await syncSubscriptionToProfile(supabase, sub)
        if (!synced) {
          throw new Error(
            `No user resolvable for subscription ${sub.id}; webhook will be retried`
          )
        }
        break
      }

      case 'invoice.payment_succeeded':
      case 'invoice.paid': {
        const invoice = event.data.object as Stripe.Invoice
        const subscriptionId = invoiceSubscriptionId(invoice)
        if (subscriptionId) {
          const sub = await getStripe().subscriptions.retrieve(subscriptionId)
          const synced = await syncSubscriptionToProfile(supabase, sub)
          if (!synced) {
            throw new Error(
              `No user resolvable for invoice subscription ${subscriptionId}`
            )
          }
        }
        break
      }

      case 'invoice.payment_failed': {
        const failedInvoice = event.data.object as Stripe.Invoice
        const subscriptionId = invoiceSubscriptionId(failedInvoice)
        if (subscriptionId) {
          await markSubscriptionPastDue(
            supabase,
            subscriptionId,
            idOf(failedInvoice.customer)
          )
        }
        break
      }

      case 'charge.refunded': {
        const charge = event.data.object as Stripe.Charge
        // Partial refunds stay entitled; only a full refund revokes Pro.
        if (charge.amount_refunded < charge.amount) {
          console.warn('[Stripe] Partial refund ignored for entitlement:', charge.id)
          break
        }
        await handleRiskEvent(supabase, {
          paymentIntent: charge.payment_intent,
          charge: charge.id,
          reason: `charge.refunded:${charge.id}`,
        })
        break
      }

      case 'charge.dispute.created': {
        const dispute = event.data.object as Stripe.Dispute
        await handleRiskEvent(supabase, {
          charge: dispute.charge,
          paymentIntent: dispute.payment_intent,
          reason: `charge.dispute.created:${dispute.id}`,
        })
        break
      }

      case 'radar.early_fraud_warning.created': {
        const warning = event.data.object as Stripe.Radar.EarlyFraudWarning
        await handleRiskEvent(supabase, {
          charge: warning.charge,
          paymentIntent: warning.payment_intent,
          reason: `radar.early_fraud_warning.created:${warning.id}`,
        })
        break
      }
    }

    const { error: insertError } = await supabase
      .from('processed_webhook_events')
      .insert({ id: event.id, processed_at: new Date().toISOString() })

    if (insertError) {
      // Unique violation means a concurrent delivery already recorded it.
      if (insertError.code !== '23505') {
        throw new Error(`processed_webhook_events insert failed: ${insertError.message}`)
      }
    }

    return NextResponse.json({ received: true })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'unknown error'
    console.error('Webhook processing error:', message)
    return NextResponse.json(
      { error: message || 'Webhook processing failed' },
      { status: 500 }
    )
  }
}
