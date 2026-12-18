import { useCallback, useState, type FormEvent } from 'react';
import { Clock, Mail, MapPin, Send } from 'lucide-react';
import { ToastStack, type ToastItem } from '../components/ToastStack.tsx';

export function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [clubName, setClubName] = useState('');
  const [message, setMessage] = useState('');
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [
      ...prev.slice(-2),
      {
        id,
        type: 'success',
        title: 'Message sent',
        message: `Thanks ${name || 'there'}. We will reply to ${email} within one business day.`,
      },
    ]);
    window.setTimeout(() => dismissToast(id), 5000);

    setName('');
    setEmail('');
    setClubName('');
    setMessage('');
  };

  return (
    <div className="bg-[#070709] text-zinc-100">
      <ToastStack toasts={toasts} onDismiss={dismissToast} />

      <div className="mx-auto max-w-7xl space-y-10 px-4 py-16 sm:px-6">
        <div className="max-w-2xl space-y-3">
          <p className="text-xs font-bold uppercase tracking-widest text-red-500">Contact</p>
          <h1 className="font-display text-3xl font-black uppercase italic tracking-tight text-white sm:text-5xl">
            Support and club onboarding.
          </h1>
          <p className="text-sm leading-relaxed text-zinc-400">
            Reach out for multi-branch club setup, QR standee printing questions, or account help.
          </p>
        </div>

        <div className="grid gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/90 p-5 shadow-md transition hover:border-red-600/40">
              <div className="flex items-start gap-3">
                <Mail className="mt-0.5 h-4 w-4 text-red-500" />
                <div>
                  <h2 className="text-xs font-semibold text-white">Support Email</h2>
                  <p className="mt-1 text-xs text-amber-400">support@gymspottr.app</p>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/90 p-5 shadow-md transition hover:border-red-600/40">
              <div className="flex items-start gap-3">
                <Clock className="mt-0.5 h-4 w-4 text-red-500" />
                <div>
                  <h2 className="text-xs font-semibold text-white">Support Hours</h2>
                  <p className="mt-1 text-xs text-zinc-400">
                    Monday – Saturday · 7:00 AM – 10:00 PM IST
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/90 p-5 shadow-md transition hover:border-red-600/40">
              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-4 w-4 text-red-500" />
                <div>
                  <h2 className="text-xs font-semibold text-white">Location</h2>
                  <p className="mt-1 text-xs text-zinc-400">Chandigarh, India</p>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/90 p-6 shadow-md lg:col-span-7">
            <h2 className="text-sm font-bold uppercase tracking-wider text-white">
              Send a message
            </h2>
            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-400">Name</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Arjun Mehta"
                    className="w-full rounded-lg border border-zinc-800 bg-[#070709] px-3.5 py-2 text-sm text-white placeholder-zinc-500 outline-none focus:border-red-600"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-400">Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="arjun@club.in"
                    className="w-full rounded-lg border border-zinc-800 bg-[#070709] px-3.5 py-2 text-sm text-white placeholder-zinc-500 outline-none focus:border-red-600"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                  Gym / Club Name (optional)
                </label>
                <input
                  type="text"
                  value={clubName}
                  onChange={(e) => setClubName(e.target.value)}
                  placeholder="IronHouse Fitness"
                  className="w-full rounded-lg border border-zinc-800 bg-[#070709] px-3.5 py-2 text-sm text-white placeholder-zinc-500 outline-none focus:border-red-600"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-400">Message</label>
                <textarea
                  required
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="How can we help?"
                  className="w-full rounded-lg border border-zinc-800 bg-[#070709] px-3.5 py-2 text-sm text-white placeholder-zinc-500 outline-none focus:border-red-600"
                />
              </div>

              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white shadow-lg shadow-red-700/20 transition hover:from-red-600 hover:to-red-400"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Send message</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
