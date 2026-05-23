"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { Skeleton } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";
import {
  StudentForm,
  type StudentFormValues,
} from "@/components/students/student-form";

type StudentResponse = {
  student: {
    id: string;
    registrationNumber: string;
    fullName: string;
    fatherName: string | null;
    motherName: string | null;
    email: string | null;
    dateOfBirth: string | null;
    enrollmentDate: string;
    program: { id: string };
    status: string;
  };
};

export default function EditStudentPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const [initial, setInitial] = useState<StudentFormValues | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<StudentResponse>(`/api/students/${id}`)
      .then(({ student }) => {
        setInitial({
          registrationNumber: student.registrationNumber,
          fullName: student.fullName,
          fatherName: student.fatherName ?? "",
          motherName: student.motherName ?? "",
          email: student.email ?? "",
          dateOfBirth: student.dateOfBirth ? student.dateOfBirth.slice(0, 10) : "",
          enrollmentDate: student.enrollmentDate.slice(0, 10),
          programId: student.program.id,
          status: student.status,
        });
      })
      .catch((e: Error) => setError(e.message));
  }, [id]);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <Link
          href={`/students/${id}`}
          className="mb-2 inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" /> Back to student
        </Link>
        <h1 className="font-heading text-xl font-semibold">Edit Student</h1>
        <p className="text-sm text-muted-foreground">
          Update the student&apos;s administrative record.
        </p>
      </div>

      {error && <Card className="p-6 text-sm text-destructive">{error}</Card>}
      {!error && !initial && <Skeleton className="h-96 rounded-xl" />}
      {initial && <StudentForm mode="edit" studentId={id} initial={initial} />}
    </div>
  );
}
