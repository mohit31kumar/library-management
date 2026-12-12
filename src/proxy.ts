import { getToken } from 'next-auth/jwt';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export async function proxy(req: NextRequest) {
  const pathname = req.nextUrl.pathname;
  const isDevPath = pathname === '/dev' || pathname.startsWith('/dev/');
  const isDevApiPath = pathname === '/api/dev' || pathname.startsWith('/api/dev/');

  // The developer panel uses its own cookie and does not need NextAuth/Prisma.
  if (
    (isDevPath || isDevApiPath) &&
    pathname !== '/dev/login' &&
    req.cookies.get('dev_auth')?.value !== 'true'
  ) {
    const signInUrl = new URL('/dev/login', req.url);
    signInUrl.searchParams.set('callbackUrl', pathname);
    return NextResponse.redirect(signInUrl);
  }

  const isAdminPath = pathname === '/admin' || pathname.startsWith('/admin/');
  const isAdminApiPath = pathname === '/api/admin' || pathname.startsWith('/api/admin/');

  if (isAdminPath || isAdminApiPath) {
    const token = await getToken({ req });
    const isAdmin = token?.role === 'admin';

    if (!isAdmin && pathname !== '/admin/login') {
      const signInUrl = new URL('/admin/login', req.url);
      signInUrl.searchParams.set('callbackUrl', pathname);
      return NextResponse.redirect(signInUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/admin/:path*', '/api/admin/:path*', '/dev/:path*', '/api/dev/:path*'],
};