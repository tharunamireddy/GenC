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
export const metadata:Metadata={title:'GenC — Learn. Build. Become.',description:'Classroom training, purposeful practice, and a clearer path to what comes next. GenC college training platform.'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{__html:`try{document.documentElement.dataset.theme=localStorage.getItem('genc-theme')||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light')}catch(e){}`}}/></head><body>{children}</body></html>}
