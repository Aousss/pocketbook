import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

// Real session check (reads the database). proxy.ts only checks that a cookie exists.
export const getSession = cache(async () =>
  auth.api.getSession({ headers: await headers() }),
);

// Use in every page, server action and query that touches user data.
export async function requireUser() {
  const session = await getSession();
  if (!session) redirect("/login");
  return session.user;
}
