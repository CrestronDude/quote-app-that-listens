import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import '@fontsource-variable/mona-sans/wdth.css';
import './look.css';

export const metadata: Metadata = {
  title: 'Say the job, get the quote',
  description: 'Say what the job is, and it becomes a quote. The model writes the lines, and code does the sums.',
};

export const viewport: Viewport = { themeColor: '#0E1211' };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
