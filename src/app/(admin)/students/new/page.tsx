import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { StudentForm } from "@/components/students/student-form";

export default function NewStudentPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <Link
          href="/students"
          className="mb-2 inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" /> Back to students
        </Link>
        <h1 className="font-heading text-xl font-semibold">Add New Student</h1>
        <p className="text-sm text-muted-foreground">
          Register a student into the management system at the point of
          admission.
        </p>
      </div>
      <StudentForm mode="create" />
    </div>
  );
}
