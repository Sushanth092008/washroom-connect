import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react';
import {
  ArrowUp,
  ArrowUpRight,
  MessageSquare,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  getAssistantReply,
  type AssistantAction,
  type AssistantContext,
} from '../lib/washroomAssistantEngine';
import type { DashboardStats } from '../types/washroom';
import type { AppRoute } from './LandingPage';

interface ChatMessage {
  id: string;
  sender: 'assistant' | 'user';
  text: string;
  timestamp: string;
  actions?: AssistantAction[];
  suggestions?: string[];
}

interface WashroomCareChatbotProps {
  stats: DashboardStats | null;
  hasMobileBottomBar?: boolean;
  onNavigate: (
    route: AppRoute,
    options?: {
      building?: string;
      category?: string;
      complaintId?: string;
    }
  ) => void;
}

const STORAGE_KEY = 'washroom_connect_chat_history_v1';

const WELCOME_SUGGESTIONS = [
  'Find a washroom',
  'How do I report an issue?',
  'Track my complaint',
  'What are the 10 maintenance categories?',
];

const WELCOME_TEXT =
  "Hi! I'm WashroomCare Assistant.\n\n" +
  'I can help you find washrooms, understand maintenance issues, report problems and track complaints.';

function createWelcomeMessage(): ChatMessage {
  return {
    id: 'welcome',
    sender: 'assistant',
    text: WELCOME_TEXT,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    suggestions: WELCOME_SUGGESTIONS,
  };
}

