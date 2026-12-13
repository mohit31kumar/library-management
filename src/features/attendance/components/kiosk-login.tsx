type Props = {
  loggedIn: boolean;
  loginId: string;
  password: string;
  error: string;
  busy: boolean;
  onIdChange: (id: string) => void;
  onPasswordChange: (password: string) => void;
  onLogin: () => void;
};

export function KioskLogin({ loggedIn, loginId, password, error, busy, onIdChange, onPasswordChange, onLogin }: Props) {
  return <div id="login-overlay" className="glass-overlay" style={loggedIn ? { display: "none" } : undefined}>
    <div className="login-box">
      <h2>Library Login</h2>
      <input type="text" id="login-id" placeholder="Login ID" aria-label="Login ID" autoComplete="username" value={loginId} onChange={event => onIdChange(event.target.value)}/>
      <input type="password" id="login-pass" placeholder="Password" aria-label="Password" autoComplete="current-password" value={password}
        onChange={event => onPasswordChange(event.target.value)}
        onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); onLogin(); } }}/>
      <button type="button" id="login-submit" disabled={busy} onClick={onLogin}>Login</button>
      <p id="login-error" role="alert">{error}</p>
    </div>
  </div>;
}
