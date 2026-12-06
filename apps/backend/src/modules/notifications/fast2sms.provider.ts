import { z } from 'zod';
import { env } from '../../config/env.js';

const ResponseSchema = z
  .object({
    messages: z.array(z.object({ id: z.string() }).passthrough()).optional(),
  })
  .passthrough();

const WalletResponseSchema = z
  .object({
    return: z.boolean(),
    wallet: z.union([z.number().finite(), z.string().regex(/^\d+(?:\.\d+)?$/)]).optional(),
    sms_count: z.number().int().nonnegative().optional(),
  })
  .passthrough();

export const getFast2SmsWalletBalance = async () => {
  if (!env.FAST2SMS_API_KEY) throw new Error('Fast2SMS is not configured');
  const response = await fetch('https://www.fast2sms.com/dev/wallet', {
    method: 'POST',
    headers: {
      Authorization: env.FAST2SMS_API_KEY,
      accept: 'application/json',
    },
    signal: AbortSignal.timeout(10_000),
  });
  const json: unknown = await response.json().catch(() => ({}));
  const parsed = WalletResponseSchema.safeParse(json);
  if (!response.ok || !parsed.success)
    throw new Error(`Fast2SMS wallet balance is unavailable (${response.status})`);
  if (!parsed.data.return || parsed.data.wallet === undefined)
    throw new Error('Fast2SMS did not return a wallet balance');
  return {
    balance: String(parsed.data.wallet),
    remainingMessages: parsed.data.sms_count ?? null,
  };
};

type Fast2SmsTemplate = {
  name: string;
  language: string;
  variables: string[];
  /** Meta named-variable templates must send each body value with its parameter_name. */
  parameterNames?: string[];
};

const templates: Partial<Record<string, Fast2SmsTemplate>> = {
  GRADING_CREATED: {
    name: env.FAST2SMS_GRADING_TEMPLATE_NAME,
    language: env.FAST2SMS_GRADING_TEMPLATE_LANGUAGE,
    variables: ['name', 'crop', 'weight', 'number', 'amount', 'paid', 'due', 'receiptUrl'],
  },
  SEED_BILL_CREATED: {
    name: env.FAST2SMS_SEED_TEMPLATE_NAME,
    language: env.FAST2SMS_SEED_TEMPLATE_LANGUAGE,
    variables: ['name', 'number', 'amount', 'paid', 'due', 'receiptUrl'],
  },
  DUE_REMINDER: {
    name: env.FAST2SMS_DUE_REMINDER_TEMPLATE_NAME,
    language: env.FAST2SMS_DUE_REMINDER_TEMPLATE_LANGUAGE,
    variables: ['name', 'amount'],
  },
  PAYMENT_RECEIVED: {
    name: env.FAST2SMS_PAYMENT_TEMPLATE_NAME,
    language: env.FAST2SMS_PAYMENT_TEMPLATE_LANGUAGE,
    variables: ['name', 'number', 'date', 'amount', 'balance'],
    parameterNames: ['customer_name', 'receipt_number', 'date', 'paid_amount', 'remaining_amount'],
  },
};

export const sendFast2SmsWhatsApp = async (input: {
  eventType: string;
  recipient: string;
  variables: Record<string, string>;
}) => {
  if (!env.FAST2SMS_API_KEY || !env.FAST2SMS_PHONE_NUMBER_ID)
    throw new Error('Fast2SMS WhatsApp is not configured');
  const template = templates[input.eventType];
  if (!template) throw new Error(`No Fast2SMS template configured for ${input.eventType}`);
  if (input.eventType === 'DUE_REMINDER' && !env.FAST2SMS_DUE_REMINDER_HEADER_IMAGE_URL)
    throw new Error('Fast2SMS due-reminder header image is not configured');
  const components = [
    ...(input.eventType === 'DUE_REMINDER'
      ? [
          {
            type: 'header',
            parameters: [
              {
                type: 'image',
                image: { link: env.FAST2SMS_DUE_REMINDER_HEADER_IMAGE_URL },
              },
            ],
          },
        ]
      : []),
    {
      type: 'body',
      parameters: template.variables.map((key, index) => ({
        type: 'text',
        ...(template.parameterNames ? { parameter_name: template.parameterNames[index] } : {}),
        text: input.variables[key] ?? '',
      })),
    },
  ];
  const response = await fetch(
    `https://www.fast2sms.com/dev/whatsapp/${env.FAST2SMS_API_VERSION}/${env.FAST2SMS_PHONE_NUMBER_ID}/messages`,
    {
      method: 'POST',
      headers: {
        Authorization: env.FAST2SMS_API_KEY,
        'content-type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: input.recipient,
        type: 'template',
        template: {
          name: template.name,
          language: { code: template.language },
          components,
        },
      }),
      signal: AbortSignal.timeout(15_000),
    },
  );
  const json: unknown = await response.json().catch(() => ({}));
  const parsed = ResponseSchema.safeParse(json);
  if (!response.ok || !parsed.success)
    throw new Error(`Fast2SMS rejected the WhatsApp notification (${response.status})`);
  return parsed.data.messages?.[0]?.id ?? 'accepted';
};
