"use client";

import { useParams, useRouter } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { StudentForm } from "@/components/students/student-form";
import { Card } from "@/components/ui/card";
import { api } from "@/lib/api";
import type { Student } from "@/lib/types";
import { useApiData } from "@/lib/use-api";

export default function EditStudentPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: student, error } = useApiData<Student>(`/students/${id}`);

  if (error) return <p className="text-sm text-red-600">{error}</p>;
  if (!student) return <p className="text-sm text-slate-500">Loading...</p>;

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
            router.push(`/students/${id}`);
          }}
        />
      </Card>
    </>
  );
}
