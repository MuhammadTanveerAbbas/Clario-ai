import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getPriceId } from '@/config/plans'
import { getStripe } from '@/lib/stripe'
import { appOrigin } from '@/lib/billing'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = (await request.json()) as {
      plan?: string
      billing?: 'monthly' | 'annual'
    }

    if (body.plan !== 'pro') {
      return NextResponse.json({ error: 'Invalid plan' }, { status: 400 })
    }
    if (body.billing !== 'monthly' && body.billing !== 'annual') {
      return NextResponse.json({ error: 'Invalid billing cycle' }, { status: 400 })
    }

    const priceId = getPriceId(body.billing)
    if (!priceId) {
      return NextResponse.json(
        { error: `Price ID not configured for ${body.billing} billing` },
        { status: 500 }
      )
    }

    const origin = appOrigin(request)

    // Prefer an existing Stripe customer so portal + lifecycle events resolve
    // through stripe_customer_id without depending on metadata alone.
    const { data: profile } = await supabase
      .from('profiles')
      .select('stripe_customer_id')
      .eq('id', user.id)
      .maybeSingle()

    const session = await getStripe().checkout.sessions.create({
      mode: 'subscription',
      line_items: [{ price: priceId, quantity: 1 }],
      client_reference_id: user.id,
      ...(profile?.stripe_customer_id
        ? { customer: profile.stripe_customer_id }
        : { customer_email: user.email ?? undefined }),
      metadata: { userId: user.id, priceId, billing: body.billing },
      subscription_data: {
        metadata: { userId: user.id, priceId, billing: body.billing },
      },
      success_url: `${origin}/dashboard?upgrade=success`,
      cancel_url: `${origin}/pricing`,
    })

    return NextResponse.json({ url: session.url })
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Failed to create checkout session'
    console.error('Stripe create-checkout error:', error)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
