import { Payment } from '../generated/prisma/client.js';
import { toMoney } from '../common/utils/money.js';

export function toPaymentResponse<T extends Payment>(payment: T) {
  return { ...payment, amount: toMoney(payment.amount) };
}
