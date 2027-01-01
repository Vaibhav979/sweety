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
    <main>
      <header>
        <strong>Sweety</strong>
        <span>Blood glucose tracker</span>
      </header>
      {loading ? (
        <section>Checking your session…</section>
      ) : user ? (
        <section>
          <h1>Welcome, {user.name}</h1>
          <p>You're signed in as {user.email}.</p>
          <div className="placeholder">
            <h2>Your readings</h2>
            <ReadingsDashboard onReadingChange={() => setReadingsRevision(v => v + 1)} />
          </div>
          <ReportsDashboard revision={readingsRevision} />
          <button disabled={busy} onClick={logout}>
            Sign out
          </button>
          {error && <p role="alert">{error}</p>}
        </section>
      ) : (
        <section>
          <h1>{signup ? "Create an account" : "Welcome back"}</h1>
          <p>Sign in to your personal glucose tracker.</p>
          <form onSubmit={submit}>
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
            {error && <p role="alert">{error}</p>}
            <button disabled={busy}>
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
  );
}
createRoot(document.getElementById("root")!).render(<App />);
