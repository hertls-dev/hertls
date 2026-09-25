import { errorSchema } from '../auth/contract';
import { AuthError } from '../auth/types';
import {
  availablePaymentMethodsResponseSchema,
  createPaymentResponseSchema,
  paymentChannelSchema,
  paymentChannelsResponseSchema,
  type AvailablePaymentMethod,
  type CreatePaymentRequest,
  type CreatePaymentResponse,
  type PaymentChannel,
  type UpdatePaymentChannelRequest
} from './contract';

async function call(path: string, init: RequestInit = {}): Promise<Response> {
  const response = await fetch(path, {
    ...init,
    credentials: 'same-origin',
    headers: init.body ? { 'content-type': 'application/json', ...init.headers } : init.headers
  });
  if (response.ok) return response;

  const parsed = errorSchema.safeParse(await response.json().catch(() => null));
  if (parsed.success) throw new AuthError(parsed.data.error, parsed.data.retryAfter);
  throw new Error(`Request failed: ${response.status}`);
}

export const paymentAdminClient = {
  async channels(): Promise<PaymentChannel[]> {
    return paymentChannelsResponseSchema.parse(await (await call('/api/admin/payment-channels')).json()).channels;
  },

  async updateChannel(id: string, input: UpdatePaymentChannelRequest): Promise<PaymentChannel> {
    return paymentChannelSchema.parse(
      await (
        await call(`/api/admin/payment-channels/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: JSON.stringify(input)
        })
      ).json()
    );
  }
};

export const paymentClient = {
  async methods(currency: 'USD' | 'CNY', market: 'GLOBAL' | 'CHINA'): Promise<AvailablePaymentMethod[]> {
    const params = new URLSearchParams({ currency, market });
    return availablePaymentMethodsResponseSchema.parse(await (await call(`/api/payment-methods?${params}`)).json()).methods;
  },

  async create(input: CreatePaymentRequest): Promise<CreatePaymentResponse> {
    return createPaymentResponseSchema.parse(
      await (
        await call('/api/payments', {
          method: 'POST',
          body: JSON.stringify(input)
        })
      ).json()
    );
  }
};
