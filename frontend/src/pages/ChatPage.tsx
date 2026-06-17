import { useState, useEffect, useRef } from "react";
import type { User, ChatTurn } from "../types";
import { Header } from "../components/Header";
import { MessageBubble } from "../components/MessageBubble";
import { TypingIndicator } from "../components/TypingIndicator";
import { ChatInput } from "../components/ChatInput";
import { AuthModal } from "../components/AuthModal";
import { sendChat, getHistory } from "../api/chat";

const INITIAL_SUGGESTIONS = [
  "What can I make with chickpeas?",
  "Show me something quick for dinner",
  "What vegetarian recipes do I have?",
];

interface ChatPageProps {
  user: User | null;
  onSignOut: () => void;
  onUserUpdate: (user: User) => void;
}

export function ChatPage({
  user,
  onSignOut,
  onUserUpdate,
}: ChatPageProps) {
  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const [loading, setLoading] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (user) {
      getHistory()
        .then((history) => setMessages(history))
        .catch(() => setMessages([]));
    } else {
      setMessages([]);
    }
  }, [user]);

  const handleSend = async (query: string) => {
    if (!query.trim()) return;
    setError(null);
    const userMessage: ChatTurn = { role: "user", content: query, sources: [] };
    setMessages((prev) => [...prev, userMessage]);
    setLoading(true);

    try {
      const response = await sendChat(query, messages);
      const assistantMessage: ChatTurn = {
        role: "assistant",
        content: response.answer,
        sources: response.sources || [],
      };
      setMessages((prev) => [...prev, assistantMessage]);
    } catch (err) {
      if ((err as any)?.status === 401) {
        setShowAuthModal(true);
      } else {
        setError((err as Error).message);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleAuthenticated = (newUser: User) => {
    onUserUpdate(newUser);
    setShowAuthModal(false);
    getHistory().then((history) => setMessages(history));
  };

  return (
    <div className="flex h-screen flex-col bg-cream">
      <Header
        user={user}
        onSignInClick={() => setShowAuthModal(true)}
        onSignOut={onSignOut}
      />

      <div className="flex flex-1 flex-col items-center justify-center overflow-y-auto px-4 py-8">
        {messages.length === 0 ? (
          <div className="text-center">
            <h2 className="mb-2 font-display text-3xl text-ink">
              What would you like to cook today?
            </h2>
            <p className="mb-8 text-muted">
              Ask anything about your cookbook.
            </p>
            <div className="space-y-3">
              {INITIAL_SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  onClick={() => handleSend(suggestion)}
                  className="block rounded-full border border-border bg-surface px-6 py-2 text-ink transition-colors hover:bg-muted"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="w-full max-w-2xl space-y-4">
            {messages.map((msg, i) => (
              <MessageBubble key={i} turn={msg} />
            ))}
            {loading && <TypingIndicator />}
            <div ref={messagesEndRef} />
          </div>
        )}

        {error && (
          <div className="mt-4 rounded-lg bg-red-50 p-4 text-red-800">
            {error}
          </div>
        )}
      </div>

      <div className="border-t border-border bg-cream px-4 py-4">
        <div className="mx-auto flex max-w-2xl gap-2">
          <ChatInput onSend={handleSend} disabled={loading} />
        </div>
      </div>

      {showAuthModal && (
        <AuthModal
          onClose={() => setShowAuthModal(false)}
          onAuthenticated={handleAuthenticated}
        />
      )}
    </div>
  );
}
