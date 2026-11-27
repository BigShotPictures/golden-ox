import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

/** Sends signed-out visitors to the login page. */
export function proxy(request: NextRequest) {
  if (request.cookies.has("session")) {
    return NextResponse.next();
  }

  return NextResponse.redirect(new URL("/login", request.url));
}
