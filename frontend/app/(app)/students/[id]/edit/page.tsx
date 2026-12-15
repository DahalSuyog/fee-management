"use client";

import { useParams, useRouter } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { StudentForm } from "@/components/students/student-form";
import { Card } from "@/components/ui/card";
import { ErrorState, LoadingState } from "@/components/ui/states";
import { api } from "@/lib/api";
import { notifyDataChanged } from "@/lib/data-events";
import type { Student } from "@/lib/types";
import { useApiData } from "@/lib/use-api";

export default function EditStudentPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const {
    data: student,
    error,
    reload,
  } = useApiData<Student>(`/students/${id}`);

  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!student) return <LoadingState label="Loading student..." />;

  return (
    <>
      <PageHeader
        title={`Edit ${student.firstName} ${student.lastName}`}
        description={student.studentCode}
      />
      <Card className="max-w-3xl">
        <StudentForm
          initial={student}
          submitLabel="Save changes"
          onCancel={() => router.push(`/students/${id}`)}
          onSubmit={async (input) => {
            await api<Student>(`/students/${id}`, {
              method: "PATCH",
              body: input,
            });
            notifyDataChanged();
            router.push(`/students/${id}`);
          }}
        />
      </Card>
    </>
  );
}
