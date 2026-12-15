import { useState } from "react";
import {
  Coffee,
  Eye,
  EyeOff,
  LockKeyhole,
} from "lucide-react";

import { login } from "../services/authService";
import "./Login.css";

export default function Login({ onLogin }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleLogin = async (e) => {
    e.preventDefault();

    if (loading) return;

    setError("");

    if (!username.trim() || !password) {
      setError("Enter username and password.");
      return;
    }

    setLoading(true);

    try {
      // Backend login API
      await login(username.trim(), password);

      // Check access token
      const token = sessionStorage.getItem("access_token");

      if (!token) {
        throw new Error("Access token not received.");
      }

      // Check login callback
      if (typeof onLogin !== "function") {
        throw new Error("onLogin is not a function. Check App.jsx.");
      }

      // Open dashboard
      await onLogin();

    } catch (err) {
      console.error("Login error:", err);

      if (/^401:/.test(err.message)) {
        setError("Invalid username or password.");
      } else if (err.message === "Failed to fetch") {
        setError("Backend connection failed. Check API URL and server.");
      } else {
        setError(err.message || "Login failed.");
      }

    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="kc-login">

      <form
        className="kc-login-card"
        onSubmit={handleLogin}
      >

        <div className="kc-login-brand">
          <Coffee size={34} />
        </div>

        <small>OPERATIONS MANAGEMENT</small>

        <h1>LUXMOR RESTAURANT</h1>

        <p>Sign in to your workspace</p>

        <label htmlFor="kc-user">
          Username
        </label>

        <input
          id="kc-user"
          type="text"
          placeholder="Enter username"
          autoComplete="username"
          value={username}
          onChange={(e) =>
            setUsername(e.target.value)
          }
          disabled={loading}
          required
        />

        <label htmlFor="kc-pass">
          Password
        </label>

        <div className="kc-password">

          <input
            id="kc-pass"
            type={showPassword ? "text" : "password"}
            placeholder="Enter password"
            autoComplete="current-password"
            value={password}
            onChange={(e) =>
              setPassword(e.target.value)
            }
            disabled={loading}
            required
          />

          <button
            type="button"
            aria-label={
              showPassword
                ? "Hide password"
                : "Show password"
            }
            onClick={() =>
              setShowPassword((previous) => !previous)
            }
          >
            {showPassword ? (
              <EyeOff size={18} />
            ) : (
              <Eye size={18} />
            )}
          </button>

        </div>

        {error && (
          <p
            className="kc-login-error"
            role="alert"
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          className="kc-login-submit"
          disabled={loading}
        >
          {loading
            ? "Signing in..."
            : "Sign In"}
        </button>

        <footer>
          <LockKeyhole size={14} />
          Authorized staff access
        </footer>

      </form>

    </main>
  );
}