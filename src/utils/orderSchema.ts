import { z } from 'zod';
import type { RawOrderData } from '../types/order';

const PayerSchema = z.object({
  name: z.string().min(1),
  inn: z.string().regex(/^\d{10,12}$/, 'ИНН должен содержать 10–12 цифр строкой'),
  kpp: z.string().regex(/^\d{9}$/, 'КПП должен содержать 9 цифр строкой'),
  address: z.string().min(1),
  email: z.string().email(),
  isFictional: z.boolean(),
  note: z.string(),
});

const RawInvoiceSchema = z.object({
  number: z.string().min(1),
  filename: z.string().min(1),
  url: z.string().min(1),
  isTraining: z.boolean(),
  note: z.string(),
});

const MatchedItemSchema = z
  .object({
    id: z.number().int().positive(),
    clientName: z.string().min(1),
    supplierName: z.string().min(1),
    supplierSku: z.string().min(1),
    quantity: z.number().int().positive(),
    unit: z.string().min(1),
    unitPriceKopecks: z.number().int().nonnegative(),
    lineTotalKopecks: z.number().int().nonnegative(),
    shippingEta: z.string().min(1),
    status: z.literal('matched'),
  })
  .refine(
    (item) => item.unitPriceKopecks * item.quantity === item.lineTotalKopecks,
    {
      message: 'Сумма строки не совпадает с произведением цены и количества',
    },
  );

const PendingItemSchema = z.object({
  id: z.number().int().positive(),
  clientName: z.string().min(1),
  supplierName: z.null(),
  supplierSku: z.null(),
  quantity: z.number().int().positive(),
  unit: z.string().min(1),
  unitPriceKopecks: z.null(),
  lineTotalKopecks: z.null(),
  shippingEta: z.null(),
  status: z.literal('pending'),
});

const RawOrderItemSchema = z.discriminatedUnion('status', [
  MatchedItemSchema,
  PendingItemSchema,
]);

export const RawOrderSchema = z
  .object({
    number: z.string().min(1),
    paymentStatus: z.enum(['unpaid', 'paid']),
    processedCount: z.number().int().nonnegative(),
    totalCount: z.number().int().positive(),
    currency: z.literal('RUB'),
    totalKopecks: z.number().int().nonnegative(),
    payer: PayerSchema,
    invoice: RawInvoiceSchema,
    items: z.array(RawOrderItemSchema).min(1),
    processingNote: z.string(),
  })
  .superRefine((order, ctx) => {
    const matched = order.items.filter((item) => item.status === 'matched');
    const calculatedTotal = matched.reduce(
      (sum, item) => sum + item.lineTotalKopecks,
      0,
    );

    if (order.items.length !== order.totalCount) {
      ctx.addIssue({
        code: 'custom',
        message: `totalCount (${order.totalCount}) не совпадает с числом позиций (${order.items.length})`,
      });
    }

    if (matched.length !== order.processedCount) {
      ctx.addIssue({
        code: 'custom',
        message: `processedCount (${order.processedCount}) не совпадает с числом подобранных строк (${matched.length})`,
      });
    }

    if (calculatedTotal !== order.totalKopecks) {
      ctx.addIssue({
        code: 'custom',
        message: `totalKopecks (${order.totalKopecks}) не совпадает с суммой подобранных строк (${calculatedTotal})`,
      });
    }
  });

export type ParseOrderResult =
  | { ok: true; data: RawOrderData }
  | { ok: false; error: string };

/**
 * Проверяет входящие данные заявки через Zod-схему, защищая интерфейс
 * от повреждённого JSON, потерь ведущих нулей и расхождений сумм.
 */
export function parseRawOrder(input: unknown): ParseOrderResult {
  const result = RawOrderSchema.safeParse(input);
  if (result.success) {
    return { ok: true, data: result.data };
  }

  const details = result.error.issues
    .slice(0, 3)
    .map((issue) => {
      const path = issue.path.length > 0 ? `${issue.path.join('.')}: ` : '';
      return `${path}${issue.message}`;
    })
    .join('; ');

  return {
    ok: false,
    error: details || 'Некорректный формат данных заявки',
  };
}
