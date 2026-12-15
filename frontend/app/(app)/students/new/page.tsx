"use client";

import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { StudentForm } from "@/components/students/student-form";
import { Card } from "@/components/ui/card";
import { api } from "@/lib/api";
import { notifyDataChanged } from "@/lib/data-events";
import type { Student } from "@/lib/types";

export default function NewStudentPage() {
  const router = useRouter();

  return (
    <>
      <PageHeader
        title="Add student"
        description="A student code is assigned automatically."
      />
      <Card className="max-w-3xl">
        <StudentForm
          submitLabel="Create student"
          onCancel={() => router.push("/students")}
          onSubmit={async (input) => {
            const student = await api<Student>("/students", {
              method: "POST",
              body: input,
            });
            notifyDataChanged();
            router.push(`/students/${student.id}`);
          }}
        />
      </Card>
    </>
  );
}
