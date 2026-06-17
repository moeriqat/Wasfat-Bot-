import { useEffect, useRef, useState } from "react";
import { Header } from "./components/Header";
import { MessageBubble } from "./components/MessageBubble";
import { TypingIndicator } from "./components/TypingIndicator";
import { ChatInput } from "./components/ChatInput";
import { AuthModal } from "./components/AuthModal";
import { getAccessToken, clearTokens } from "./api/client";
import { me, logout as apiLogout } from "./api/auth";
import { getHistory, sendChat } from "./api/chat";
import type { ChatTurn, User } from "./types";

const SUGGESTIONS = [
  "What can I make with chickpeas?",
  "Show me something quick for dinner",
  "What vegetarian recipes do I have?",
];

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    async function restoreSession() {
      if (!getAccessToken()) {
        setAuthChecked(true);
        return;
      }
      try {
        const currentUser = await me();
        setUser(currentUser);
        setMessages(await getHistory());
      } catch {
        clearTokens();
      } finally {
        setAuthChecked(true);
      }
    }
    restoreSession();
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, isSending]);

  async function handleSend(text: string) {
    setError(null);
    const priorHistory = messages;
    setMessages([...priorHistory, { role: "user", content: text }]);
    setIsSending(true);
    try {
      const result = await sendChat(text, priorHistory);
      setMessages((current) => [
        ...current,
        { role: "assistant", content: result.answer, sources: result.sources },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setIsSending(false);
    }
  }

  async function handleSignOut() {
    await apiLogout();
    setUser(null);
    setMessages([]);
  }

  function handleAuthenticated(authenticatedUser: User) {
    setShowAuthModal(false);
    setUser(authenticatedUser);
    getHistory().then(setMessages);
  }

  if (!authChecked) {
    return <div className="flex min-h-screen items-center justify-center bg-surface text-muted">Loading…</div>;
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface p-0 sm:p-6">
      <div className="flex h-screen w-full max-w-2xl flex-col overflow-hidden bg-cream sm:h-[85vh] sm:rounded-3xl sm:border sm:border-border sm:shadow-sm">
        <Header user={user} onSignInClick={() => setShowAuthModal(true)} onSignOut={handleSignOut} />

        <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto px-6 py-6">
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <p className="font-display text-lg text-ink">What would you like to cook today?</p>
              <p className="mt-1 text-sm text-muted">Ask anything about your cookbook.</p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    onClick={() => handleSend(suggestion)}
                    className="rounded-full border border-border bg-surface px-3.5 py-1.5 text-sm text-ink transition-colors hover:bg-surface-hover"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((turn, i) => <MessageBubble key={i} turn={turn} />)
          )}
          {isSending && <TypingIndicator />}
        </div>

        {error && <p className="px-6 pb-2 text-sm text-accent">{error}</p>}

        <ChatInput onSend={handleSend} disabled={isSending} />
      </div>

      {showAuthModal && (
        <AuthModal onClose={() => setShowAuthModal(false)} onAuthenticated={handleAuthenticated} />
      )}
    </div>
  );
}

export default App;
