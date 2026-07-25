import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { getSupabaseBrowserClient } from '@/shared/api/supabase';
import { useAuth } from './useAuth';

export function AccountSetupPage() {
  const navigate = useNavigate();
  const { session, isLoading, reloadSession } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoading && session.status === 'signed-out') {
      navigate('/login', { replace: true });
    }
  }, [isLoading, navigate, session.status]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;

    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const displayName = String(form.get('displayName') ?? '').trim();
    const password = String(form.get('password') ?? '');
    if (displayName.length < 1 || displayName.length > 120) {
      setError('Display name must be between 1 and 120 characters.');
      return;
    }
    if (password.length < 12) {
      setError('Password must be at least 12 characters.');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      const supabase = getSupabaseBrowserClient();
      const { data, error: userError } = await supabase.auth.getUser();
      if (userError || !data.user) throw userError ?? new Error('No authenticated user.');

      const { error: passwordError } = await supabase.auth.updateUser({ password });
      if (passwordError) throw passwordError;

      const { error: profileError } = await supabase
        .from('profiles')
        .update({ display_name: displayName })
        .eq('id', data.user.id);
      if (profileError) throw profileError;

      formElement.reset();
      await reloadSession();
      navigate('/', { replace: true });
    } catch {
      setError('We could not update your account. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading || session.status === 'signed-out') {
    return <main><p>Checking your account…</p></main>;
  }

  return (
    <main>
      <section aria-labelledby="account-setup-title">
        <h1 id="account-setup-title">Set up your account</h1>
        <form onSubmit={handleSubmit}>
          <label htmlFor="display-name">Display name</label>
          <input
            id="display-name"
            name="displayName"
            type="text"
            minLength={1}
            maxLength={120}
            defaultValue={session.displayName}
            required
          />
          <label htmlFor="new-password">New password</label>
          <input
            id="new-password"
            name="password"
            type="password"
            minLength={12}
            autoComplete="new-password"
            required
          />
          {error && <p role="alert">{error}</p>}
          <button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Saving…' : 'Save account'}
          </button>
        </form>
      </section>
    </main>
  );
}
