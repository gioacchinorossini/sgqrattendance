import { AdminSection } from '@/admin-ui/section';
import { RfidScanner } from './RfidScanner';

export default function RfidScannerPage() {
  return <AdminSection name="rfid-scanner">
    <RfidScanner />
  </AdminSection>;
}
