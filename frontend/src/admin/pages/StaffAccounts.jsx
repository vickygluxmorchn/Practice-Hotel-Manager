import { useEffect, useState } from "react";
import { api, list } from "../services/api";
import { logout } from "../services/authService";
import PasswordOtp from "../../shared/PasswordOtp";
import "../../shared/PasswordOtp.css";
import "./StaffAccounts.css";

const empty = { username: "", full_name: "", mobile_number: "", password: "" };
const PASSWORD_CHARS = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";

function generatePassword(length = 12) {
  const bytes = new Uint32Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => PASSWORD_CHARS[b % PASSWORD_CHARS.length]).join("");
}

// The owner creates and removes kitchen staff logins. Removing deactivates the login; history stays.
export default function StaffAccounts() {
  const [staff, setStaff] = useState([]);
  const [form, setForm] = useState(empty);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      setStaff(await list("staff/"));
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
    const tick = () => load();
    window.addEventListener("admin:refresh", tick);
    return () => window.removeEventListener("admin:refresh", tick);
  }, []);

  async function create(e) {
    e.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await api("staff/", "POST", {
        username: form.username.trim(),
        full_name: form.full_name.trim(),
        mobile_number: form.mobile_number.replace(/\D/g, ""),
        password: form.password,
      });
      setNotice(`Kitchen login created for ${form.username.trim()}. Share the password with them once.`);
      setForm(empty);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(person) {
    if (!window.confirm(`Remove ${person.username}? They will no longer be able to sign in.`)) return;
    setError("");
    try {
      await api(`staff/${person.id}/`, "DELETE");
      setNotice(`${person.username} was removed.`);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="staff-page" style={{ display: "grid", gap: 20, padding: 8 }}>
      <header>
        <h2 style={{ margin: 0 }}>Staff accounts</h2>
        <p style={{ opacity: 0.7, margin: "4px 0 0" }}>Create kitchen logins, see who has access, and remove access.</p>
      </header>

      {error && <p role="alert" style={{ color: "#b91c1c" }}>{error}</p>}
      {notice && <p role="status" style={{ color: "#9fe0b3" }}>{notice}</p>}

      <section>
        <h3>Create kitchen login</h3>
        <form onSubmit={create} style={{ display: "grid", gap: 10, maxWidth: 420 }}>
          <label>Username<input required minLength={3} value={form.username}
            onChange={(e) => setForm({ ...form, username: e.target.value })} /></label>
          <label>Full name<input value={form.full_name}
            onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></label>
          <label>Mobile number (receives password codes)<input inputMode="numeric" required value={form.mobile_number}
            onChange={(e) => setForm({ ...form, mobile_number: e.target.value })} /></label>
          <label>Temporary password
            <span style={{ display: "flex", gap: 8 }}>
              <input type="text" required minLength={8} value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })} />
              <button type="button" onClick={() => setForm({ ...form, password: generatePassword() })}>Generate</button>
            </span>
          </label>
          <button type="submit" disabled={busy}>{busy ? "Creating…" : "Create login"}</button>
        </form>
      </section>

      <section>
        <h3>Kitchen staff ({staff.length})</h3>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr><th align="left">Username</th><th align="left">Name</th><th align="left">Mobile</th><th align="left">Status</th><th /></tr>
          </thead>
          <tbody>
            {staff.map((person) => (
              <tr key={person.id}>
                <td>{person.username}</td>
                <td>{person.fullName || "—"}</td>
                <td>{person.mobileNumber || "—"}</td>
                <td>{person.isActive ? "Active" : "Removed"}</td>
                <td align="right">
                  <button type="button" disabled={!person.isActive} onClick={() => remove(person)}>Delete</button>
                </td>
              </tr>
            ))}
            {staff.length === 0 && <tr><td colSpan={5}>No kitchen logins yet.</td></tr>}
          </tbody>
        </table>
      </section>

      <section>
        <h3>Change my password</h3>
        <PasswordOtp
          sendCode={() => api("../account/password/otp/", "POST")}
          changePassword={(otp, newPassword) =>
            api("../account/password/change/", "POST", { otp, newPassword })}
          onChanged={() => setTimeout(() => { logout(); window.location.replace("/login.html"); }, 1500)}
        />
      </section>
    </div>
  );
}
