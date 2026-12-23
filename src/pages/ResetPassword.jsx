import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AuthShell, Notice, SubmitButton } from '../components/Auth/AuthShell';
import { PasswordField } from '../components/Auth/AuthFields';
import { api } from '../utils/api';

const ResetPassword = () => {
  const { hash } = useLocation();
  const token = new URLSearchParams(hash.slice(1)).get('token');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState(token ? '' : 'This reset link is invalid. Please request a new one.');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await api.post('/auth/reset-password', { token, newPassword: password });
      setDone(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      subtitle="Choose a new password"
      footer={<Link to="/login" className="text-accent hover:underline font-bold">Go to sign in</Link>}
    >
      {error && <Notice type="error">{error}</Notice>}
      {done && <Notice type="success">Password changed. You can now sign in.</Notice>}
      {token && !done && (
        <form onSubmit={handleSubmit} className="space-y-5">
          <PasswordField label="New password" value={password} onChange={setPassword} autoComplete="new-password" />
          <PasswordField
            label="Confirm new password"
            value={confirmPassword}
            onChange={setConfirmPassword}
            autoComplete="new-password"
          />
          <SubmitButton loading={loading}>Change password</SubmitButton>
        </form>
      )}
    </AuthShell>
  );
};

export default ResetPassword;
