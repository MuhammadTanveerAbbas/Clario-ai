import Stripe from 'stripe'

let client: Stripe | null = null

/** Lazy Stripe client. Throws only when a billing route actually needs the key. */
export function getStripe(): Stripe {
  if (client) return client

  const key = process.env.STRIPE_SECRET_KEY
  if (!key) {
    throw new Error('Missing STRIPE_SECRET_KEY environment variable')
  }

  client = new Stripe(key, {
    apiVersion: '2026-02-25.clover',
    typescript: true,
  })
  return client
}
