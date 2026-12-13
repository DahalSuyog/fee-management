import { Prisma } from '../generated/prisma/client.js';
import { toMoney } from '../common/utils/money.js';
import { calculateBalance } from '../payments/payment.logic.js';

interface MoneyFields {
  totalAmount: Prisma.Decimal;
  paidAmount: Prisma.Decimal;
}

interface WithAmount {
  amount: Prisma.Decimal;
}

type Money<T> = Omit<T, 'amount'> & { amount: string };

type InvoiceResponse<T extends MoneyFields> = Omit<
  T,
  'totalAmount' | 'paidAmount' | 'items' | 'payments'
> & {
  totalAmount: string;
  paidAmount: string;
  balance: string;
} & (T extends { items: (infer I extends WithAmount)[] }
    ? { items: Money<I>[] }
    : unknown) &
  (T extends { payments: (infer P extends WithAmount)[] }
    ? { payments: Money<P>[] }
    : unknown);

function withMoneyAmount<T extends WithAmount>(row: T): Money<T> {
  return { ...row, amount: toMoney(row.amount) };
}

/**
 * Shapes an invoice for the API: every money value becomes a 2-decimal
 * string and `balance` (total - paid) is added.
 */
export function toInvoiceResponse<
  T extends MoneyFields & { items?: WithAmount[]; payments?: WithAmount[] },
>(invoice: T): InvoiceResponse<T> {
  const { items, payments, ...rest } = invoice;
  return {
    ...rest,
    totalAmount: toMoney(invoice.totalAmount),
    paidAmount: toMoney(invoice.paidAmount),
    balance: toMoney(calculateBalance(invoice.totalAmount, invoice.paidAmount)),
    ...(items && { items: items.map(withMoneyAmount) }),
    ...(payments && { payments: payments.map(withMoneyAmount) }),
  } as InvoiceResponse<T>;
}
