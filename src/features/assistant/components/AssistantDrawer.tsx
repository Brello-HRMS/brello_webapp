import { useEffect, useRef, useState } from 'react';
import { Sparkles, X, Send, Check, Ban } from 'lucide-react';

import {
  cancelAssistantAction,
  confirmAssistantAction,
  sendAssistantMessage,
  type AssistantPendingAction,
} from '../api/assistantApi';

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
        style={{
          position: 'fixed',
          right: '1.5rem',
          bottom: '1.5rem',
          zIndex: 45,
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          padding: '0.75rem 1.125rem',
          borderRadius: '9999rem',
          border: 'none',
          background: 'linear-gradient(135deg, #6d28d9 0%, #8b5cf6 100%)',
          color: '#ffffff',
          fontSize: '0.875rem',
          fontWeight: 600,
          cursor: 'pointer',
          boxShadow: '0 0.625rem 1.5rem rgba(109, 40, 217, 0.35)',
        }}
      >
        <Sparkles size={16} />
        <span>Brello AI</span>
      </button>

      {open && (
        <aside
          aria-label="Brello AI Assistant"
          style={{
            position: 'fixed',
            right: '1.5rem',
            bottom: '5rem',
            width: 'min(26rem, calc(100vw - 2rem))',
            height: 'min(36rem, calc(100vh - 7rem))',
            zIndex: 50,
            display: 'flex',
            flexDirection: 'column',
            borderRadius: '1rem',
            backgroundColor: '#ffffff',
            border: '1px solid #e5e7eb',
            boxShadow: '0 1.25rem 3rem rgba(15, 23, 42, 0.18)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '0.875rem 1rem',
              background: 'linear-gradient(135deg, #6d28d9 0%, #8b5cf6 100%)',
              color: '#ffffff',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Sparkles size={18} />
              <strong style={{ fontSize: '0.95rem' }}>Brello AI</strong>
              <span style={{ fontSize: '0.75rem', opacity: 0.85 }}>⌘J</span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close Brello AI"
              style={{
                background: 'transparent',
                border: 'none',
                color: '#ffffff',
                cursor: 'pointer',
                padding: '0.25rem',
              }}
            >
              <X size={18} />
            </button>
          </div>

          <div
            style={{
              display: 'flex',
              gap: '0.375rem',
              padding: '0.5rem 0.75rem',
              overflowX: 'auto',
              borderBottom: '1px solid #f1f5f9',
            }}
          >
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={sending}
                onClick={() => handleSend(q)}
                style={{
                  flexShrink: 0,
                  padding: '0.25rem 0.625rem',
                  borderRadius: '9999rem',
                  border: '1px solid #e2e8f0',
                  backgroundColor: '#f8fafc',
                  fontSize: '0.75rem',
                  color: '#334155',
                  cursor: 'pointer',
                }}
              >
                {q}
              </button>
            ))}
          </div>

          <div
            ref={listRef}
            style={{
              flex: 1,
              overflowY: 'auto',
              padding: '0.875rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.625rem',
              backgroundColor: '#f8fafc',
            }}
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                style={{
                  alignSelf: msg.isUser ? 'flex-end' : 'flex-start',
                  maxWidth: '88%',
                  padding: '0.625rem 0.875rem',
                  borderRadius: '0.875rem',
                  backgroundColor: msg.isUser ? '#6d28d9' : '#ffffff',
                  color: msg.isUser ? '#ffffff' : '#0f172a',
                  fontSize: '0.85rem',
                  lineHeight: 1.45,
                  boxShadow: msg.isUser ? 'none' : '0 0.0625rem 0.25rem rgba(15, 23, 42, 0.08)',
                }}
              >
                <div style={{ whiteSpace: 'pre-wrap' }}>{renderFormattedText(msg.text)}</div>

                {msg.pendingAction && (
                  <div
                    style={{
                      marginTop: '0.625rem',
                      padding: '0.625rem',
                      borderRadius: '0.625rem',
                      backgroundColor: '#f8fafc',
                      border: '1px solid #ddd6fe',
                      color: '#0f172a',
                    }}
                  >
                    <div style={{ fontWeight: 600, fontSize: '0.825rem' }}>
                      {msg.pendingAction.title}
                    </div>
                    <div
                      style={{
                        fontSize: '0.75rem',
                        color: '#475569',
                        marginTop: '0.2rem',
                      }}
                    >
                      {msg.pendingAction.summary}
                    </div>
                    {msg.pendingAction.resolved !== undefined ? (
                      <div
                        style={{
                          marginTop: '0.5rem',
                          fontSize: '0.75rem',
                          fontWeight: 600,
                          color: msg.pendingAction.resolved ? '#16a34a' : '#64748b',
                        }}
                      >
                        {msg.pendingAction.resolved ? 'Confirmed' : 'Cancelled'}
                      </div>
                    ) : (
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'flex-end',
                          gap: '0.5rem',
                          marginTop: '0.625rem',
                        }}
                      >
                        <button
                          type="button"
                          disabled={resolving}
                          onClick={() => handleAction(msg.id, false)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.25rem',
                            padding: '0.25rem 0.625rem',
                            borderRadius: '0.5rem',
                            border: '1px solid #cbd5e1',
                            background: '#ffffff',
                            fontSize: '0.75rem',
                            cursor: 'pointer',
                          }}
                        >
                          <Ban size={12} /> Cancel
                        </button>
                        <button
                          type="button"
                          disabled={resolving}
                          onClick={() => handleAction(msg.id, true)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.25rem',
                            padding: '0.25rem 0.75rem',
                            borderRadius: '0.5rem',
                            border: 'none',
                            background: '#6d28d9',
                            color: '#ffffff',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                        >
                          <Check size={12} /> Confirm
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
            {sending && (
              <div
                style={{
                  alignSelf: 'flex-start',
                  fontSize: '0.75rem',
                  color: '#64748b',
                }}
              >
                Thinking...
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSend();
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.625rem 0.75rem',
              borderTop: '1px solid #e2e8f0',
              backgroundColor: '#ffffff',
            }}
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask anything or give a command..."
              style={{
                flex: 1,
                border: '1px solid #e2e8f0',
                borderRadius: '0.5rem',
                padding: '0.5rem 0.75rem',
                fontSize: '0.85rem',
                outline: 'none',
              }}
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label="Send message"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '0.5rem 0.75rem',
                borderRadius: '0.5rem',
                border: 'none',
                backgroundColor: '#6d28d9',
                color: '#ffffff',
                cursor: 'pointer',
              }}
            >
              <Send size={15} />
            </button>
          </form>
        </aside>
      )}
    </>
  );
};
