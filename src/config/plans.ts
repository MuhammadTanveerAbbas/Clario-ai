export type SubscriptionTier = 'free' | 'pro'

export interface PlanConfig {
  label: string
  requests: number
  /** Remix formats a user may request in one Remix run */
  remixFormats: number
  /** Brand voices a user may save */
  brandVoices: number
  priceIds: {
    monthly: string
    annual: string
  }
}

export const PLANS: Record<SubscriptionTier, PlanConfig> = {
  free: {
    label: 'Free Plan',
    requests: 100,
    remixFormats: 3,
    brandVoices: 1,
    priceIds: {
      monthly: '',
      annual: '',
    },
  },
  pro: {
    label: 'Pro Plan',
    requests: 1000,
    remixFormats: 10,
    brandVoices: 3,
    priceIds: {
      monthly: process.env.STRIPE_PRICE_PRO_MONTHLY || '',
      annual: process.env.STRIPE_PRICE_PRO_ANNUAL || '',
    },
  },
}

export function normalizeTier(tier: string | null | undefined): SubscriptionTier {
  return tier === 'pro' ? 'pro' : 'free'
}

export function getPlanLimits(tier: SubscriptionTier): {
  requests: number
  remixFormats: number
  brandVoices: number
  label: string
} {
  const plan = PLANS[normalizeTier(tier)]
  return {
    requests: plan.requests,
    remixFormats: plan.remixFormats,
    brandVoices: plan.brandVoices,
    label: plan.label,
  }
}

export function getPriceId(billing: 'monthly' | 'annual'): string {
  return billing === 'annual' ? PLANS.pro.priceIds.annual : PLANS.pro.priceIds.monthly
}