function renderInlineMarkdown(line: string): ReactNode[] {
  const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-[#1C2026]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-[#FAF9F7] border border-[#E5E2DC] font-mono text-[12px] text-[#C4550C] break-all"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function renderFormattedText(text: string): ReactNode {
  const blocks = text.split(/\n{2,}/);
  return (
    <div className="space-y-2.5 text-[13.5px] leading-[1.6] text-[#2C313A] break-words">
      {blocks.map((block, bIdx) => {
        const lines = block.split('\n').filter((l) => l.length > 0);
        const isBulletList = lines.length > 0 && lines.every((l) => /^•\s+/.test(l));
        const isNumberList = lines.length > 0 && lines.every((l) => /^\d+\.\s+/.test(l));

        if (isBulletList) {
          return (
            <ul key={bIdx} className="space-y-1.5 pl-4 list-disc marker:text-[#F47721]">
              {lines.map((line, lIdx) => (
                <li key={lIdx}>{renderInlineMarkdown(line.replace(/^•\s+/, ''))}</li>
              ))}
            </ul>
          );
        }

        if (isNumberList) {
          return (
            <ol key={bIdx} className="space-y-1.5 pl-4 list-decimal marker:text-[#666E7A] marker:font-medium">
              {lines.map((line, lIdx) => (
                <li key={lIdx}>{renderInlineMarkdown(line.replace(/^\d+\.\s+/, ''))}</li>
              ))}
            </ol>
          );
        }

        return (
          <div key={bIdx} className="space-y-1">
            {lines.map((line, lIdx) => {
              if (/^•\s+/.test(line)) {
                return (
                  <p key={lIdx} className="pl-3 relative">
                    <span aria-hidden="true" className="absolute left-0 text-[#F47721]">
                      &bull;
                    </span>
                    {renderInlineMarkdown(line.replace(/^•\s+/, ''))}
                  </p>
                );
              }
              return <p key={lIdx}>{renderInlineMarkdown(line)}</p>;
            })}
          </div>
        );
      })}
    </div>
  );
}

function AssistantMiniIcon() {
  return (
    <span
      aria-hidden="true"
      className="w-6 h-6 rounded-md bg-[#F47721] inline-flex items-center justify-center shrink-0"
    >
      <svg width="14" height="14" viewBox="0 0 28 28" fill="none">
        <path
          d="M7.5 10.5L10.2 18.5L14 11.8L17.8 18.5L20.5 10.5"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="14" cy="7.2" r="1.5" fill="#FFFFFF" />
      </svg>
    </span>
  );
}

export function WashroomCareChatbot({
  stats,
  hasMobileBottomBar = false,
  onNavigate,
}: WashroomCareChatbotProps) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [context, setContext] = useState<AssistantContext>({});
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as ChatMessage[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          if (parsed.length === 1 && parsed[0]?.id === 'welcome') {
            return [createWelcomeMessage()];
          }
          return parsed;
        }
      }
    } catch {
      // Ignore storage errors
    }
    return [createWelcomeMessage()];
  });

  const launcherRef = useRef<HTMLButtonElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const justSubmittedWithEnterRef = useRef(false);

  // Persist local chat history
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-40)));
    } catch {
      // Ignore storage quota errors
    }
  }, [messages]);

  // Auto-resize textarea cleanly within sensible bounds (24px..120px)
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [input, open]);

  // Scroll to newest message & focus input when opened
  useEffect(() => {
    if (!open) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    const timer = window.setTimeout(() => {
      textareaRef.current?.focus();
    }, 60);
    return () => window.clearTimeout(timer);
  }, [open, messages.length]);

  // Escape-to-close keyboard accessibility
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        launcherRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const sendMessage = (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed) return;

    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: trimmed,
      timestamp: now,
    };

    const reply = getAssistantReply(trimmed, { ...context, stats });
    const assistantMsg: ChatMessage = {
      id: `bot-${Date.now() + 1}`,
      sender: 'assistant',
      text: reply.text,
      timestamp: now,
      actions: reply.actions,
      suggestions: reply.suggestions,
    };

    setContext((prev) => ({ ...prev, ...reply.contextUpdate }));
    setMessages((prev) => [...prev, userMsg, assistantMsg]);
    setInput('');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const handleTextareaKeyDown = (e: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      justSubmittedWithEnterRef.current = true;
      sendMessage(input);
      window.setTimeout(() => {
        justSubmittedWithEnterRef.current = false;
      }, 0);
    }
  };

  const handleClearChat = () => {
    const welcome = createWelcomeMessage();
    setMessages([welcome]);
    setContext({});
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
    textareaRef.current?.focus();
  };

  const handleActionClick = (action: AssistantAction) => {
    onNavigate(action.route, {
      building: action.params?.building,
      category: action.params?.category,
      complaintId: action.params?.complaintId,
    });
    if (window.innerWidth < 640) {
      setOpen(false);
    }
  };

  const lastAssistantIdx = messages.reduce(
    (acc, m, idx) => (m.sender === 'assistant' ? idx : acc),
    -1
  );

  return (
    <>
      {/* Minimal Floating Launcher */}
      {!open && (
        <button
          ref={launcherRef}
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open WashroomCare Assistant"
          className={`fixed ${
            hasMobileBottomBar ? 'bottom-[70px] lg:bottom-6' : 'bottom-4 sm:bottom-6'
          } right-4 sm:right-6 z-40 inline-flex items-center gap-2.5 pl-2.5 pr-4 py-2 rounded-full bg-[#FFFFFF] text-[#1C2026] border border-[#E5E2DC] shadow-[0_8px_24px_-6px_rgba(28,32,38,0.16)] hover:border-[#F47721] hover:shadow-[0_10px_28px_-6px_rgba(244,119,33,0.22)] transition-[border-color,box-shadow,transform] duration-150 hover:-translate-y-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47721] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF9F7]`}
        >
          <span className="w-7 h-7 rounded-full bg-[#F47721] text-white flex items-center justify-center shrink-0">
            <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
          </span>
          <span className="font-display text-[13px] font-semibold tracking-tight whitespace-nowrap">
            WashroomCare
          </span>
        </button>
      )}

      {/* Conversational Dialog */}
      {open && (
        <section
          role="dialog"
          aria-modal="false"
          aria-label="WashroomCare Assistant"
          className={`fixed inset-x-0 top-0 ${
            hasMobileBottomBar ? 'bottom-[54px]' : 'bottom-0'
          } sm:inset-auto sm:bottom-6 sm:right-6 z-50 sm:w-[460px] sm:max-w-[calc(100vw-3rem)] sm:h-[660px] sm:max-h-[calc(100vh-3rem)] flex flex-col bg-[#FFFFFF] border border-[#E5E2DC] rounded-none sm:rounded-2xl shadow-[0_14px_40px_-12px_rgba(28,32,38,0.18)] overflow-hidden wc-modal-enter`}
        >
          {/* Compact Fixed Header */}
          <header className="px-4 py-2.5 bg-[#FFFFFF] border-b border-[#EFECE6] flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <AssistantMiniIcon />
              <div className="min-w-0">
                <h2 className="font-display text-[13.5px] font-semibold text-[#1C2026] leading-tight truncate">
                  WashroomCare Assistant
                </h2>
                <p className="flex items-center gap-1.5 text-[11px] text-[#666E7A] truncate">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#157347] shrink-0" aria-hidden="true" />
                  <span>Online · Offline FAQ Engine</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={handleClearChat}
                title="Clear conversation"
                aria-label="Clear conversation"
                className="p-1.5 rounded-lg text-[#666E7A] hover:text-[#1C2026] hover:bg-[#FAF9F7] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47721]"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  launcherRef.current?.focus();
                }}
                title="Close assistant (Esc)"
                aria-label="Close WashroomCare Assistant"
                className="p-1.5 rounded-lg text-[#666E7A] hover:text-[#1C2026] hover:bg-[#FAF9F7] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47721]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </header>

          {/* Scrollable Conversational Feed */}
          <div
            aria-live="polite"
            className="flex-1 overflow-y-auto overflow-x-hidden px-4 py-4 sm:px-5 sm:py-5 space-y-5 bg-[#FFFFFF]"
          >
            {messages.map((msg, idx) => {
              const isUser = msg.sender === 'user';
              const isLatestAssistant = !isUser && idx === lastAssistantIdx;

              if (isUser) {
                return (
                  <div key={msg.id} className="flex flex-col items-end">
                    <div className="max-w-[82%] rounded-2xl rounded-br-sm bg-[#F4F2EE] text-[#1C2026] px-3.5 py-2 text-[13.5px] leading-[1.55] break-words">
                      <p className="whitespace-pre-wrap">{msg.text}</p>
                    </div>
                    <span className="mt-1 px-1 text-[10.5px] text-[#8C939F] tabular-nums">
                      {msg.timestamp}
                    </span>
                  </div>
                );
              }

              return (
                <div key={msg.id} className="flex items-start gap-2.5">
                  <div className="pt-0.5 shrink-0">
                    <AssistantMiniIcon />
                  </div>

                  <div className="min-w-0 flex-1 space-y-2.5">
                    {renderFormattedText(msg.text)}

                    {/* Compact Inline Action Links / Subtle Buttons */}
                    {msg.actions && msg.actions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {msg.actions.map((action) => (
                          <button
                            key={`${msg.id}-${action.label}`}
                            type="button"
                            onClick={() => handleActionClick(action)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E5E2DC] bg-[#FAF9F7] text-[12px] font-medium text-[#1C2026] hover:border-[#F47721] hover:bg-[#FFF8F3] hover:text-[#C4550C] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47721]"
                          >
                            <span>{action.label}</span>
                            <ArrowUpRight className="w-3 h-3 text-[#F47721] shrink-0" aria-hidden="true" />
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Wrapping Suggested Prompts (Zero Horizontal Scroll) */}
                    {isLatestAssistant && msg.suggestions && msg.suggestions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {msg.suggestions.map((suggestion) => (
                          <button
                            key={suggestion}
                            type="button"
                            onClick={() => sendMessage(suggestion)}
                            className="text-left px-2.5 py-1 rounded-lg border border-[#E5E2DC] bg-[#FFFFFF] text-[12px] text-[#4B5260] hover:border-[#F47721]/60 hover:bg-[#FAF9F7] hover:text-[#1C2026] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47721]"
                          >
                            {suggestion}
                          </button>
                        ))}
                      </div>
                    )}

                    {msg.id !== 'welcome' && (
                      <p className="text-[10.5px] text-[#8C939F] tabular-nums">
                        {msg.timestamp}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>

          {/* ChatGPT-Inspired Fixed Bottom Composer */}
          <div className="px-3.5 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-[#FFFFFF] border-t border-[#EFECE6] shrink-0">
            <form
              onSubmit={handleSubmit}
              className="rounded-2xl border border-[#E5E2DC] bg-[#FAF9F7] focus-within:bg-[#FFFFFF] focus-within:border-[#F47721] focus-within:ring-2 focus-within:ring-[#F47721]/15 transition-[border-color,background-color,box-shadow] duration-150 flex items-end gap-2 pl-3.5 pr-2 py-2"
            >
              <textarea
                ref={textareaRef}
                rows={1}
                value={input}
                onChange={(e) => {
                  const next = e.target.value;
                  if (justSubmittedWithEnterRef.current && next === '\n') {
                    justSubmittedWithEnterRef.current = false;
                    setInput('');
                    return;
                  }
                  justSubmittedWithEnterRef.current = false;
                  setInput(next);
                }}
                onKeyDown={handleTextareaKeyDown}
                placeholder="Ask about washrooms, issues, or WC-2026-1001..."
                aria-label="Message WashroomCare Assistant"
                className="flex-1 bg-transparent text-[13.5px] leading-[1.45] text-[#1C2026] placeholder:text-[#8C939F] resize-none focus:outline-none max-h-[120px] py-1"
              />
              <button
                type="submit"
                disabled={!input.trim()}
                aria-label="Send message"
                className="w-8 h-8 rounded-xl bg-[#F47721] text-white hover:bg-[#DC6412] active:bg-[#C4550C] disabled:bg-[#E5E2DC] disabled:text-[#8C939F] disabled:pointer-events-none inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47721] focus-visible:ring-offset-1"
              >
                <ArrowUp className="w-4 h-4 stroke-[2.25]" aria-hidden="true" />
              </button>
            </form>
            <p className="mt-1.5 text-center text-[10.5px] text-[#8C939F]">
              Offline FAQ Engine · Enter to send, Shift+Enter for new line
            </p>
          </div>
        </section>
      )}
    </>
  );
}
