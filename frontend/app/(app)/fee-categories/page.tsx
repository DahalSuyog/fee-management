"use client";

import { useState } from "react";
import { FeeCategoryForm } from "@/components/fee-categories/fee-category-form";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { Table, Td, Th } from "@/components/ui/table";
import { api } from "@/lib/api";
import { notifyDataChanged } from "@/lib/data-events";
import { formatMoney } from "@/lib/format";
import type { FeeCategory, FeeCategoryInput } from "@/lib/types";
import { useApiData } from "@/lib/use-api";

type Editing = { mode: "create" } | { mode: "edit"; category: FeeCategory };

export default function FeeCategoriesPage() {
  const {
    data: categories,
    error,
    reload,
  } = useApiData<FeeCategory[]>("/fee-categories");
  const [editing, setEditing] = useState<Editing | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function save(input: FeeCategoryInput) {
    if (editing?.mode === "edit") {
      await api(`/fee-categories/${editing.category.id}`, {
        method: "PATCH",
        body: input,
      });
    } else {
      await api("/fee-categories", { method: "POST", body: input });
    }
    setEditing(null);
    notifyDataChanged();
  }

  async function toggleActive(category: FeeCategory) {
    setActionError(null);
    setBusyId(category.id);
    try {
      await api(`/fee-categories/${category.id}`, {
        method: "PATCH",
        body: { isActive: !category.isActive },
      });
      notifyDataChanged();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Update failed");
    } finally {
      setBusyId(null);
    }
  }

  async function remove(category: FeeCategory) {
    if (!window.confirm(`Delete the "${category.name}" fee category?`)) return;
    setActionError(null);
    setBusyId(category.id);
    try {
      await api(`/fee-categories/${category.id}`, { method: "DELETE" });
      notifyDataChanged();
    } catch (err) {
      // e.g. 409 when the category is already used on invoices.
      setActionError(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <PageHeader
        title="Fee Categories"
        description="Fee types and their default amounts. Inactive categories can't be added to new invoices."
        actions={
          <Button onClick={() => setEditing({ mode: "create" })}>
            Add category
          </Button>
        }
      />

      {actionError && (
        <div
          role="alert"
          className="mb-4 flex items-start justify-between gap-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            aria-label="Dismiss"
            className="text-red-400 hover:text-red-600"
          >
            ✕
          </button>
        </div>
      )}

      <Card>
        {error && <ErrorState message={error} onRetry={reload} />}
        {!categories && !error && (
          <LoadingState label="Loading fee categories..." />
        )}
        {categories && categories.length === 0 && (
          <EmptyState
            title="No fee categories yet"
            description="Create categories such as Tuition or Transport to use them on invoices."
          />
        )}
        {categories && categories.length > 0 && (
          <Table>
            <thead>
              <tr>
                <Th>Name</Th>
                <Th>Description</Th>
                <Th className="text-right">Default amount</Th>
                <Th>Active</Th>
                <Th className="text-right">Actions</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {categories.map((category) => (
                <tr
                  key={category.id}
                  className={
                    category.isActive ? "" : "bg-slate-50 text-slate-400"
                  }
                >
                  <Td className="font-medium text-slate-800">
                    {category.name}
                  </Td>
                  <Td className="max-w-xs truncate">
                    {category.description ?? "-"}
                  </Td>
                  <Td className="text-right">
                    {formatMoney(category.defaultAmount)}
                  </Td>
                  <Td>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={category.isActive}
                      aria-label={`${category.name} active`}
                      disabled={busyId === category.id}
                      onClick={() => toggleActive(category)}
                      className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                        category.isActive ? "bg-green-500" : "bg-slate-300"
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                          category.isActive
                            ? "translate-x-4"
                            : "translate-x-0.5"
                        }`}
                      />
                    </button>
                  </Td>
                  <Td className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setEditing({ mode: "edit", category })}
                      >
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-red-600 hover:bg-red-50"
                        disabled={busyId === category.id}
                        onClick={() => remove(category)}
                      >
                        Delete
                      </Button>
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      {editing && (
        <Modal
          title={
            editing.mode === "edit" ? "Edit fee category" : "New fee category"
          }
          onClose={() => setEditing(null)}
        >
          <FeeCategoryForm
            initial={editing.mode === "edit" ? editing.category : undefined}
            onSubmit={save}
            onCancel={() => setEditing(null)}
          />
        </Modal>
      )}
    </>
  );
}
