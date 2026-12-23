import { useEffect, useRef, useState } from 'react';
import { Sparkles, X, Send, Check, Ban } from 'lucide-react';

import {
  cancelAssistantAction,
  confirmAssistantAction,
  sendAssistantMessage,
  type AssistantPendingAction,
} from '../api/assistantApi';

import styles from './AssistantDrawer.module.scss';

interface ChatMessage {
  id: string;
  isUser: boolean;
  text: string;
  pendingAction?: (AssistantPendingAction & { resolved?: boolean }) | null;
}

const QUICK_PROMPTS = [
  'What is my leave balance?',
  'When is the next holiday?',
  'Did I check in today?',
  'What is our WFH policy?',
  'Apply casual leave tomorrow',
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
      text: "Hi! I'm Brello AI. Ask me about your leave balance, attendance, holidays, payslips, policies, or tell me to apply for leave or submit a ticket.",
    },
  ]);

  const listRef = useRef<HTMLDivElement | null>(null);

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
          text: apiMsg || 'Unable to reach Brello AI right now. Please try again.',
        },
      ]);
    } finally {
      setSending(false);
    }
  };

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
          text: confirm
            ? `Done: "${action.title}" has been executed.`
            : `Cancelled: "${action.title}".`,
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
          text: apiMsg || 'Failed to process confirmation. Please try again.',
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

          <div className={styles.prompts}>
            {QUICK_PROMPTS.map((q) => (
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
            {sending && <div className={styles.thinking}>Thinking...</div>}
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
              placeholder="Ask anything or give a command..."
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
