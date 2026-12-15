"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/form";
import { Pagination } from "@/components/ui/pagination";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  Spinner,
} from "@/components/ui/states";
import { Table, Td, Th } from "@/components/ui/table";
import { withQuery } from "@/lib/api";
import { CLASS_OPTIONS } from "@/lib/constants";
import { fullName } from "@/lib/format";
import type { Paginated, Student } from "@/lib/types";
import { useApiData } from "@/lib/use-api";

const PAGE_SIZE = 10;

export default function StudentsPage() {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [className, setClassName] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);

  // Wait until typing pauses before searching.
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data, error, loading, reload } = useApiData<Paginated<Student>>(
    withQuery("/students", {
      search,
      className,
      status,
      page,
      limit: PAGE_SIZE,
    }),
  );

  return (
    <>
      <PageHeader
        title="Students"
        actions={
          <Link
            href="/students/new"
            className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Add student
          </Link>
        }
      />

      <Card>
        <div className="flex flex-wrap gap-3 border-b border-slate-200 p-4">
          <Input
            type="search"
            placeholder="Search name, code or guardian phone"
            className="max-w-xs"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
          <Select
            className="max-w-[10rem]"
            aria-label="Filter by class"
            value={className}
            onChange={(e) => {
              setClassName(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All classes</option>
            {CLASS_OPTIONS.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </Select>
          <Select
            className="max-w-[10rem]"
            aria-label="Filter by status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </Select>
          {loading && data && <Spinner className="h-5 w-5 self-center" />}
        </div>

        {error && <ErrorState message={error} onRetry={reload} />}
        {!data && loading && <LoadingState label="Loading students..." />}

        {data && data.data.length === 0 && (
          <EmptyState
            title="No students found"
            description={
              search || className || status
                ? "Try a different search or filter."
                : "Add your first student to get started."
            }
          />
        )}

        {data && data.data.length > 0 && (
          <>
            <Table>
              <thead>
                <tr>
                  <Th>Code</Th>
                  <Th>Name</Th>
                  <Th>Class</Th>
                  <Th>Guardian</Th>
                  <Th>Phone</Th>
                  <Th>Status</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.data.map((student) => (
                  <tr key={student.id} className="hover:bg-slate-50">
                    <Td className="font-mono text-xs">{student.studentCode}</Td>
                    <Td>
                      <Link
                        href={`/students/${student.id}`}
                        className="font-medium text-indigo-600 hover:underline"
                      >
                        {fullName(student)}
                      </Link>
                    </Td>
                    <Td>
                      {student.className}
                      {student.section ? ` (${student.section})` : ""}
                    </Td>
                    <Td>{student.guardianName}</Td>
                    <Td>{student.guardianPhone}</Td>
                    <Td>
                      <StatusBadge status={student.status} />
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <Pagination meta={data.meta} onPageChange={setPage} />
          </>
        )}
      </Card>
    </>
  );
}
