"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form";
import { formatMoney, humanize, todayISO } from "@/lib/format";
import { toCents } from "@/lib/money";
import {
  PAYMENT_METHODS,
  type PaymentInput,
  type PaymentMethod,
} from "@/lib/types";

interface PaymentFormProps {
  /** Outstanding balance, e.g. "3500.00": the most this payment can be. */
  balance: string;
  onSubmit: (input: PaymentInput) => Promise<void>;
}

export function PaymentForm({ balance, onSubmit }: PaymentFormProps) {
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("CASH");
  const [reference, setReference] = useState("");
  const [paidAt, setPaidAt] = useState(todayISO());
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const cents = toCents(amount);
    if (cents === null || cents <= 0) {
      setError("Enter an amount greater than 0 with at most 2 decimals.");
      return;
    }
    if (cents > (toCents(balance) ?? 0)) {
      setError(
        `Amount can't be more than the balance of ${formatMoney(balance)}.`,
      );
      return;
    }

    try {
      await onSubmit({
        amount,
        method,
        reference: reference.trim() || null,
        paidAt,
        note: note.trim() || null,
      });
      setAmount("");
      setReference("");
      setNote("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not record payment");
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 p-5">
      {error && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      <Field
        label="Amount (Rs.)"
        htmlFor="amount"
        required
        hint={`Balance: ${formatMoney(balance)}`}
      >
        <div className="flex gap-2">
          <Input
            id="amount"
            type="number"
            min="0.01"
            step="0.01"
            max={balance}
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          <Button variant="secondary" onClick={() => setAmount(balance)}>
            Full
          </Button>
        </div>
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Method" htmlFor="method" required>
          <Select
            id="method"
            value={method}
            onChange={(e) => setMethod(e.target.value as PaymentMethod)}
          >
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {humanize(m)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Paid on" htmlFor="paidAt" required>
          <Input
            id="paidAt"
            type="date"
            required
            value={paidAt}
            onChange={(e) => setPaidAt(e.target.value)}
          />
        </Field>
      </div>
      <Field
        label="Reference"
        htmlFor="reference"
        hint="Receipt, cheque or transaction number"
      >
        <Input
          id="reference"
          value={reference}
          onChange={(e) => setReference(e.target.value)}
        />
      </Field>
      <Field label="Note" htmlFor="note">
        <Input
          id="note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
      <Button type="submit" className="w-full">
        Record payment
      </Button>
    </form>
  );
}
