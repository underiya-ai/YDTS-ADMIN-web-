import { useState } from "react";
import { GraduationCap } from "lucide-react";
import { signIn } from "./library";

export function Login({ onSignIn }: { onSignIn: (token: string) => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <main className="login-page">
      <div className="login-card">
        <div className="login-brand">
          <span className="icon"><GraduationCap size={22} /></span>
          <strong>YTDS Edu Tech</strong>
        </div>
        <h1>Admin sign in</h1>
        <form onSubmit={async (event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setBusy(true);
          setError("");
          try {
            onSignIn(await signIn(String(data.get("email")), String(data.get("password"))));
          } catch (reason) {
            setError(reason instanceof Error ? reason.message : "Sign-in failed.");
          } finally {
            setBusy(false);
          }
        }}>
          <label>Email
            <input name="email" type="email" autoComplete="username" required />
          </label>
          <label>Password
            <input name="password" type="password" autoComplete="current-password" required />
          </label>
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={busy} type="submit">
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
        <p><a href="?submit=1">Submit study material for review</a></p>
      </div>
    </main>
  );
}
