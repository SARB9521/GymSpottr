import { useEffect, useRef, useState } from 'react';
import { Dumbbell, Loader2, RotateCcw, Send, Sparkles } from 'lucide-react';
import { api, getApiErrorMessage } from '../lib/api.ts';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

const COACH_STARTER_CHIPS = [
  'High-protein vegetarian diet plan',
  '6-day muscle gain workout split',
  'Pre-workout & post-workout meal ideas',
  'How to break a bench press plateau',
];

/** Strip leftover Markdown symbols (#, *, **, backticks) while preserving paragraphs and numbered steps. */
function formatCoachMessage(text: string): string {
  return text
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^\s*\*\s+/gm, '')
    .replace(/\*/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const WELCOME_MESSAGE: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  content:
    "I'm your GymSpottr Coach. Ask me anything about workout splits, lifting form, recovery, or Indian high-protein nutrition.",
};

interface MemberFitnessChatProps {
  prefillRequest?: { id: number; text: string } | null;
  onError: (message: string) => void;
}

export function MemberFitnessChat({ prefillRequest, onError }: MemberFitnessChatProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const chatInputRef = useRef<HTMLInputElement | null>(null);
  const hasUserMessages = messages.some((m) => m.role === 'user');

  useEffect(() => {
    if (!prefillRequest) return;
    setInput(prefillRequest.text);
    chatInputRef.current?.focus();
  }, [prefillRequest]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, sending]);

  const sendQuestion = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setSending(true);

    try {
      const historyPayload = nextMessages.slice(-6).map((m) => ({
        role: m.role,
        content: m.content,
      }));
      const { data } = await api.post<{ reply: string }>('/ai/fitness-chat', {
        message: trimmed,
        history: historyPayload,
      });

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: data.reply,
        },
      ]);
    } catch (err) {
      onError(getApiErrorMessage(err, 'Could not reach Fitness Coach.'));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-red-500/25 bg-zinc-900/90 shadow-xl shadow-red-950/25">
      {/* Sleek Coach Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800/80 bg-[#09090b]/80 px-4 py-3.5 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-red-600 to-red-500 text-white shadow-md shadow-red-700/30">
            <Dumbbell className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-lg font-extrabold uppercase italic tracking-wide text-white">
              GymSpottr Coach
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {hasUserMessages && (
            <button
              type="button"
              disabled={sending}
              onClick={() => setMessages([WELCOME_MESSAGE])}
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-[11px] font-medium text-zinc-400 transition hover:border-zinc-700 hover:text-zinc-200 disabled:opacity-40"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Clear chat</span>
            </button>
          )}
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
            <span>AI Online</span>
          </span>
        </div>
      </div>

      {/* Starter Recommendation Chips (collapsed once conversation begins) */}
      {!hasUserMessages && (
        <div className="flex flex-wrap gap-2 border-b border-zinc-800/80 bg-zinc-950/40 px-4 py-3.5 sm:px-6">
          {COACH_STARTER_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              disabled={sending}
              onClick={() => void sendQuestion(chip)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-zinc-700 bg-[#09090b]/80 px-3 py-1.5 text-left text-xs font-medium text-zinc-200 transition hover:border-red-500/50 hover:bg-red-500/10 hover:text-white disabled:opacity-50"
            >
              <Sparkles className="h-3 w-3 text-red-500" />
              <span>{chip}</span>
            </button>
          ))}
        </div>
      )}

      {/* Chat Conversation Stream */}
      <div className="max-h-[420px] space-y-4 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex items-end gap-2.5 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            {msg.role === 'assistant' && (
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-red-500/35 bg-gradient-to-br from-red-700 to-red-600 text-white shadow-sm">
                <Dumbbell className="h-3.5 w-3.5" />
              </div>
            )}

            <div
              className={`max-w-[82%] whitespace-pre-line text-sm ${
                msg.role === 'user'
                  ? 'rounded-2xl rounded-br-sm bg-gradient-to-r from-red-700 to-red-600 px-4 py-2.5 font-medium text-white shadow-md shadow-red-900/25'
                  : 'rounded-2xl rounded-bl-sm border border-zinc-700/70 bg-zinc-800/85 px-4 py-3 leading-relaxed text-zinc-100'
              }`}
            >
              {msg.role === 'assistant' ? formatCoachMessage(msg.content) : msg.content}
            </div>
          </div>
        ))}

        {sending && (
          <div className="flex items-end gap-2.5 justify-start">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-red-500/35 bg-gradient-to-br from-red-700 to-red-600 text-white">
              <Dumbbell className="h-3.5 w-3.5" />
            </div>
            <div className="rounded-2xl rounded-bl-sm border border-zinc-700/70 bg-zinc-800/85 px-4 py-3 text-xs font-medium text-red-300">
              Coach is thinking...
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Docked Bottom Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendQuestion(input);
        }}
        className="flex flex-col gap-2.5 border-t border-zinc-800/80 bg-[#09090b]/90 px-4 py-3.5 sm:flex-row sm:items-center sm:px-6"
      >
        <input
          ref={chatInputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about workout splits, exercise form, recovery, or Indian diet..."
          className="min-h-[44px] w-full rounded-xl border border-zinc-800 bg-zinc-900/90 px-3.5 py-2.5 text-base text-white placeholder-zinc-500 outline-none transition focus:border-red-500 sm:text-sm"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-red-700 via-red-600 to-red-500 px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white shadow-lg shadow-red-700/25 transition hover:from-red-600 hover:to-red-400 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
        >
          {sending ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Sending...</span>
            </>
          ) : (
            <>
              <Send className="h-3.5 w-3.5" />
              <span>Send</span>
            </>
          )}
        </button>
      </form>
    </div>
  );
}
