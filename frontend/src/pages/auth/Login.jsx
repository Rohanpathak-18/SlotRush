import { useState } from 'react';
import { ArrowLeft, ArrowRight, LockKeyhole, Mail } from 'lucide-react';
import toast from 'react-hot-toast';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import authService from '../../services/auth.service';
import useAuthStore from '../../store/authStore';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  async function handleSubmit(event) {
    event.preventDefault();
    setIsSubmitting(true);
    try {
      const user = await authService.login({ email, password });
      useAuthStore.getState().setAuthenticated(user);
      toast.success('Welcome back');
      navigate(location.state?.from?.pathname || '/dashboard', { replace: true });
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to sign in. Try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="auth-page content-shell">
      <div className="auth-aside">
        <Link className="back-link" to="/">
          <ArrowLeft size={16} /> Back to home
        </Link>
        <div className="auth-aside-copy">
          <span className="eyebrow">Your plans, in one place</span>
          <h1>Welcome back to the good stuff.</h1>
          <p>Sign in to pick up where you left off and keep your next plan moving.</p>
        </div>
        <p className="aside-footnote">Make room for something memorable.</p>
      </div>
      <div className="auth-form-wrap">
        <form className="auth-card" onSubmit={handleSubmit}>
          <div className="form-heading">
            <span className="form-kicker">SIGN IN</span>
            <h2>Good to see you.</h2>
            <p>Enter your details to access your account.</p>
          </div>
          <label className="field-label" htmlFor="login-email">
            Email address
          </label>
          <div className="input-wrap">
            <Mail size={18} aria-hidden="true" />
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              maxLength={254}
              required
            />
          </div>
          <label className="field-label" htmlFor="login-password">
            Password
          </label>
          <div className="input-wrap">
            <LockKeyhole size={18} aria-hidden="true" />
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter your password"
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
              'Signing in…'
            ) : (
              <>
                Sign in <ArrowRight size={17} />
              </>
            )}
          </button>
          <p className="auth-switch">
            New to SlotRush? <Link to="/signup">Create an account</Link>
          </p>
        </form>
      </div>
    </section>
  );
}
