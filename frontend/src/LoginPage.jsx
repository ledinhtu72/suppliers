import { useState } from "react";

function LoginPage({
  onLogin,
  onVerifyMfa,
  onRegister,
  onForgotPassword,
  onResetPassword,
  errorMessage,
}) {
  const [mode, setMode] = useState("login");
  const [viewMode, setViewMode] = useState("login");
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [resetCode, setResetCode] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [mfaToken, setMfaToken] = useState("");
  const [mfaEmail, setMfaEmail] = useState("");
  const [mfaMethod, setMfaMethod] = useState("email");
  const [localError, setLocalError] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLocalError("");

    try {
      if (viewMode === "register") {
        if (password !== passwordConfirm) {
          setLocalError("Mat khau xac nhan khong khop.");
          return;
        }
        await onRegister({ displayName, email, password });
        return;
      }

      if (viewMode === "forgot") {
        const success = await onForgotPassword({ email });
        if (success) {
          handleModeChange("reset");
        }
        return;
      }

      if (viewMode === "reset") {
        if (password !== passwordConfirm) {
          setLocalError("Mat khau xac nhan khong khop.");
          return;
        }
        await onResetPassword({
          email,
          code: resetCode,
          newPassword: password,
        });
        return;
      }

      if (viewMode === "mfa") {
        await onVerifyMfa({ mfaToken, code: mfaCode });
        return;
      }

      const result = await onLogin({ email, password });
      if (result?.mfaRequired) {
        setMfaToken(result.mfaToken);
        setMfaEmail(result.email || email);
        setMfaMethod(result.mfaMethod || "email");
        setMfaCode("");
        handleModeChange("mfa");
      }
    } catch (error) {
      setLocalError(error?.message || "Da co loi xay ra");
    }
  };

  const handleModeChange = (newMode) => {
    if (newMode === viewMode) {
      setMode(newMode);
      return;
    }

    setMode(newMode);
    setIsTransitioning(true);
    setTimeout(() => {
      setViewMode(newMode);
      setIsTransitioning(false);
    }, 180);
  };

  const renderFormFields = () => {
    if (viewMode === "forgot") {
      return (
        <label>
          Email
          <input
            type="email"
            placeholder="Nhap email de nhan ma"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
      );
    }

    if (viewMode === "reset") {
      return (
        <>
          <label>
            Email
            <input
              type="email"
              placeholder="Nhap email da nhan ma"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>
          <label>
            Ma xac thuc
            <input
              type="text"
              placeholder="Nhap ma 6 chu so"
              value={resetCode}
              onChange={(e) => setResetCode(e.target.value)}
              required
            />
          </label>
          <label>
            Mat khau moi
            <input
              type="password"
              placeholder="Nhap mat khau moi"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </label>
          <label>
            Xac nhan mat khau
            <input
              type="password"
              placeholder="Nhap lai mat khau moi"
              value={passwordConfirm}
              onChange={(e) => setPasswordConfirm(e.target.value)}
              required
            />
          </label>
        </>
      );
    }

    if (viewMode === "mfa") {
      return (
        <>
          <div className="login-mfa-box">
            <strong>MFA verification</strong>
            <p className="login-subtitle">
              {mfaMethod === "totp" ? (
                <>
                  Open <strong>Google Authenticator</strong> and enter the current
                  6-digit TOTP code for <strong>{mfaEmail}</strong>.
                </>
              ) : (
                <>
                  We sent a 6-digit code to <strong>{mfaEmail}</strong>.
                </>
              )}
            </p>
          </div>
          <label>
            MFA code
            <input
              type="text"
              inputMode="numeric"
              placeholder="Enter 6-digit code"
              value={mfaCode}
              onChange={(e) => setMfaCode(e.target.value)}
              required
            />
          </label>
        </>
      );
    }

    return (
      <>
        {viewMode === "register" && (
          <label>
            Ten hien thi
            <input
              type="text"
              placeholder="Nguyen Van A"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              required
            />
          </label>
        )}

        <label>
          Email
          <input
            type="email"
            placeholder="vd: user@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <label>
          Mat khau
          <input
            type="password"
            placeholder="Nhap mat khau"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>
        {viewMode === "register" && (
          <label>
            Xac nhan mat khau
            <input
              type="password"
              placeholder="Nhap lai mat khau"
              value={passwordConfirm}
              onChange={(e) => setPasswordConfirm(e.target.value)}
              required
            />
          </label>
        )}
      </>
    );
  };

  return (
    <div className="login-shell">
      <div className={`login-card ${isTransitioning ? "transitioning" : ""}`}>
        <div className="login-top-row">
          <div>
            <h1>SupplierPro</h1>
            <p className="login-subtitle">Quan ly Nha cung cap hieu qua</p>
          </div>
        </div>

        <form className="login-form" onSubmit={handleSubmit}>
          {renderFormFields()}

          <button type="submit" className="btn btn-primary login-submit">
            {viewMode === "login"
              ? "Dang nhap"
              : viewMode === "register"
                ? "Tao tai khoan"
                : viewMode === "forgot"
                  ? "Gui ma xac thuc"
                  : viewMode === "mfa"
                    ? "Xac minh MFA"
                    : "Dat lai mat khau"}
          </button>

          {(errorMessage || localError) && (
            <div className="login-error">{errorMessage || localError}</div>
          )}
        </form>

        <div className="login-footnote">
          {viewMode === "login" ? (
            <>
              <span>
                Chua co tai khoan?&nbsp;
                <button
                  type="button"
                  className="link-button"
                  onClick={() => handleModeChange("register")}
                >
                  Dang ky ngay
                </button>
              </span>
              <span className="forgot-link">
                <button
                  type="button"
                  className="link-button"
                  onClick={() => handleModeChange("forgot")}
                >
                  Quen mat khau?
                </button>
              </span>
            </>
          ) : viewMode === "register" ? (
            <span>
              Da co tai khoan?&nbsp;
              <button
                type="button"
                className="link-button"
                onClick={() => handleModeChange("login")}
              >
                Dang nhap
              </button>
            </span>
          ) : viewMode === "forgot" ? (
            <span>
              Da nho mat khau?&nbsp;
              <button
                type="button"
                className="link-button"
                onClick={() => handleModeChange("login")}
              >
                Dang nhap
              </button>
            </span>
          ) : viewMode === "mfa" ? (
            <span>
              Nhap sai email/mat khau?&nbsp;
              <button
                type="button"
                className="link-button"
                onClick={() => handleModeChange("login")}
              >
                Quay lai dang nhap
              </button>
            </span>
          ) : (
            <span>
              Da co ma xac thuc?&nbsp;
              <button
                type="button"
                className="link-button"
                onClick={() => handleModeChange("forgot")}
              >
                Gui lai ma
              </button>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

export default LoginPage;
