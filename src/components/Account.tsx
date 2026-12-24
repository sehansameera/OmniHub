import { useState } from "react";
import { client } from "../lib/supabase";
export function message(e: unknown) {
  return e && typeof e === "object" && "message" in e
    ? String(e.message)
    : "Request failed. Please try again.";
}
export function Account({
  email,
  admin = false,
}: {
  email?: string;
  admin?: boolean;
}) {
  const [signup, change] = useState(false),
    [notice, set] = useState(""),
    [busy, wait] = useState(false);
  return (
    <form
      className="panel stack max-w-md mx-auto w-full"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        const form = new FormData(e.currentTarget);
        const credentials = {
          email: String(form.get("email")).trim(),
          password: String(form.get("password")),
        };
        wait(true);
        set("");
        try {
          const auth = client().auth;
          if (email) {
            const { error } = await auth.signOut({ scope: "local" });
            if (error) throw error;
          } else if (signup) {
            const { data, error } = await auth.signUp({
              ...credentials,
              options: { emailRedirectTo: location.origin + location.pathname },
            });
            if (error) throw error;
            if (!data.session) {
              change(false);
              set("Check your inbox to confirm your email before signing in.");
            }
          } else {
            const { error } = await auth.signInWithPassword(credentials);
            if (error) throw error;
          }
        } catch (e) {
          set(message(e));
        } finally {
          wait(false);
        }
      }}
    >
      <h2>
        {admin
          ? "Admin access"
          : email
            ? "Account"
            : signup
              ? "Create account"
              : "Sign in"}
      </h2>
      {email ? (
        <>
          <p>{email}</p>
          {admin && <p>This account does not have administrator access.</p>}
        </>
      ) : (
        <>
          <label>
            Email
            <input name="email" type="email" autoComplete="email" required />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              autoComplete={signup ? "new-password" : "current-password"}
              minLength={signup ? 8 : 1}
              required
            />
          </label>
        </>
      )}
      {notice && <p role="status">{notice}</p>}
      <button disabled={busy} className="primary">
        {busy
          ? "Please wait…"
          : email
            ? "Sign out"
            : signup
              ? "Create account"
              : "Sign in"}
      </button>
      {!admin && !email && (
        <button
          type="button"
          onClick={() => {
            change(!signup);
            set("");
          }}
        >
          {signup ? "Already registered? Sign in" : "Create an account"}
        </button>
      )}
    </form>
  );
}
