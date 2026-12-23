import { useState } from 'react';
import { ArrowLeft, ArrowRight, LockKeyhole, Mail, UserRound } from 'lucide-react';
import toast from 'react-hot-toast';
import { Link, useNavigate } from 'react-router-dom';
import authService from '../../services/auth.service';
import useAuthStore from '../../store/authStore';

export default function Signup() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const navigate = useNavigate();

  async function handleSubmit(event) {
    event.preventDefault();
    setIsSubmitting(true);
    try {
      const user = await authService.register({ name, email, password });
      useAuthStore.getState().setAuthenticated(user);
      toast.success('Your account is ready');
      navigate('/dashboard', { replace: true });
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to create your account. Try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="auth-page content-shell">
      <div className="auth-aside signup-aside">
        <Link className="back-link" to="/">
          <ArrowLeft size={16} /> Back to home
        </Link>
        <div className="auth-aside-copy">
          <span className="eyebrow">Start with a little yes</span>
          <h1>Your next favorite day is waiting.</h1>
          <p>Create your account and keep the experiences you care about close.</p>
        </div>
        <p className="aside-footnote">One account. More room for good plans.</p>
      </div>
      <div className="auth-form-wrap">
        <form className="auth-card" onSubmit={handleSubmit}>
          <div className="form-heading">
            <span className="form-kicker">CREATE ACCOUNT</span>
            <h2>Let’s get you in.</h2>
            <p>A few details and you’re ready to go.</p>
          </div>
          <label className="field-label" htmlFor="signup-name">
            Your name
          </label>
          <div className="input-wrap">
            <UserRound size={18} aria-hidden="true" />
            <input
              id="signup-name"
              type="text"
              autoComplete="name"
              placeholder="How should we call you?"
              value={name}
              onChange={(event) => setName(event.target.value)}
              minLength={2}
              maxLength={80}
              required
            />
          </div>
          <label className="field-label" htmlFor="signup-email">
            Email address
          </label>
          <div className="input-wrap">
            <Mail size={18} aria-hidden="true" />
            <input
              id="signup-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              maxLength={254}
              required
            />
          </div>
          <label className="field-label" htmlFor="signup-password">
            Password
          </label>
          <div className="input-wrap">
            <LockKeyhole size={18} aria-hidden="true" />
            <input
              id="signup-password"
              type="password"
              autoComplete="new-password"
              placeholder="At least 8 characters"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              minLength={8}
              maxLength={128}
              required
            />
          </div>
          <button
            className="button auth-submit focus-visible:ring-2 focus-visible:ring-slotrush"
            type="submit"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              'Creating account…'
            ) : (
              <>
                Create account <ArrowRight size={17} />
              </>
            )}
          </button>
          <p className="auth-switch">
            Already have an account? <Link to="/login">Sign in</Link>
          </p>
        </form>
      </div>
    </section>
  );
}
