"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/form";
import type { FeeCategory, FeeCategoryInput } from "@/lib/types";

interface FeeCategoryFormProps {
  initial?: FeeCategory;
  onSubmit: (input: FeeCategoryInput) => Promise<void>;
  onCancel: () => void;
}

export function FeeCategoryForm({
  initial,
  onSubmit,
  onCancel,
}: FeeCategoryFormProps) {
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [defaultAmount, setDefaultAmount] = useState(
    initial?.defaultAmount ?? "",
  );
  const [isActive, setIsActive] = useState(initial?.isActive ?? true);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    try {
      await onSubmit({
        name,
        description: description || null,
        defaultAmount,
        isActive,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save category");
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 p-5">
      {error && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      <Field label="Name" htmlFor="name" required>
        <Input
          id="name"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </Field>
      <Field label="Default amount (Rs.)" htmlFor="defaultAmount" required>
        <Input
          id="defaultAmount"
          type="number"
          min="0.01"
          step="0.01"
          required
          value={defaultAmount}
          onChange={(e) => setDefaultAmount(e.target.value)}
        />
      </Field>
      <Field label="Description" htmlFor="description">
        <Textarea
          id="description"
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </Field>
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input
          type="checkbox"
          className="h-4 w-4 rounded border-slate-300 text-indigo-600"
          checked={isActive}
          onChange={(e) => setIsActive(e.target.checked)}
        />
        Active (can be used on new invoices)
      </label>
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit">{initial ? "Save changes" : "Create"}</Button>
      </div>
    </form>
  );
}
