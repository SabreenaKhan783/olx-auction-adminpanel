import AuthProvider from '@/components/providers/AuthProvider';
import { ToastProviderWrapper } from '@/components/ui/Toast';
import './globals.css';

export const metadata = {
  title: 'OLX Auction - Admin Panel',
  description: 'Administration panel for OLX Auction',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col antialiased">
        <AuthProvider>
          <ToastProviderWrapper>{children}</ToastProviderWrapper>
        </AuthProvider>
      </body>
    </html>
  );
}
