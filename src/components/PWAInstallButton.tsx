import { useState } from 'react';
import { Download, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { Button, Modal } from './UI';

export function PWAInstallButton({
  compact = false,
  className = '',
}: {
  compact?: boolean;
  className?: string;
}) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <Button
        size={compact ? 'sm' : 'md'}
        onClick={install}
        className={className}
      >
        <Download className="w-4 h-4" />
        Instal Aplikasi
      </Button>
    );
  }

  return (
    <>
      <Button
        size={compact ? 'sm' : 'md'}
        variant="secondary"
        onClick={() => setShowGuide(true)}
        className={className}
      >
        <Download className="w-4 h-4" />
        {isIOS ? 'Instal di iPhone' : 'Cara Instal Offline'}
      </Button>
      <Modal
        open={showGuide}
        onClose={() => setShowGuide(false)}
        title={isIOS ? 'Instal di iPhone / iPad' : 'Instal Offline di HP Android'}
        maxWidth="max-w-md"
      >
        {isIOS ? (
          <div className="space-y-2 text-sm text-[#3c505c] dark:text-[#b2c4cf]">
            <p>1. Ketuk tombol <strong>Bagikan (Share)</strong> di bilah Safari.</p>
            <p>2. Pilih <strong>Tambahkan ke Layar Utama</strong>.</p>
            <p>3. Buka ikon myLiFEOS — seluruh fitur inti bekerja offline.</p>
          </div>
        ) : (
          <div className="space-y-2.5 text-sm text-[#3c505c] dark:text-[#b2c4cf]">
            <p>
              <strong>Lewat Chrome (Offline PWA):</strong> Ketuk menu titik tiga (⋮) di pojok kanan atas lalu pilih <strong>Instal aplikasi / Tambahkan ke layar utama</strong>. Setelah tersimpan, aplikasi bisa dibuka tanpa internet.
            </p>
            <p>
              <strong>Lewat file HTML mandiri:</strong> Unduh <strong>myLiFEOS_2.0.html</strong> di bawah untuk diubah menjadi APK offline penuh tanpa link web.
            </p>
          </div>
        )}
        <div className="flex justify-end mt-5">
          <Button variant="secondary" onClick={() => setShowGuide(false)}>
            Mengerti
          </Button>
        </div>
      </Modal>
    </>
  );
}

export function OfflineBanner() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 lg:bottom-5 left-4 z-50 inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#b45309] text-white text-xs font-medium shadow-lg no-print"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      Mode offline — data tersimpan di perangkat
    </div>
  );
}
