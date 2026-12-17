import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Tisch-QR-Code · OpenEOS Shop',
  robots: { index: false },
};

export default function TableCodeLayout({ children }: { children: React.ReactNode }) {
  return children;
}
