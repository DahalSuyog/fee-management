"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { CLASS_OPTIONS } from "@/lib/constants";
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
  const [error, setError] = useState<string | null>(null);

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
    setError(null);
    try {
      // Empty optional fields are sent as null so they are cleared.
      await onSubmit({
        ...values,
        section: values.section || null,
        email: values.email || null,
        address: values.address || null,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save student");
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5 p-5">
      {error && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="First name" htmlFor="firstName" required>
          <Input
            id="firstName"
            required
            value={values.firstName}
            onChange={(e) => set("firstName", e.target.value)}
          />
        </Field>
        <Field label="Last name" htmlFor="lastName" required>
          <Input
            id="lastName"
            required
            value={values.lastName}
            onChange={(e) => set("lastName", e.target.value)}
          />
        </Field>
        <Field label="Class" htmlFor="className" required>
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
        <Field label="Section" htmlFor="section">
          <Input
            id="section"
            placeholder="e.g. A"
            value={values.section}
            onChange={(e) => set("section", e.target.value)}
          />
        </Field>
        <Field label="Guardian name" htmlFor="guardianName" required>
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
        >
          <Input
            id="guardianPhone"
            required
            inputMode="tel"
            value={values.guardianPhone}
            onChange={(e) => set("guardianPhone", e.target.value)}
          />
        </Field>
        <Field label="Email" htmlFor="email">
          <Input
            id="email"
            type="email"
            value={values.email}
            onChange={(e) => set("email", e.target.value)}
          />
        </Field>
        <Field label="Status" htmlFor="status">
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

      <Field label="Address" htmlFor="address">
        <Textarea
          id="address"
          rows={2}
          value={values.address}
          onChange={(e) => set("address", e.target.value)}
        />
      </Field>

      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit">{submitLabel}</Button>
      </div>
    </form>
  );
}
