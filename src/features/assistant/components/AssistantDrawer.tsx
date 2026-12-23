import { useEffect, useRef, useState } from 'react';
import { Sparkles, X, Send, Check, Ban } from 'lucide-react';

import {
  cancelAssistantAction,
  confirmAssistantAction,
  sendAssistantMessage,
  type AssistantPendingAction,
} from '../api/assistantApi';
import { isAdminApp } from '../../../utils/authUtils';
import { ASK_ASSISTANT_EVENT, type AskAssistantDetail } from '../askAssistant';

import styles from './AssistantDrawer.module.scss';

interface ChatMessage {
  id: string;
  isUser: boolean;
  text: string;
  pendingAction?: (AssistantPendingAction & { resolved?: boolean }) | null;
}

// Only prompts the assistant can actually answer (see the server's assistant tools).
const EMPLOYEE_PROMPTS = [
  'What is my leave balance?',
  'When is the next holiday?',
  'Did I check in today?',
  'Apply casual leave tomorrow',
];

const ADMIN_PROMPTS = [
  'Which leave requests are waiting for me?',
  'When is the next holiday?',
  'What is our WFH policy?',
  'What tasks are assigned to me?',
];

const extractErrorInfo = (err: unknown): { message?: string; status?: number } => {
  const e = err as {
    message?: string;
    statusCode?: number;
    status?: number;
    response?: { status?: number; data?: { message?: string } };
  };
  return {
    message: e?.response?.data?.message ?? e?.message,
    status: e?.response?.status ?? e?.statusCode ?? e?.status,
  };
};

const renderFormattedText = (text: string) => {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) =>
    part.startsWith('**') && part.endsWith('**') ? (
      <strong key={idx}>{part.slice(2, -2)}</strong>
    ) : (
      <span key={idx}>{part}</span>
    ),
  );
};

export const AssistantDrawer = () => {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      isUser: false,
      text: "Hi! I'm Brello AI. Ask about leave, attendance, holidays, payslips or policies, or ask me to apply for leave. I'll always check with you before doing anything.",
    },
  ]);

  const listRef = useRef<HTMLDivElement | null>(null);
  const quickPrompts = isAdminApp() ? ADMIN_PROMPTS : EMPLOYEE_PROMPTS;
  // Suggestions help people start; once they're chatting they only take up room.
  const hasChatted = messages.some((m) => m.isUser);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, open, sending]);

  const handleSendRef = useRef<(preset?: string) => Promise<void>>(async () => {});

  // Other parts of the app (e.g. search) can hand a question over to the assistant.
  useEffect(() => {
    const onAsk = (e: Event) => {
      const text = (e as CustomEvent<AskAssistantDetail>).detail?.text?.trim();
      setOpen(true);
      if (text) void handleSendRef.current(text);
    };
    window.addEventListener(ASK_ASSISTANT_EVENT, onAsk);
    return () => window.removeEventListener(ASK_ASSISTANT_EVENT, onAsk);
  }, []);

  const handleSend = async (preset?: string) => {
    const text = (preset ?? input).trim();
    if (!text || sending) return;
    if (!preset) setInput('');

    setMessages((prev) => [...prev, { id: `u_${Date.now()}`, isUser: true, text }]);
    setSending(true);

    try {
      const data = await sendAssistantMessage(text, conversationId);
      setConversationId(data.conversationId);
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          isUser: false,
          text: data.reply,
          pendingAction: data.pendingAction,
        },
      ]);
    } catch (err: unknown) {
      const { message: apiMsg } = extractErrorInfo(err);
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          isUser: false,
          text: apiMsg || "Brello AI isn't responding right now. Try again in a moment.",
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
    handleSendRef.current = handleSend;
  });

  const handleAction = async (msgId: string, confirm: boolean) => {
    const target = messages.find((m) => m.id === msgId);
    const action = target?.pendingAction;
    if (!action || resolving) return;

    setResolving(true);
    try {
      if (confirm) {
        await confirmAssistantAction(action.actionId);
      } else {
        await cancelAssistantAction(action.actionId);
      }
      setMessages((prev) => [
        ...prev.map((m) =>
          m.id === msgId && m.pendingAction
            ? { ...m, pendingAction: { ...m.pendingAction, resolved: confirm } }
            : m,
        ),
        {
          id: `s_${Date.now()}`,
          isUser: false,
          text: confirm ? `Done: ${action.title}.` : `Cancelled: ${action.title}.`,
        },
      ]);
    } catch (err: unknown) {
      const { message: apiMsg, status } = extractErrorInfo(err);
      setMessages((prev) => [
        ...prev.map((m) =>
          m.id === msgId && m.pendingAction && (status === 400 || status === 404 || status === 409)
            ? { ...m, pendingAction: { ...m.pendingAction, resolved: false } }
            : m,
        ),
        {
          id: `ae_${Date.now()}`,
          isUser: false,
          text: apiMsg || "That didn't go through. Try again.",
        },
      ]);
    } finally {
      setResolving(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Open Brello AI"
        className={styles.launcher}
      >
        <Sparkles size={16} />
        <span>Brello AI</span>
      </button>

      {open && (
        <aside aria-label="Brello AI Assistant" className={styles.panel}>
          <div className={styles.header}>
            <div className={styles.headerTitle}>
              <Sparkles size={16} />
              <strong className={styles.title}>Brello AI</strong>
              <span className={styles.shortcut}>⌘J</span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close Brello AI"
              className={styles.iconButton}
            >
              <X size={18} />
            </button>
          </div>

          {!hasChatted && (
            <div className={styles.prompts}>
              {quickPrompts.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={sending}
                  onClick={() => handleSend(q)}
                  className={styles.promptChip}
                >
                  {q}
                </button>
              ))}
            </div>
          )}

          <div ref={listRef} className={styles.messages}>
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`${styles.message} ${msg.isUser ? styles.userMessage : ''}`}
              >
                <div className={styles.messageText}>{renderFormattedText(msg.text)}</div>

                {msg.pendingAction && (
                  <div className={styles.actionCard}>
                    <div className={styles.actionTitle}>{msg.pendingAction.title}</div>
                    <div className={styles.actionSummary}>{msg.pendingAction.summary}</div>
                    {msg.pendingAction.resolved !== undefined ? (
                      <div
                        className={`${styles.actionStatus} ${
                          msg.pendingAction.resolved ? styles.actionConfirmed : ''
                        }`}
                      >
                        {msg.pendingAction.resolved ? 'Confirmed' : 'Cancelled'}
                      </div>
                    ) : (
                      <div className={styles.actionButtons}>
                        <button
                          type="button"
                          disabled={resolving}
                          onClick={() => handleAction(msg.id, false)}
                          className={styles.secondaryButton}
                        >
                          <Ban size={12} /> Cancel
                        </button>
                        <button
                          type="button"
                          disabled={resolving}
                          onClick={() => handleAction(msg.id, true)}
                          className={styles.primaryButton}
                        >
                          <Check size={12} /> Confirm
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
            {sending && <div className={styles.thinking}>Thinking…</div>}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSend();
            }}
            className={styles.composer}
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask a question or tell me what to do…"
              className={styles.input}
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label="Send message"
              className={styles.sendButton}
            >
              <Send size={15} />
            </button>
          </form>
        </aside>
      )}
    </>
  );
};
