import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

type Listener = () => void;

let cachedPrompt: BeforeInstallPromptEvent | null = null;
let installedFlag = false;
const subscribers = new Set<Listener>();
let initialized = false;

function checkIsStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true;
}

function notifySubscribers() {
  subscribers.forEach((cb) => cb());
}

function ensurePwaListeners() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;
  installedFlag = checkIsStandalone();

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    cachedPrompt = event as BeforeInstallPromptEvent;
    notifySubscribers();
  });

  window.addEventListener('appinstalled', () => {
    cachedPrompt = null;
    installedFlag = true;
    notifySubscribers();
  });

  const mediaQuery = window.matchMedia('(display-mode: standalone)');
  mediaQuery.addEventListener?.('change', (event) => {
    if (event.matches) {
      cachedPrompt = null;
      installedFlag = true;
      notifySubscribers();
    }
  });
}

ensurePwaListeners();

export function InstallAppButton({ className = '' }: { className?: string }) {
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(
    () => cachedPrompt,
  );
  const [isInstalled, setIsInstalled] = useState<boolean>(
    () => installedFlag || checkIsStandalone(),
  );
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    ensurePwaListeners();
    const sync = () => {
      setPromptEvent(cachedPrompt);
      setIsInstalled(installedFlag || checkIsStandalone());
    };
    sync();
    subscribers.add(sync);
    return () => {
      subscribers.delete(sync);
    };
  }, []);

  if (isInstalled || !promptEvent) {
    return null;
  }

  const handleInstall = async () => {
    if (!promptEvent || installing) return;
    setInstalling(true);
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      cachedPrompt = null;
      if (choice.outcome === 'accepted') {
        installedFlag = true;
      }
      notifySubscribers();
    } finally {
      setInstalling(false);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleInstall()}
      disabled={installing}
      aria-label="Install GymSpottr app"
      className={`inline-flex items-center gap-1.5 rounded-lg border border-red-600/40 bg-red-600/15 px-2.5 py-1.5 text-xs font-bold uppercase tracking-wider text-red-300 transition hover:border-red-500 hover:bg-red-600/25 hover:text-white disabled:opacity-60 ${className}`}
    >
      <Download className="h-3.5 w-3.5 shrink-0" />
      <span className="hidden sm:inline">Install App</span>
      <span className="sm:hidden">Install</span>
    </button>
  );
}
