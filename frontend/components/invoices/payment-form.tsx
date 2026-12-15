"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form";
import { FormAlert } from "@/components/ui/form-alert";
import { formatMoney, humanize, todayISO } from "@/lib/format";
import { NO_ERRORS, toFormErrors, type FormErrors } from "@/lib/form-errors";
import { toCents } from "@/lib/money";
import {
  PAYMENT_METHODS,
  type PaymentInput,
  type PaymentMethod,
} from "@/lib/types";

const FIELDS = ["amount", "method", "reference", "paidAt", "note"];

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
  const [errors, setErrors] = useState<FormErrors>(NO_ERRORS);
  const [saving, setSaving] = useState(false);

  const amountError = (message: string) =>
    setErrors({ general: [], fields: { amount: message } });

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrors(NO_ERRORS);

    const cents = toCents(amount);
    if (cents === null || cents <= 0) {
      amountError("Enter an amount greater than 0 with at most 2 decimals");
      return;
    }
    if (cents > (toCents(balance) ?? 0)) {
      amountError(`Can't be more than the balance of ${formatMoney(balance)}`);
      return;
    }

    setSaving(true);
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
      // e.g. 400 "Payment of Rs. ... exceeds the outstanding balance ..."
      setErrors(toFormErrors(err, FIELDS));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 p-5">
      <FormAlert messages={errors.general} />
      <Field
        label="Amount (Rs.)"
        htmlFor="amount"
        required
        hint={`Balance: ${formatMoney(balance)}`}
        error={errors.fields.amount}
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
        <Field
          label="Method"
          htmlFor="method"
          required
          error={errors.fields.method}
        >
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
        <Field
          label="Paid on"
          htmlFor="paidAt"
          required
          error={errors.fields.paidAt}
        >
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
        error={errors.fields.reference}
      >
        <Input
          id="reference"
          value={reference}
          onChange={(e) => setReference(e.target.value)}
        />
      </Field>
      <Field label="Note" htmlFor="note" error={errors.fields.note}>
        <Input
          id="note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
      <Button type="submit" className="w-full" disabled={saving}>
        {saving ? "Recording..." : "Record payment"}
      </Button>
    </form>
  );
}
