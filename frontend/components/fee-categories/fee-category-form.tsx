"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/form";
import { FormAlert } from "@/components/ui/form-alert";
import { NO_ERRORS, toFormErrors, type FormErrors } from "@/lib/form-errors";
import type { FeeCategory, FeeCategoryInput } from "@/lib/types";

const FIELDS = ["name", "description", "defaultAmount", "isActive"];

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
  const [errors, setErrors] = useState<FormErrors>(NO_ERRORS);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrors(NO_ERRORS);
    setSaving(true);
    try {
      await onSubmit({
        name,
        description: description || null,
        defaultAmount,
        isActive,
      });
    } catch (err) {
      // e.g. 409 "A fee category named ... already exists"
      setErrors(toFormErrors(err, FIELDS));
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 p-5">
      <FormAlert messages={errors.general} />
      <Field label="Name" htmlFor="name" required error={errors.fields.name}>
        <Input
          id="name"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </Field>
      <Field
        label="Default amount (Rs.)"
        htmlFor="defaultAmount"
        required
        error={errors.fields.defaultAmount}
      >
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
      <Field
        label="Description"
        htmlFor="description"
        error={errors.fields.description}
      >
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
        <Button variant="secondary" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          {saving ? "Saving..." : initial ? "Save changes" : "Create"}
        </Button>
      </div>
    </form>
  );
}
