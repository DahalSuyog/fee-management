import { BadRequestException } from '@nestjs/common';
import { InvoiceStatus, Prisma } from '../generated/prisma/client.js';
import {
  calculateBalance,
  calculateInvoiceStatus,
  validatePaymentAmount,
} from './payment.logic.js';

describe('payment logic', () => {
  describe('calculateInvoiceStatus', () => {
    it('is UNPAID when nothing has been paid', () => {
      expect(calculateInvoiceStatus('5000.00', '0')).toBe(InvoiceStatus.UNPAID);
    });

    it('is PARTIAL when part of the total has been paid', () => {
      expect(calculateInvoiceStatus('5000.00', '0.01')).toBe(
        InvoiceStatus.PARTIAL,
      );
      expect(calculateInvoiceStatus('5000.00', '4999.99')).toBe(
        InvoiceStatus.PARTIAL,
      );
    });

    it('is PAID when the full total has been paid', () => {
      expect(calculateInvoiceStatus('5000.00', '5000.00')).toBe(
        InvoiceStatus.PAID,
      );
    });

    it('accepts Decimal values', () => {
      expect(
        calculateInvoiceStatus(
          new Prisma.Decimal('0.3'),
          new Prisma.Decimal('0.1').plus('0.2'),
        ),
      ).toBe(InvoiceStatus.PAID);
    });
  });

  describe('calculateBalance', () => {
    it('returns total minus paid', () => {
      expect(calculateBalance('5000.00', '1500.50').toFixed(2)).toBe('3499.50');
    });

    it('is zero when fully paid', () => {
      expect(calculateBalance('1500', '1500.00').isZero()).toBe(true);
    });

    it('has no floating-point error', () => {
      // With JS numbers: 0.3 - 0.1 = 0.19999999999999998
      expect(calculateBalance('0.3', '0.1').toString()).toBe('0.2');
    });
  });

  describe('validatePaymentAmount', () => {
    it('accepts an amount up to the balance', () => {
      expect(() => validatePaymentAmount('100.50', '1000.00')).not.toThrow();
      expect(() => validatePaymentAmount('1000.00', '1000.00')).not.toThrow();
      expect(() => validatePaymentAmount(250, '1000.00')).not.toThrow();
    });

    it('rejects zero', () => {
      expect(() => validatePaymentAmount('0', '1000')).toThrow(
        BadRequestException,
      );
      expect(() => validatePaymentAmount(0, '1000')).toThrow(
        'Payment amount must be greater than 0',
      );
    });

    it('rejects negative amounts', () => {
      expect(() => validatePaymentAmount('-50', '1000')).toThrow(
        BadRequestException,
      );
    });

    it('rejects more than 2 decimal places', () => {
      expect(() => validatePaymentAmount('10.005', '1000')).toThrow(
        'Payment amount can have at most 2 decimal places',
      );
    });

    it('rejects values that are not numbers', () => {
      expect(() => validatePaymentAmount('abc', '1000')).toThrow(
        'Payment amount must be a valid number',
      );
      expect(() => validatePaymentAmount(Infinity, '1000')).toThrow(
        BadRequestException,
      );
    });

    it('rejects overpayment', () => {
      expect(() => validatePaymentAmount('1000.01', '1000.00')).toThrow(
        'Payment of Rs. 1000.01 exceeds the outstanding balance of Rs. 1000.00',
      );
    });
  });
});
