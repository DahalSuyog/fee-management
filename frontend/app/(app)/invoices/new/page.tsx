"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState, type FormEvent } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { FormAlert } from "@/components/ui/form-alert";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { api, withQuery } from "@/lib/api";
import { notifyDataChanged } from "@/lib/data-events";
import { addDays, formatMoney, fullName, todayISO } from "@/lib/format";
import { NO_ERRORS, toFormErrors, type FormErrors } from "@/lib/form-errors";
import { fromCents, toCents } from "@/lib/money";
import type {
  FeeCategory,
  Invoice,
  InvoiceInput,
  Paginated,
  Student,
} from "@/lib/types";
import { useApiData } from "@/lib/use-api";

const FIELDS = ["studentId", "issueDate", "dueDate", "notes"];

interface ItemRow {
  key: number;
  feeCategoryId: string;
  description: string;
  amount: string;
}

export default function NewInvoicePage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <NewInvoiceForm />
    </Suspense>
  );
}

function NewInvoiceForm() {
  const router = useRouter();
  const params = useSearchParams();
  const {
    data: students,
    error: studentsError,
    reload: reloadStudents,
  } = useApiData<Paginated<Student>>(
    withQuery("/students", { status: "ACTIVE", limit: 100 }),
  );
  const {
    data: categories,
    error: categoriesError,
    reload: reloadCategories,
  } = useApiData<FeeCategory[]>("/fee-categories?active=true");

  const today = todayISO();
  const [studentId, setStudentId] = useState(params.get("studentId") ?? "");
  const [issueDate, setIssueDate] = useState(today);
  const [dueDate, setDueDate] = useState(addDays(today, 30));
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<ItemRow[]>([
    { key: 1, feeCategoryId: "", description: "", amount: "" },
  ]);
  const [nextKey, setNextKey] = useState(2);
  const [errors, setErrors] = useState<FormErrors>(NO_ERRORS);
  const [saving, setSaving] = useState(false);

  const categoryById = useMemo(
    () => new Map((categories ?? []).map((c) => [c.id, c])),
    [categories],
  );

  const totalCents = items.reduce(
    (sum, item) => sum + (toCents(item.amount) ?? 0),
    0,
  );

  function updateItem(key: number, patch: Partial<ItemRow>) {
    setItems((rows) =>
      rows.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    );
  }

  function chooseCategory(key: number, feeCategoryId: string) {
    const category = categoryById.get(feeCategoryId);
    // Prefill the amount from the category's default.
    updateItem(key, { feeCategoryId, amount: category?.defaultAmount ?? "" });
  }

  function addItem() {
    setItems((rows) => [
      ...rows,
      { key: nextKey, feeCategoryId: "", description: "", amount: "" },
    ]);
    setNextKey((k) => k + 1);
  }

  function removeItem(key: number) {
    setItems((rows) => rows.filter((row) => row.key !== key));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrors(NO_ERRORS);
    setSaving(true);
    const input: InvoiceInput = {
      studentId,
      issueDate,
      dueDate,
      notes: notes.trim() || null,
      items: items.map((item) => ({
        feeCategoryId: item.feeCategoryId,
        ...(item.description.trim() && {
          description: item.description.trim(),
        }),
        ...(item.amount && { amount: item.amount }),
      })),
    };
    try {
      const invoice = await api<Invoice>("/invoices", {
        method: "POST",
        body: input,
      });
      notifyDataChanged();
      router.push(`/invoices/${invoice.id}`);
    } catch (err) {
      setErrors(toFormErrors(err, FIELDS));
      setSaving(false);
    }
  }

  const header = (
    <PageHeader
      title="New invoice"
      description="The total is calculated from the items."
    />
  );

  const loadError = studentsError ?? categoriesError;
  if (loadError) {
    return (
      <>
        {header}
        <ErrorState
          message={loadError}
          onRetry={() => {
            reloadStudents();
            reloadCategories();
          }}
        />
      </>
    );
  }
  if (!students || !categories) {
    return (
      <>
        {header}
        <LoadingState label="Loading students and fee categories..." />
      </>
    );
  }
  if (students.data.length === 0 || categories.length === 0) {
    return (
      <>
        {header}
        <Card>
          <EmptyState
            title={
              students.data.length === 0
                ? "There are no active students to invoice"
                : "There are no active fee categories"
            }
            description={
              students.data.length === 0
                ? "Add a student, or set an existing one back to ACTIVE."
                : "Create or activate a fee category first."
            }
          />
        </Card>
      </>
    );
  }

  return (
    <>
      {header}

      <form onSubmit={handleSubmit} className="max-w-4xl space-y-6">
        <FormAlert messages={errors.general} />

        <Card title="Invoice details">
          <div className="grid gap-4 p-5 sm:grid-cols-3">
            <div className="sm:col-span-3">
              <Field
                label="Student"
                htmlFor="studentId"
                required
                error={errors.fields.studentId}
              >
                <Select
                  id="studentId"
                  required
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                >
                  <option value="">Select a student</option>
                  {students.data.map((student) => (
                    <option key={student.id} value={student.id}>
                      {student.studentCode} - {fullName(student)} (
                      {student.className})
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <Field
              label="Issue date"
              htmlFor="issueDate"
              required
              error={errors.fields.issueDate}
            >
              <Input
                id="issueDate"
                type="date"
                required
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
              />
            </Field>
            <Field
              label="Due date"
              htmlFor="dueDate"
              required
              error={errors.fields.dueDate}
            >
              <Input
                id="dueDate"
                type="date"
                required
                min={issueDate}
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </Field>
            <div className="sm:col-span-3">
              <Field label="Notes" htmlFor="notes" error={errors.fields.notes}>
                <Textarea
                  id="notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </Field>
            </div>
          </div>
        </Card>

        <Card
          title="Items"
          actions={
            <Button variant="secondary" size="sm" onClick={addItem}>
              Add item
            </Button>
          }
        >
          <div className="space-y-3 p-5">
            {items.map((item, index) => {
              const category = categoryById.get(item.feeCategoryId);
              return (
                <div
                  key={item.key}
                  className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_10rem_auto]"
                >
                  <Field label="Fee category" htmlFor={`category-${item.key}`}>
                    <Select
                      id={`category-${item.key}`}
                      required
                      value={item.feeCategoryId}
                      onChange={(e) => chooseCategory(item.key, e.target.value)}
                    >
                      <option value="">Select a category</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field
                    label="Description"
                    htmlFor={`description-${item.key}`}
                  >
                    <Input
                      id={`description-${item.key}`}
                      placeholder={category?.name ?? "Optional"}
                      value={item.description}
                      onChange={(e) =>
                        updateItem(item.key, { description: e.target.value })
                      }
                    />
                  </Field>
                  <Field label="Amount (Rs.)" htmlFor={`amount-${item.key}`}>
                    <Input
                      id={`amount-${item.key}`}
                      type="number"
                      min="0.01"
                      step="0.01"
                      required
                      value={item.amount}
                      onChange={(e) =>
                        updateItem(item.key, { amount: e.target.value })
                      }
                    />
                  </Field>
                  <Button
                    variant="ghost"
                    className="text-red-600 hover:bg-red-50"
                    disabled={items.length === 1}
                    onClick={() => removeItem(item.key)}
                    aria-label={`Remove item ${index + 1}`}
                  >
                    Remove
                  </Button>
                </div>
              );
            })}
          </div>
          <div className="flex items-center justify-between border-t border-slate-200 px-5 py-4">
            <span className="text-sm font-medium text-slate-600">Total</span>
            <span className="text-xl font-semibold text-slate-900">
              {formatMoney(fromCents(totalCents))}
            </span>
          </div>
        </Card>

        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => router.push("/invoices")}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? "Creating..." : "Create invoice"}
          </Button>
        </div>
      </form>
    </>
  );
}
