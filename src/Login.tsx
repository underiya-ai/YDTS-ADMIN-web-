import { useState } from "react";
import { GraduationCap } from "lucide-react";

const demoEmail = "admin@ytds.test";
const demoPassword = "YTDSdemo123!";

export function Login({ onSignIn }: { onSignIn: () => void }) {
  const [invalid, setInvalid] = useState(false);

  return (
    <main className="login-page">
      <div className="login-card">
        <div className="login-brand">
          <span className="icon">
            <GraduationCap size={22} />
          </span>
          <strong>YTDS Edu Tech</strong>
        </div>
        <h1>Admin sign in</h1>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            const email = String(data.get("email")).trim().toLowerCase();
            if (email !== demoEmail || data.get("password") !== demoPassword) {
              setInvalid(true);
              return;
            }
            onSignIn();
          }}
          onChange={() => setInvalid(false)}
        >
          <label>
            Email
            <input name="email" type="email" autoComplete="username" required />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </label>
          {invalid && <p role="alert">Email or password is incorrect.</p>}
          <button className="primary" type="submit">
            Sign in
          </button>
        </form>
        <div className="demo-credentials">
          <strong>Demo credentials</strong>
          <div>
            Email <code>{demoEmail}</code>
          </div>
          <div>
            Password <code>{demoPassword}</code>
          </div>
        </div>
      </div>
    </main>
  );
}
