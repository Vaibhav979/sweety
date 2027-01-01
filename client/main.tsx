import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { api, refresh, setAccessToken } from "./api";
import "./styles.css";
import ReadingsDashboard from "./ReadingsDashboard";
import ReportsDashboard from "./ReportsDashboard";

type User = { id: string; name: string; email: string };
function App() {
  const [user, setUser] = useState<User | null>(null),
    [loading, setLoading] = useState(true);
  const [readingsRevision, setReadingsRevision] = useState(0);
  const [signup, setSignup] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    let alive = true;
    refresh()
      .then(() => api("/auth/me", {}, false))
      .then((v) => {
        if (alive) setUser(v.user);
      })
      .catch(() => setAccessToken(null))
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    try {
      if (signup)
        await api(
          "/auth/register",
          { method: "POST", body: JSON.stringify(fields) },
          false,
        );
      const result = await api(
        "/auth/login",
        {
          method: "POST",
          body: JSON.stringify({
            email: fields.email,
            password: fields.password,
          }),
        },
        false,
      );
      setAccessToken(result.accessToken);
      setUser(result.user);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }
  async function logout() {
    setBusy(true);
    setError("");
    try {
      await api("/auth/logout", { method: "POST" }, false);
      setAccessToken(null);
      setUser(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Sign out failed");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand"><span className="brand-mark" aria-hidden="true">+</span><strong>Sweety</strong></div>
          <div className="topbar-right">
            <span className="product-tag">Personal glucose tracker</span>
            {user && <div className="profile">
              <span className="avatar" aria-hidden="true">{user.name.charAt(0).toUpperCase()}</span>
              <span className="profile-name">{user.name}</span>
              <button className="button secondary signout" disabled={busy} onClick={logout}>Sign out</button>
            </div>}
          </div>
        </div>
      </header>
      <main className={user ? "dashboard" : "auth-main"}>
      {import.meta.env.VITE_PUBLIC_DEMO === "true" && <p className="demo-notice">Evaluation demo only. Use fictional details and sample glucose readings, not personal or medical information.</p>}
      {loading ? (
        <section className="auth-card" role="status">Checking your session…</section>
      ) : user ? (
        <>
          <div className="welcome">
            <div>
              <span className="eyebrow">YOUR GLUCOSE JOURNAL</span>
              <h1>Welcome, {user.name}</h1>
              <p>Your glucose readings, in one place.</p>
            </div>
          </div>
          {error && <p className="error-message" role="alert">{error}</p>}
          <div className="dashboard-grid">
            <ReadingsDashboard onReadingChange={() => setReadingsRevision(v => v + 1)} />
            <ReportsDashboard revision={readingsRevision} />
          </div>
          <footer>Private readings · Personal use</footer>
        </>
      ) : (
        <section className="auth-card">
          <span className="eyebrow">YOUR GLUCOSE JOURNAL</span>
          <h1>{signup ? "Create an account" : "Welcome back"}</h1>
          <p>Sign in to your personal glucose tracker.</p>
          <form className="auth-form" onSubmit={submit}>
            {signup && (
              <label>
                Name
                <input
                  name="name"
                  required
                  minLength={3}
                  maxLength={50}
                  autoComplete="name"
                />
              </label>
            )}
            <label>
              Email
              <input name="email" required type="email" autoComplete="email" />
            </label>
            <label>
              Password
              <input
                name="password"
                required
                minLength={8}
                type="password"
                autoComplete={signup ? "new-password" : "current-password"}
              />
            </label>
            {error && <p className="error-message" role="alert">{error}</p>}
            <button className="button primary" disabled={busy}>
              {busy ? "Please wait…" : signup ? "Register" : "Sign in"}
            </button>
          </form>
          <button
            className="link"
            onClick={() => {
              setSignup(!signup);
              setError("");
            }}
          >
            {signup
              ? "Already have an account? Sign in"
              : "New here? Create an account"}
          </button>
        </section>
      )}
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
