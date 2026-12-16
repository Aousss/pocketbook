import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

const authPages = ["/login", "/register"];

// Fast redirect only: checks a session cookie exists, not that it is valid.
// Real checks happen in requireUser() wherever user data is read or changed.
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  // No "signed in, leave /login" redirect here: a stale cookie would loop with requireUser().
  if (!getSessionCookie(request) && !authPages.includes(pathname)) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  // Everything except the auth API, Next.js internals and static files.
  matcher: ["/((?!api/auth|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|ico|csv)$).*)"],
};
