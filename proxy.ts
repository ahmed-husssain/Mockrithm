import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server'
import { NextResponse } from "next/server"

const isProtectedRoute = createRouteMatcher(['/user(.*)', '/admin(.*)', '/dashboard(.*)', '/interview(.*)', '/onboarding(.*)'])
const isAuthRoute = createRouteMatcher(['/sign-in(.*)', '/sign-up(.*)', '/forgot-password(.*)', '/reset-password(.*)'])

export default clerkMiddleware(async (auth, req) => {
  const host = req.headers.get("host") || "";
  const pathname = req.nextUrl.pathname;
  const url = req.nextUrl.clone();

  // 🚧 Dynamic Maintenance mode check
  if (!pathname.startsWith("/maintenance") && !pathname.startsWith("/api/maintenance") && !pathname.startsWith("/admin")) {
    try {
      let apiBase = "https://mockrithm.me";
      if (host.includes("localhost") || host.includes("127.0.0.1")) {
        apiBase = `http://${host}`;
      }
      const res = await fetch(`${apiBase}/api/maintenance`, {
        next: { revalidate: 10 }
      } as any);
      if (res.ok) {
        const data = await res.json();
        if (data && data.maintenance === true) {
          url.pathname = "/maintenance";
          return NextResponse.redirect(url);
        }
      }
    } catch (err) {
      console.error("[Maintenance Check Error]:", err);
    }
  }

  // 🔄 Redirect old resume URLs to the resume subdomain
  if (pathname.startsWith("/user/dashboard/resume") || pathname.startsWith("/user/resume")) {
    let newPath = pathname;
    if (pathname.startsWith("/user/dashboard/resume")) {
      newPath = pathname.replace("/user/dashboard/resume", "");
    } else if (pathname.startsWith("/user/resume")) {
      newPath = pathname.replace("/user/resume", "");
    }
    
    // Clean up double slashes or missing leading slash
    if (!newPath.startsWith("/")) {
      newPath = "/" + newPath;
    }
    
    // Map base paths to appropriate subdomain routes
    if (pathname === "/user/dashboard/resume" || pathname === "/user/dashboard/resume/") {
      newPath = "/dashboard";
    } else if (pathname === "/user/resume" || pathname === "/user/resume/") {
      newPath = "/";
    }

    const redirectUrl = `https://resume.mockrithm.me${newPath}${req.nextUrl.search}`;
    const redirectRes = NextResponse.redirect(redirectUrl);
    const origin = req.headers.get("origin") || "";
    const allowedOrigins = new Set([
      "https://mockrithm.me",
      "https://www.mockrithm.me",
      "https://resume.mockrithm.me",
      "https://accounts.mockrithm.me",
      ...(process.env.NODE_ENV !== "production" ? ["http://localhost:3000"] : []),
    ]);
    if (allowedOrigins.has(origin)) {
      redirectRes.headers.set("Access-Control-Allow-Origin", origin);
      redirectRes.headers.set("Access-Control-Allow-Credentials", "true");
      redirectRes.headers.set("Vary", "Origin");
    }
    redirectRes.headers.set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
    redirectRes.headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With, RSC, Next-Router-State-Tree, Next-Router-Prefetch");
    return redirectRes;
  }

  // 📖 Bypass Clerk auth for documentation subdomain
  if (host === "docs.mockrithm.me" || host.includes("docs.mockrithm.me")) {
    return NextResponse.next();
  }

  // 🎮 Bypass and forward games subdomain requests (handled by vercel.json rewrites)
  if (host === "games.mockrithm.me" || host.includes("games.mockrithm.me")) {
    return NextResponse.next();
  }

  // 📰 Bypass Clerk auth for blog subdomain
  if (host === "blog.mockrithm.me" || host.includes("blog.mockrithm.me")) {
    return NextResponse.next();
  }

  console.log(`[Proxy Log] Host: ${host} | Path: ${req.nextUrl.pathname}`);



  // 🔐 Redirect auth routes on apex domain to the accounts subdomain
  if (isAuthRoute(req) && (host === "mockrithm.me" || host === "www.mockrithm.me")) {
    const redirectUrl = `https://accounts.mockrithm.me${req.nextUrl.pathname}${req.nextUrl.search}`;
    return NextResponse.redirect(redirectUrl);
  }

  const { userId } = await auth()
  console.log(`[Proxy Log Auth] Path: ${req.nextUrl.pathname} | userId: ${userId}`);

  if (isAuthRoute(req) && userId) {
    url.pathname = "/"
    return NextResponse.redirect(url)
  }

  if (isProtectedRoute(req)) {
    await auth.protect()
  }
})

export const config = {
  matcher: [
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    // Always run for Clerk's auto-proxy path
    '/__clerk/:path*',
    '/(api|trpc)(.*)',
  ],
}
