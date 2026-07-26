import { useState, type FormEvent } from 'react';
import { useAuth } from './useAuth';

export function LoginPage() {
  const { signIn } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hasError, setHasError] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;

    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const email = String(form.get('email') ?? '');
    const password = String(form.get('password') ?? '');
    setIsSubmitting(true);
    setHasError(false);

    try {
      await signIn(email, password);
      formElement.reset();
    } catch {
      setHasError(true);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="login-page">
      <div className="login-page__glow" aria-hidden="true" />
      <section className="card login-card" aria-labelledby="login-title">
        <div className="login-brand" aria-label="AMS">
          <span className="login-brand__mark" aria-hidden="true">
            AM
          </span>
          <span className="login-brand__name">AMS</span>
        </div>

        <header className="login-card__header">
          <span className="production-eyebrow">Secure access</span>
          <h1 id="login-title">Sign in to AMS</h1>
          <p>
            Use the credentials assigned to your organization to continue.
          </p>
        </header>

        <form className="login-form" onSubmit={handleSubmit}>
          <div className="login-field">
            <label htmlFor="login-email">Email</label>
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="name@organization.com"
              required
            />
          </div>

          <div className="login-field">
            <label htmlFor="login-password">Password</label>
            <input
              id="login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              required
            />
          </div>

          {hasError && (
            <p className="login-error" role="alert">
              Invalid email or password. Please try again.
            </p>
          )}

          <button
            className="login-submit"
            type="submit"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <p className="login-card__footer">
          Protected access · Sessions are encrypted and isolated per device.
        </p>
      </section>
    </main>
  );
}
