import { useState } from 'react';

// Change password with a one-time code sent to the account's mobile.
// sendCode() -> { sentTo }   changePassword(otp, newPassword) -> resolves on success
export default function PasswordOtp({ sendCode, changePassword, onChanged }) {
  const [step, setStep] = useState('idle');
  const [sentTo, setSentTo] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function send() {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const result = await sendCode();
      setSentTo(result.sentTo);
      setStep('code');
      setMessage('A code was sent to your mobile. It expires in 5 minutes.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (newPassword.length < 8) return setError('The new password needs at least 8 characters.');
    if (newPassword !== confirm) return setError('The two passwords do not match.');
    setBusy(true);
    try {
      await changePassword(otp.trim(), newPassword);
      setStep('done');
      setMessage('Your password has been changed.');
      if (onChanged) onChanged();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (step === 'done') return <p className="pw-message">{message}</p>;

  if (step === 'idle') {
    return (
      <div className="pw-block">
        <p className="pw-help">We will text a 6-digit code to your registered mobile number.</p>
        <button type="button" className="pw-btn" onClick={send} disabled={busy}>
          {busy ? 'Sending…' : 'Send code to my mobile'}
        </button>
        {error && <p className="pw-error" role="alert">{error}</p>}
      </div>
    );
  }

  return (
    <form className="pw-block" onSubmit={submit}>
      {message && <p className="pw-message">{message}{sentTo ? ` (${sentTo})` : ''}</p>}
      <label>Code from SMS<input inputMode="numeric" maxLength={6} value={otp}
        onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} required /></label>
      <label>New password<input type="password" value={newPassword} minLength={8}
        onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" required /></label>
      <label>Confirm new password<input type="password" value={confirm} minLength={8}
        onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" required /></label>
      {error && <p className="pw-error" role="alert">{error}</p>}
      <div className="pw-row">
        <button type="submit" className="pw-btn" disabled={busy || otp.length !== 6}>
          {busy ? 'Saving…' : 'Change password'}
        </button>
        <button type="button" className="pw-link" onClick={send} disabled={busy}>Send a new code</button>
      </div>
    </form>
  );
}
