import {headers} from 'next/headers';
import {siteUrl,siteTitle,siteDescription} from '@/lib/site';
import type {Metadata} from 'next';
import './globals.css';
import './practice.css';
import './glass.css';
import './assessment.css';
import './calendar.css';
import './announcements.css';
import './accordion.css';
import './mobile-navigation.css';
import './attendance.css';
import './admin-motion.css';
export const metadata:Metadata={
  title:siteTitle,
  description:siteDescription,
  alternates:{canonical:siteUrl},
  verification:{google:'xVLgDuSLK2zGDOriuLxjA3XUBTyasQrJ6DfkY3XJazk'},
  openGraph:{type:'website',siteName:'GenC',title:siteTitle,description:siteDescription,url:siteUrl},
};
const website={
  '@context':'https://schema.org',
  '@type':'WebSite',
  name:'GenC',
  alternateName:['Gen-C','GenC Student Portal'],
  url:siteUrl,
};
export default async function RootLayout({children}:{children:React.ReactNode}){const nonce=(await headers()).get('x-nonce')||undefined;return <html lang="en" suppressHydrationWarning><head><script nonce={nonce} dangerouslySetInnerHTML={{__html:`try{document.documentElement.dataset.theme=localStorage.getItem('genc-theme')||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light')}catch(e){}`}}/></head><body><script nonce={nonce} type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(website).replace(/</g,'\\u003c')}}/>{children}</body></html>}
