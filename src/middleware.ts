import { NextResponse, type NextRequest } from "next/server";

// First line of defence only: the real check (token hash lookup, expiry, revocation,
// active user, role permissions) happens server-side in every page and action.
export function middleware(req: NextRequest) {
  const hasSession = !!req.cookies.get("sinna_session")?.value;
  const { pathname } = req.nextUrl;
  if ((pathname.startsWith("/app") || pathname.startsWith("/print")) && !hasSession) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  const res = NextResponse.next();
  if (pathname.startsWith("/app") || pathname.startsWith("/print")) {
    res.headers.set("Cache-Control", "no-store, max-age=0");
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  return res;
}

export const config = { matcher: ["/app/:path*", "/print/:path*"] };
