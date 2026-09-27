import { z } from 'zod';

export const paymentProviderSchema = z.enum(['STRIPE', 'WECHAT_PAY', 'ALIPAY', 'UNIONPAY']);
export const paymentMethodSchema = z.enum(['CARD', 'APPLE_PAY', 'GOOGLE_PAY', 'WECHAT_PAY', 'ALIPAY', 'UNIONPAY']);
export const paymentMarketSchema = z.enum(['GLOBAL', 'CHINA']);
export const paymentEnvironmentSchema = z.enum(['sandbox', 'production']);
export const paymentCurrencySchema = z.enum(['USD', 'CNY']);

export const paymentChannelSchema = z.object({
  id: z.string(),
  provider: paymentProviderSchema,
  method: paymentMethodSchema,
  market: paymentMarketSchema,
  currency: paymentCurrencySchema,
  enabled: z.boolean(),
  priority: z.number().int(),
  displayName: z.string(),
  description: z.string().nullable(),
  icon: z.string().nullable(),
  environment: paymentEnvironmentSchema,
  providerMerchantId: z.string().nullable(),
  configured: z.boolean(),
  updatedAt: z.string().datetime()
});

export const paymentChannelsResponseSchema = z.object({
  channels: z.array(paymentChannelSchema)
});

export const updatePaymentChannelRequestSchema = z.object({
  enabled: z.boolean().optional(),
  priority: z.number().int().min(0).max(999).optional(),
  displayName: z.string().min(1).max(80).optional(),
  description: z.string().max(240).nullable().optional()
});

export const availablePaymentMethodSchema = paymentChannelSchema.pick({
  provider: true,
  method: true,
  market: true,
  currency: true,
  priority: true,
  displayName: true,
  description: true,
  icon: true,
  configured: true
});

export const availablePaymentMethodsResponseSchema = z.object({
  methods: z.array(availablePaymentMethodSchema)
});

export const priceIdSchema = z.enum(['pro_monthly_usd', 'pro_yearly_usd', 'pro_lifetime_usd', 'pro_monthly_cny', 'pro_yearly_cny', 'pro_lifetime_cny']);

export const createPaymentRequestSchema = z.object({
  priceId: priceIdSchema,
  provider: paymentProviderSchema,
  method: paymentMethodSchema
});

export const createPaymentResponseSchema = z.object({
  orderId: z.string(),
  paymentId: z.string(),
  status: z.enum(['CREATED', 'PENDING', 'FAILED']),
  action: z.discriminatedUnion('type', [
    z.object({ type: z.literal('REDIRECT'), url: z.string().url() }),
    z.object({ type: z.literal('FORM_POST'), url: z.string().url(), fields: z.record(z.string(), z.string()) }),
    z.object({ type: z.literal('CONFIG_REQUIRED'), provider: paymentProviderSchema })
  ])
});

export type PaymentChannel = z.infer<typeof paymentChannelSchema>;
export type UpdatePaymentChannelRequest = z.infer<typeof updatePaymentChannelRequestSchema>;
export type AvailablePaymentMethod = z.infer<typeof availablePaymentMethodSchema>;
export type CreatePaymentRequest = z.infer<typeof createPaymentRequestSchema>;
export type CreatePaymentResponse = z.infer<typeof createPaymentResponseSchema>;
