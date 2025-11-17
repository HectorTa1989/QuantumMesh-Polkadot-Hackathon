// apps/web/src/lib/polar.ts

// Polar.sh payment integration for subscriptions and donations

import { Polar } from ‘@polar-sh/sdk’;

const polar = new Polar({

  accessToken: process.env.NEXT_PUBLIC_POLAR_ACCESS_TOKEN!,

  server: process.env.NEXT_PUBLIC_POLAR_SERVER || ‘https://api.polar.sh’,

});

export interface PolarSubscription {

  id: string;

  status: ‘active’ | ‘canceled’ | ‘past_due’;

  tier: ‘basic’ | ‘pro’ | ‘enterprise’;

  features: string[];

  price: number;

  currency: string;

  renewalDate: Date;

}

export interface PolarProduct {

  id: string;

  name: string;

  description: string;

  price: number;

  currency: string;

  features: string[];

  popular?: boolean;

}

export const SUBSCRIPTION_TIERS: PolarProduct[] = [

  {

    id: ‘tier_basic’,

    name: ‘Basic’,

    description: ‘Essential quantum-secure messaging’,

    price: 9,

    currency: ‘USD’,

    features: [

      ‘End-to-end quantum encryption’,

      ‘Up to 100 messages/day’,

      ‘1GB encrypted storage’,

      ‘Basic support’,

    ],

  },

  {

    id: ‘tier_pro’,

    name: ‘Pro’,

    description: ‘Advanced features for power users’,

    price: 29,

    currency: ‘USD’,

    popular: true,

    features: [

      ‘Everything in Basic’,

      ‘Unlimited messages’,

      ‘10GB encrypted storage’,

      ‘Video calls up to 4 participants’,

      ‘Priority support’,

      ‘Custom encryption keys’,

      ‘API access’,

    ],

  },

  {

    id: ‘tier_enterprise’,

    name: ‘Enterprise’,

    description: ‘Complete solution for organizations’,

    price: 99,

    currency: ‘USD’,

    features: [

      ‘Everything in Pro’,

      ‘Unlimited storage’,

      ‘Unlimited video participants’,

      ‘Dedicated relay nodes’,

      ‘24/7 support’,

      ‘SLA guarantee’,

      ‘Custom integrations’,

      ‘Compliance reports’,

    ],

  },

];

export class PolarPayments {

  static async createCheckout(

    productId: string,

    successUrl: string,

    userEmail?: string

  ) {

    try {

      const checkout = await polar.checkouts.create({

        productId,

        successUrl,

        customerEmail: userEmail,

        metadata: {

          app: ‘quantummesh’,

          timestamp: new Date().toISOString(),

        },

      });

      return checkout;

    } catch (error) {

      console.error(’Failed to create checkout:’, error);

      throw new Error(’Failed to initialize payment’);

    }

  }

  static async getSubscription(userId: string): Promise<PolarSubscription | null> {

    try {

      const subscriptions = await polar.subscriptions.list({

        userId,

        status: ‘active’,

      });

      if (subscriptions.items.length === 0) {

        return null;

      }

      const sub = subscriptions.items[0];

      return {

        id: sub.id,

        status: sub.status as any,

        tier: this.getTierFromProductId(sub.productId),

        features: this.getFeaturesForTier(sub.productId),

        price: sub.amount / 100,

        currency: sub.currency,

        renewalDate: new Date(sub.currentPeriodEnd),

      };

    } catch (error) {

      console.error(’Failed to fetch subscription:’, error);

      return null;

    }

  }

  static async cancelSubscription(subscriptionId: string) {

    try {

      await polar.subscriptions.cancel(subscriptionId);

      return true;

    } catch (error) {

      console.error(’Failed to cancel subscription:’, error);

      throw new Error(’Failed to cancel subscription’);

    }

  }

  static async updatePaymentMethod(subscriptionId: string) {

    try {

      const session = await polar.customerPortal.sessions.create({

        customerId: subscriptionId,

        returnUrl: `${window.location.origin}/settings/billing`,

      });

      window.location.href = session.url;

    } catch (error) {

      console.error(’Failed to create portal session:’, error);

      throw new Error(’Failed to update payment method’);

    }

  }

  static async handleWebhook(payload: any, signature: string) {

    // Verify webhook signature

    const isValid = await polar.webhooks.verify(

      payload,

      signature,

      process.env.POLAR_WEBHOOK_SECRET!

    );

    if (!isValid) {

      throw new Error(’Invalid webhook signature’);

    }

    // Handle different webhook events

    switch (payload.type) {

      case ‘subscription.created’:

        await this.handleSubscriptionCreated(payload);

        break;

      case ‘subscription.updated’:

        await this.handleSubscriptionUpdated(payload);

        break;

      case ‘subscription.canceled’:

        await this.handleSubscriptionCanceled(payload);

        break;

      case ‘payment.succeeded’:

        await this.handlePaymentSucceeded(payload);

        break;

      default:

        console.log(’Unhandled webhook event:’, payload.type);

    }

  }

  private static async handleSubscriptionCreated(payload: any) {

    // Update user’s subscription status in database

    console.log(’New subscription created:’, payload);

  }

  private static async handleSubscriptionUpdated(payload: any) {

    // Update subscription details

    console.log(’Subscription updated:’, payload);

  }

  private static async handleSubscriptionCanceled(payload: any) {

    // Handle subscription cancellation

    console.log(’Subscription canceled:’, payload);

  }

  private static async handlePaymentSucceeded(payload: any) {

    // Process successful payment

    console.log(’Payment succeeded:’, payload);

  }

  private static getTierFromProductId(productId: string): ‘basic’ | ‘pro’ | ‘enterprise’ {

    switch (productId) {

      case ‘tier_basic’:

        return ‘basic’;

      case ‘tier_pro’:

        return ‘pro’;

      case ‘tier_enterprise’:

        return ‘enterprise’;

      default:

        return ‘basic’;

    }

  }

  private static getFeaturesForTier(productId: string): string[] {

    const tier = SUBSCRIPTION_TIERS.find(t => t.id === productId);

    return tier?.features || [];

  }

}