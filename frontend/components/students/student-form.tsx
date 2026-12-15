"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { FormAlert } from "@/components/ui/form-alert";
import { CLASS_OPTIONS } from "@/lib/constants";
import { NO_ERRORS, toFormErrors, type FormErrors } from "@/lib/form-errors";
import type { Student, StudentInput, StudentStatus } from "@/lib/types";

interface StudentFormProps {
  initial?: Student;
  submitLabel: string;
  onSubmit: (input: StudentInput) => Promise<void>;
  onCancel: () => void;
}

export function StudentForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: StudentFormProps) {
  const [values, setValues] = useState({
    firstName: initial?.firstName ?? "",
    lastName: initial?.lastName ?? "",
    className: initial?.className ?? CLASS_OPTIONS[3],
    section: initial?.section ?? "",
    guardianName: initial?.guardianName ?? "",
    guardianPhone: initial?.guardianPhone ?? "",
    email: initial?.email ?? "",
    address: initial?.address ?? "",
    status: initial?.status ?? ("ACTIVE" as StudentStatus),
  });
  const [errors, setErrors] = useState<FormErrors>(NO_ERRORS);
  const [saving, setSaving] = useState(false);

  const classOptions = CLASS_OPTIONS.includes(values.className)
    ? CLASS_OPTIONS
    : [values.className, ...CLASS_OPTIONS];

  function set<K extends keyof typeof values>(
    key: K,
    value: (typeof values)[K],
  ) {
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrors(NO_ERRORS);
    setSaving(true);
    try {
      // Empty optional fields are sent as null so they are cleared.
      await onSubmit({
        ...values,
        section: values.section || null,
        email: values.email || null,
        address: values.address || null,
      });
    } catch (err) {
      setErrors(toFormErrors(err, Object.keys(values)));
      setSaving(false);
    }
  }

  const fieldError = (name: keyof typeof values) => errors.fields[name];

  return (
    <form onSubmit={handleSubmit} className="space-y-5 p-5">
      <FormAlert messages={errors.general} />

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="First name"
          htmlFor="firstName"
          required
          error={fieldError("firstName")}
        >
          <Input
            id="firstName"
            required
            value={values.firstName}
            onChange={(e) => set("firstName", e.target.value)}
          />
        </Field>
        <Field
          label="Last name"
          htmlFor="lastName"
          required
          error={fieldError("lastName")}
        >
          <Input
            id="lastName"
            required
            value={values.lastName}
            onChange={(e) => set("lastName", e.target.value)}
          />
        </Field>
        <Field
          label="Class"
          htmlFor="className"
          required
          error={fieldError("className")}
        >
          <Select
            id="className"
            value={values.className}
            onChange={(e) => set("className", e.target.value)}
          >
            {classOptions.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </Select>
        </Field>
        <Field label="Section" htmlFor="section" error={fieldError("section")}>
          <Input
            id="section"
            placeholder="e.g. A"
            value={values.section}
            onChange={(e) => set("section", e.target.value)}
          />
        </Field>
        <Field
          label="Guardian name"
          htmlFor="guardianName"
          required
          error={fieldError("guardianName")}
        >
          <Input
            id="guardianName"
            required
            value={values.guardianName}
            onChange={(e) => set("guardianName", e.target.value)}
          />
        </Field>
        <Field
          label="Guardian phone"
          htmlFor="guardianPhone"
          required
          hint="7-15 digits, optionally starting with +"
          error={fieldError("guardianPhone")}
        >
          <Input
            id="guardianPhone"
            required
            inputMode="tel"
            value={values.guardianPhone}
            onChange={(e) => set("guardianPhone", e.target.value)}
          />
        </Field>
        <Field label="Email" htmlFor="email" error={fieldError("email")}>
          <Input
            id="email"
            type="email"
            value={values.email}
            onChange={(e) => set("email", e.target.value)}
          />
        </Field>
        <Field label="Status" htmlFor="status" error={fieldError("status")}>
          <Select
            id="status"
            value={values.status}
            onChange={(e) => set("status", e.target.value as StudentStatus)}
          >
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </Select>
        </Field>
      </div>

      <Field label="Address" htmlFor="address" error={fieldError("address")}>
        <Textarea
          id="address"
          rows={2}
          value={values.address}
          onChange={(e) => set("address", e.target.value)}
        />
      </Field>

      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          {saving ? "Saving..." : submitLabel}
        </Button>
      </div>
    </form>
  );
}
