import { ExternalLink, Inbox, RefreshCw, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authApi, type OutboxEmail } from '../services/authApi';

export function SandboxOutboxDrawer({ refreshKey }: { refreshKey?: string }) {
  const [available, setAvailable] = useState(false);
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<OutboxEmail[]>([]);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const loadOutbox = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authApi.getDevOutbox();
      setAvailable(true);
      setMessages(res.data.messages);
    } catch {
      setAvailable(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOutbox();
  }, [loadOutbox, refreshKey]);

  if (!available) {
    return null;
  }

  const handleOpenActionUrl = (actionUrl: string) => {
    try {
      const url = new URL(actionUrl);
      navigate(`${url.pathname}${url.search}`);
      setOpen(false);
    } catch {
      window.location.href = actionUrl;
    }
  };

  return (
    <div className="fixed right-4 bottom-4 z-40">
      {!open ? (
        <button
          type="button"
          onClick={() => {
            void loadOutbox();
            setOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-[#11141a]/95 px-3.5 py-2 text-xs font-medium text-[#d4d8e1] shadow-lg backdrop-blur-md transition-all hover:border-[#c8b89a]/45 hover:text-white"
        >
          <Inbox className="h-3.5 w-3.5 text-[#c8b89a]" />
          <span>Sandbox Mail</span>
          {messages.length > 0 && (
            <span className="rounded-full bg-[#c8b89a]/20 px-1.5 py-0.5 font-mono text-[10px] text-[#e7d6b7]">
              {messages.length}
            </span>
          )}
        </button>
      ) : (
        <div className="surface-obsidian w-[min(92vw,380px)] rounded-xl p-4 shadow-2xl">
          <div className="mb-3 flex items-center justify-between border-b border-white/8 pb-2.5">
            <div className="flex items-center gap-2">
              <Inbox className="h-4 w-4 text-[#c8b89a]" />
              <span className="text-xs font-semibold tracking-wide text-[#f3f4f6]">
                Sandbox Email Outbox
              </span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => void loadOutbox()}
                aria-label="Refresh sandbox outbox"
                className="rounded p-1 text-[#8a92a1] hover:bg-white/6 hover:text-white"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
                />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close sandbox outbox"
                className="rounded p-1 text-[#8a92a1] hover:bg-white/6 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {messages.length === 0 ? (
            <p className="py-4 text-center text-xs text-[#6f7785]">
              No outbound emails captured yet. Register or request a password reset to inspect tokens here.
            </p>
          ) : (
            <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className="rounded-lg border border-white/8 bg-[#090b0f]/90 p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#c8b89a]">
                      {msg.kind === 'verification' ? 'Verify Email' : 'Reset Password'}
                    </span>
                    <span className="font-mono text-[10px] text-[#656c7a]">
                      {new Date(msg.sentAt).toLocaleTimeString()}
                    </span>
                  </div>
                  <p className="mt-1 truncate font-medium text-[#e4e6eb]">
                    {msg.to}
                  </p>
                  <p className="truncate text-[11px] text-[#8a92a1]">
                    {msg.subject}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleOpenActionUrl(msg.actionUrl)}
                    className="mt-2 inline-flex items-center gap-1.5 rounded border border-[#c8b89a]/30 bg-[#c8b89a]/10 px-2.5 py-1 text-[11px] font-medium text-[#e7d6b7] transition-colors hover:bg-[#c8b89a]/20"
                  >
                    <span>Open Action Link</span>
                    <ExternalLink className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
