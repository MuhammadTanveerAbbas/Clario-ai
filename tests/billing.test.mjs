import test from 'node:test'
import assert from 'node:assert/strict'
import {
  accessFromSubscriptionStatus,
  appOrigin,
  billingCycleFromSubscription,
  idOf,
  invoiceSubscriptionId,
  priceIdFromSubscription,
  subscriptionPeriod,
} from '../src/lib/billing.ts'

test('idOf unwraps string and object ids', () => {
  assert.equal(idOf(null), null)
  assert.equal(idOf(undefined), null)
  assert.equal(idOf('cus_123'), 'cus_123')
  assert.equal(idOf({ id: 'sub_9' }), 'sub_9')
})

test('appOrigin prefers NEXT_PUBLIC_APP_URL over request origin', () => {
  const prev = process.env.NEXT_PUBLIC_APP_URL
  process.env.NEXT_PUBLIC_APP_URL = 'https://clario-hub.vercel.app'
  try {
    const request = new Request('https://example.com', {
      headers: { origin: 'https://evil.example' },
    })
    assert.equal(appOrigin(request), 'https://clario-hub.vercel.app')
  } finally {
    if (prev === undefined) delete process.env.NEXT_PUBLIC_APP_URL
    else process.env.NEXT_PUBLIC_APP_URL = prev
  }
})

test('accessFromSubscriptionStatus maps Stripe statuses onto plan access', () => {
  assert.deepEqual(accessFromSubscriptionStatus('active'), {
    plan: 'pro',
    subscription_status: 'active',
  })
  assert.deepEqual(accessFromSubscriptionStatus('trialing'), {
    plan: 'pro',
    subscription_status: 'trialing',
  })
  assert.deepEqual(accessFromSubscriptionStatus('past_due'), {
    plan: 'pro',
    subscription_status: 'past_due',
  })
  assert.deepEqual(accessFromSubscriptionStatus('canceled'), {
    plan: 'free',
    subscription_status: 'canceled',
  })
  assert.deepEqual(accessFromSubscriptionStatus('unpaid'), {
    plan: 'free',
    subscription_status: 'unpaid',
  })
  assert.deepEqual(accessFromSubscriptionStatus('incomplete'), {
    plan: 'free',
    subscription_status: 'inactive',
  })
})

test('subscriptionPeriod reads current period from the first item', () => {
  const period = subscriptionPeriod({
    items: {
      data: [
        {
          current_period_start: 1_700_000_000,
          current_period_end: 1_702_592_000,
        },
      ],
    },
  })
  assert.equal(period.start, new Date(1_700_000_000 * 1000).toISOString())
  assert.equal(period.end, new Date(1_702_592_000 * 1000).toISOString())
})

test('invoiceSubscriptionId only resolves subscription_details parents', () => {
  assert.equal(
    invoiceSubscriptionId({
      parent: {
        type: 'subscription_details',
        subscription_details: { subscription: 'sub_abc' },
      },
    }),
    'sub_abc'
  )
  assert.equal(
    invoiceSubscriptionId({
      parent: { type: 'quote_details', subscription_details: null },
    }),
    null
  )
})

test('price and billing cycle come from the first subscription item', () => {
  const monthly = {
    items: {
      data: [
        {
          price: {
            id: 'price_month',
            recurring: { interval: 'month' },
          },
        },
      ],
    },
  }
  const annual = {
    items: {
      data: [
        {
          price: {
            id: 'price_year',
            recurring: { interval: 'year' },
          },
        },
      ],
    },
  }

  assert.equal(priceIdFromSubscription(monthly), 'price_month')
  assert.equal(billingCycleFromSubscription(monthly), 'monthly')
  assert.equal(billingCycleFromSubscription(annual), 'annual')
})
