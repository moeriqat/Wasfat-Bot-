import { useState, type FormEvent } from "react";

interface ChatInputProps {
  onSend: (text: string) => void;
  disabled?: boolean;
}

export function ChatInput({ onSend, disabled }: ChatInputProps) {
  const [text, setText] = useState("");

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || disabled) return;
    onSend(trimmed);
    setText("");
  }

  return (
    <form onSubmit={handleSubmit} className="flex items-center gap-2 border-t border-border p-4">
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Ask about a recipe…"
        disabled={disabled}
        className="flex-1 rounded-full border border-border bg-cream px-4 py-2.5 text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-accent-soft"
      />
      <button
        type="submit"
        disabled={disabled || !text.trim()}
        className="rounded-full bg-accent px-5 py-2.5 text-sm text-cream transition-colors hover:bg-accent-hover disabled:opacity-40"
      >
        Send
      </button>
    </form>
  );
}
