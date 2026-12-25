import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import '@fontsource-variable/mona-sans/wdth.css';
import './look.css';

export const metadata: Metadata = {
  title: 'Say the job',
  description: 'Say what the job is and read it a moment later. The words are made on your own computer.',
};

export const viewport: Viewport = { themeColor: '#0E1211' };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
