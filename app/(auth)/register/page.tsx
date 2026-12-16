import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";

export const metadata: Metadata = { title: "Create your account" };

export default function RegisterPage() {
  return (
    <>
      <div>
        <h1 className="text-h2 font-bold">Create your account</h1>
        <p className="text-muted-foreground">Import your transactions and see your trends.</p>
      </div>
      <AuthForm mode="register" />
    </>
  );
}
