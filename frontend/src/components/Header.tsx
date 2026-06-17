import { Link, useLocation } from "react-router-dom";
import type { User } from "../types";

interface HeaderProps {
  user: User | null;
  onSignInClick: () => void;
  onSignOut: () => void;
}

export function Header({ user, onSignInClick, onSignOut }: HeaderProps) {
  const location = useLocation();
  const isChat = location.pathname === "/";
  const isBrowse = location.pathname === "/browse";
  const isAdmin = location.pathname === "/admin";

  return (
    <header className="border-b border-border bg-cream px-6 py-4">
      <div className="flex items-center justify-between">
        <Link to="/" className="no-underline">
          <div>
            <h1 className="font-display text-2xl text-ink">Wasfat</h1>
            <p className="text-sm text-muted">Ask your cookbook anything</p>
          </div>
        </Link>

        <div className="flex items-center gap-2 text-sm">
          {user && (
            <>
              <Link
                to="/"
                className={`rounded-full px-3 py-1.5 transition-colors no-underline ${
                  isChat
                    ? "bg-accent text-cream"
                    : "border border-border text-ink hover:bg-surface"
                }`}
              >
                Chat
              </Link>
              <Link
                to="/browse"
                className={`rounded-full px-3 py-1.5 transition-colors no-underline ${
                  isBrowse
                    ? "bg-accent text-cream"
                    : "border border-border text-ink hover:bg-surface"
                }`}
              >
                Browse
              </Link>
              {user.role === "admin" && (
                <Link
                  to="/admin"
                  className={`rounded-full px-3 py-1.5 transition-colors no-underline ${
                    isAdmin
                      ? "bg-accent text-cream"
                      : "border border-border text-ink hover:bg-surface"
                  }`}
                >
                  Admin
                </Link>
              )}
            </>
          )}

          {user ? (
            <>
              <span className="ml-2 text-muted">{user.email}</span>
              <button
                onClick={onSignOut}
                className="rounded-full border border-border px-3 py-1.5 text-ink transition-colors hover:bg-surface"
              >
                Sign out
              </button>
            </>
          ) : (
            <button
              onClick={onSignInClick}
              className="rounded-full bg-accent px-4 py-1.5 text-sm text-cream transition-colors hover:bg-accent-hover"
            >
              Sign in
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
