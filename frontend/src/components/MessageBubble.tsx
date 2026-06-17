import type { ChatTurn } from "../types";

export function MessageBubble({ turn }: { turn: ChatTurn }) {
  const isUser = turn.role === "user";
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div className="max-w-[80%]">
        <div
          className={
            isUser
              ? "rounded-2xl rounded-br-sm bg-accent px-4 py-2.5 text-cream"
              : "rounded-2xl rounded-bl-sm bg-surface px-4 py-2.5 text-ink"
          }
        >
          <p className="whitespace-pre-wrap leading-relaxed">{turn.content}</p>
        </div>
        {!isUser && turn.sources && turn.sources.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {turn.sources.map((source) => (
              <span
                key={source.title}
                className="rounded-full border border-border bg-cream px-2.5 py-1 text-xs text-muted"
              >
                {source.title}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
