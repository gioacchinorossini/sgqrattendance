import { AdminSection } from '@/admin-ui/section';
import { QrScanner } from './QrScanner';

export default function QrScannerPage() {
  return <AdminSection name="qr-scanner">
    <QrScanner />
  </AdminSection>;
}
