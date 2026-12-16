import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <>
      <div>
        <h1 className="text-h2 font-bold">Sign in</h1>
        <p className="text-muted-foreground">Welcome back. See where your money went.</p>
      </div>
      <AuthForm mode="login" />
    </>
  );
}
