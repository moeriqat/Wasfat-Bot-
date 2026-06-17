import type { User } from "../types";

interface HeaderProps {
  user: User | null;
  onSignInClick: () => void;
  onSignOut: () => void;
}

export function Header({ user, onSignInClick, onSignOut }: HeaderProps) {
  return (
    <header className="flex items-center justify-between border-b border-border px-6 py-4">
      <div>
        <h1 className="font-display text-2xl text-ink">Wasfat</h1>
        <p className="text-sm text-muted">Ask your cookbook anything</p>
      </div>
      {user ? (
        <div className="flex items-center gap-3 text-sm">
          <span className="text-muted">{user.email}</span>
          <button
            onClick={onSignOut}
            className="rounded-full border border-border px-3 py-1.5 text-ink transition-colors hover:bg-surface"
          >
            Sign out
          </button>
        </div>
      ) : (
        <button
          onClick={onSignInClick}
          className="rounded-full bg-accent px-4 py-1.5 text-sm text-cream transition-colors hover:bg-accent-hover"
        >
          Sign in
        </button>
      )}
    </header>
  );
}
