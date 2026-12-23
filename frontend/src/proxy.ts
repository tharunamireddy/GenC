import {NextRequest,NextResponse} from 'next/server';

export function proxy(request:NextRequest){
 const headers=new Headers(request.headers);
 headers.delete('x-genc-ingress');
 if(request.nextUrl.pathname.startsWith('/api/')){
  const secret=process.env.GENC_INGRESS_SECRET;
  if(secret)headers.set('x-genc-ingress',secret);
  return NextResponse.next({request:{headers}});
 }
 if(process.env.NODE_ENV!=='production')return NextResponse.next();
 const nonce=Buffer.from(crypto.randomUUID()).toString('base64');
 // Inline styles support CodeMirror and motion. Code Studio previews use an opaque sandbox.
 const policy=[
  "default-src 'self'", "object-src 'none'", "base-uri 'none'", "frame-ancestors 'none'",
  "form-action 'self'", "style-src 'self' 'unsafe-inline'", "font-src 'self' data:",
  "img-src 'self' data: blob:", "worker-src 'self' blob:", "frame-src 'self' data:",
  "script-src 'self' 'nonce-"+nonce+"' 'strict-dynamic' 'wasm-unsafe-eval'",
  "connect-src 'self' blob: data:"
 ].join('; ');
 headers.set('Content-Security-Policy',policy);
 headers.set('x-nonce',nonce);
 const response=NextResponse.next({request:{headers}});
 response.headers.set('Content-Security-Policy',policy);
 response.headers.set('Cache-Control','private, no-store');
 return response;
}
export const config={matcher:['/','/api/:path*']};
