import { Brand } from '@/components/auth';

export function AdminLoginForm({ error, passwordChanged }: { error?: string; passwordChanged?: boolean }) {
  return <main className="login-container">
    <header className="login-header">
      <div className="cabecs-brand"><Brand /></div>
      <h1>Administrator sign-in</h1>
    </header>
    <div className="login-body">
      {error && <p id="errorAlert" className="alert alert-danger" role="alert">{error}</p>}
      {passwordChanged && <p className="alert alert-success" role="status">Password changed. Sign in with your new password.</p>}
      <form id="loginForm" method="post" action="/api/auth/form">
        <input type="hidden" name="flow" value="admin" />
        <div className="mb-3">
          <label htmlFor="email" className="form-label">Username or email</label>
          <div className="input-group">
            <span className="input-group-text"><i className="fas fa-user" aria-hidden="true" /></span>
            <input type="text" className="form-control" id="email" name="email" autoComplete="username" required />
          </div>
        </div>
        <div className="mb-3">
          <label htmlFor="password" className="form-label">Password</label>
          <div className="input-group">
            <span className="input-group-text"><i className="fas fa-lock" aria-hidden="true" /></span>
            <input type="password" className="form-control" id="password" name="password" autoComplete="current-password" required />
          </div>
        </div>
        <div className="mb-3 form-check">
          <input type="checkbox" className="form-check-input" id="rememberMe" name="rememberMe" />
          <label className="form-check-label" htmlFor="rememberMe">Remember me</label>
        </div>
        <button type="submit" className="btn btn-primary btn-login">
          <i className="fas fa-sign-in-alt" aria-hidden="true" /> Login
        </button>
      </form>
      <div className="back-link"><a href="/">Back to Main Site</a></div>
    </div>
  </main>;
}
