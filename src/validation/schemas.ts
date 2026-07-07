import { z } from 'zod';

const holdingSchema = z.object({
  symbol: z
    .string()
    .trim()
    .min(1, 'symbol is required')
    .max(12, 'symbol is too long')
    .regex(/^[A-Za-z.-]+$/, 'symbol must contain only letters, dots or hyphens'),
  weight: z
    .number({ invalid_type_error: 'weight must be a number' })
    .gt(0, 'weight must be greater than 0')
    .max(100, 'weight cannot exceed 100'),
  price: z
    .number({ invalid_type_error: 'price must be a number' })
    .positive('price must be greater than 0')
    .optional(),
});

const portfolioSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  holdings: z
    .array(holdingSchema)
    .min(1, 'portfolio must contain at least one holding')
    .max(100, 'portfolio cannot contain more than 100 holdings'),
});

export const splitOrderSchema = z.object({
  orderType: z.enum(['BUY', 'SELL'], {
    errorMap: () => ({ message: "orderType must be either 'BUY' or 'SELL'" }),
  }),
  amount: z
    .number({ invalid_type_error: 'amount must be a number' })
    .positive('amount must be greater than 0'),
  portfolio: portfolioSchema,
  decimalPlaces: z
    .number({ invalid_type_error: 'decimalPlaces must be a number' })
    .int('decimalPlaces must be an integer')
    .min(0, 'decimalPlaces cannot be negative')
    .max(12, 'decimalPlaces cannot exceed 12')
    .optional(),
});

export type SplitOrderInput = z.infer<typeof splitOrderSchema>;
