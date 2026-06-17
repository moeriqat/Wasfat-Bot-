import { useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from "react-router-dom";
import { getAccessToken, clearTokens } from "./api/client";
import { me, logout as apiLogout } from "./api/auth";
import type { User } from "./types";
import { ChatPage } from "./pages/ChatPage";
import { AdminPage } from "./pages/AdminPage";
import { BrowsePage } from "./pages/BrowsePage";

function AppRoutes({ user, onSignOut, onUserUpdate }: {
  user: User | null;
  onSignOut: () => void;
  onUserUpdate: (user: User) => void;
}) {
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await onSignOut();
    navigate('/');
  };

  return (
    <Routes>
      <Route
        path="/"
        element={
          <ChatPage
            user={user}
            onSignOut={handleSignOut}
            onUserUpdate={onUserUpdate}
          />
        }
      />
      <Route
        path="/browse"
        element={
          <BrowsePage user={user} onSignOut={handleSignOut} />
        }
      />
      <Route
        path="/admin"
        element={
          user?.role === "admin" ? (
            <AdminPage user={user} onSignOut={handleSignOut} />
          ) : (
            <Navigate to="/" replace />
          )
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  useEffect(() => {
    async function restoreSession() {
      if (!getAccessToken()) {
        setAuthChecked(true);
        return;
      }
      try {
        const currentUser = await me();
        setUser(currentUser);
      } catch {
        clearTokens();
      } finally {
        setAuthChecked(true);
      }
    }
    restoreSession();
  }, []);

  async function handleSignOut() {
    await apiLogout();
    setUser(null);
  }

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-cream text-muted">
        Loading…
      </div>
    );
  }

  return (
    <BrowserRouter>
      <AppRoutes user={user} onSignOut={handleSignOut} onUserUpdate={setUser} />
    </BrowserRouter>
  );
}

export default App;
