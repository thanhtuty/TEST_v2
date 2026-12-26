import { useState } from "react";
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router";
import { useShop } from "../context/ShopContext";
import { api } from "../lib/api";
import { Icon, State } from "../components/UI";
import heroImage from "../assets/modena/hero.jpg";

export function RequireUser({ children }) {
  const { user, authLoading } = useShop(),
    location = useLocation();
  if (authLoading) return <State title="Đang tải tài khoản..." />;
  if (!user)
    return (
      <Navigate to="/dang-nhap" state={{ from: location.pathname }} replace />
    );
  return children;
}
export function AuthPage({ mode }) {
  const { login, user, notify, clearSession } = useShop();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [success, setSuccess] = useState(""),
    [visible, setVisible] = useState(false);
  const navigate = useNavigate(),
    location = useLocation(),
    [params] = useSearchParams();
  const titles = {
    login: "Chào bạn, trở lại rồi!",
    register: "Bắt đầu câu chuyện của bạn.",
    forgot: "Quên mật khẩu?",
    reset: "Một khởi đầu mới.",
  };
  const subtitles = {
    login: "Đăng nhập để tiếp tục hành trình phong cách của bạn.",
    register: "Tạo tài khoản để lưu giỏ hàng và theo dõi đơn mua.",
    forgot: "Nhập email để nhận hướng dẫn đặt lại mật khẩu.",
    reset: "Chọn mật khẩu mới cho tài khoản của bạn.",
  };
  const from = location.state?.from;
  const destination =
    typeof from === "string" && from.startsWith("/") && !from.startsWith("//")
      ? from
      : "/tai-khoan";
  if (user && (mode === "login" || mode === "register"))
    return <Navigate to={destination} replace />;
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    try {
      if (mode === "login") {
        await login(fields);
        navigate(destination, { replace: true });
      }
      if (mode === "register") {
        await api("/auth/register", { method: "POST", body: fields });
        notify("Tạo tài khoản thành công. Mời bạn đăng nhập.");
        navigate("/dang-nhap");
      }
      if (mode === "forgot") {
        await api("/auth/forgot-password", { method: "POST", body: fields });
        setSuccess(
          "Nếu email tồn tại, hướng dẫn đặt lại mật khẩu sẽ được gửi. Vui lòng kiểm tra hộp thư.",
        );
      }
      if (mode === "reset") {
        await api("/auth/reset-password", {
          method: "POST",
          body: { token: params.get("token"), newPassword: fields.password },
        });
        clearSession();
        setSuccess(
          "Đã đặt lại mật khẩu. Bạn có thể đăng nhập bằng mật khẩu mới.",
        );
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="auth-page page-width">
      <div className="auth-art">
        <img src={heroImage} alt="Cảm hứng thời trang MODENA" />
        <div>
          <span className="eyebrow">BE YOUR OWN KIND OF BEAUTIFUL</span>
          <h2>
            Phong cách của bạn.
            <br />
            Câu chuyện của bạn.
          </h2>
          <span>MODENA — EVERYDAY ESSENTIALS</span>
        </div>
      </div>
      <div className="auth-content">
        <Link to="/" className="logo">
          MODENA<span>.</span>
        </Link>
        <h1>{titles[mode]}</h1>
        <p className="muted">{subtitles[mode]}</p>
        <form className="form-stack" onSubmit={submit}>
          {mode === "register" && (
            <>
              <label>
                Họ và tên
                <input
                  name="fullName"
                  autoComplete="name"
                  placeholder="Tên của bạn"
                  required
                  maxLength={100}
                />
              </label>
              <label>
                Số điện thoại
                <input
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  placeholder="Số điện thoại"
                  required
                  pattern="[+]?[0-9 ]{9,19}"
                />
              </label>
            </>
          )}
          {mode !== "reset" && (
            <label>
              Email
              <input
                name="email"
                type="email"
                autoComplete="email"
                placeholder="ban@example.com"
                required
                maxLength={254}
              />
            </label>
          )}
          {mode !== "forgot" && (
            <label>
              {mode === "reset" ? "Mật khẩu mới" : "Mật khẩu"}
              <div className="password-input">
                <input
                  name="password"
                  type={visible ? "text" : "password"}
                  autoComplete={
                    mode === "login" ? "current-password" : "new-password"
                  }
                  placeholder="Nhập mật khẩu"
                  required
                  minLength={mode === "login" ? 1 : 8}
                  maxLength={128}
                />
                <button
                  type="button"
                  onClick={() => setVisible(!visible)}
                  aria-label={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                >
                  {visible ? "Ẩn" : "Hiện"}
                </button>
              </div>
            </label>
          )}
          {mode === "login" && (
            <Link className="forgot-link" to="/quen-mat-khau">
              Quên mật khẩu?
            </Link>
          )}
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          {success && (
            <p className="form-success" role="status">
              {success}
            </p>
          )}
          <button
            className="button full-width"
            disabled={
              busy || (mode === "reset" && (!params.get("token") || !!success))
            }
          >
            {busy
              ? "Đang xử lý..."
              : mode === "login"
                ? "Đăng nhập"
                : mode === "register"
                  ? "Tạo tài khoản"
                  : mode === "forgot"
                    ? "Gửi hướng dẫn"
                    : "Đặt lại mật khẩu"}
            <Icon name="arrow" size={18} />
          </button>
          {mode === "reset" && !params.get("token") && (
            <p className="form-error">
              Liên kết thiếu mã đặt lại mật khẩu. Hãy yêu cầu một liên kết mới.
            </p>
          )}
        </form>
        <p className="auth-switch">
          {mode === "login" ? (
            <>
              Chưa có tài khoản? <Link to="/dang-ky">Đăng ký ngay</Link>
            </>
          ) : (
            <Link to="/dang-nhap">Quay lại đăng nhập</Link>
          )}
        </p>
      </div>
    </section>
  );
}
export function Account() {
  return (
    <RequireUser>
      <AccountContent />
    </RequireUser>
  );
}
function AccountContent() {
  const { user, setUser, logout, notify, clearSession } = useShop();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const navigate = useNavigate();
  async function save(event) {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    try {
      const data = await api("/user/profile", { method: "PATCH", body });
      setUser(data.user);
      notify("Đã cập nhật thông tin cá nhân.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  async function signOut() {
    setBusy(true);
    try {
      await logout();
      navigate("/");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  async function password(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const body = Object.fromEntries(new FormData(form));
    setBusy(true);
    setError("");
    try {
      await api("/auth/password", { method: "PATCH", body });
      clearSession();
      notify("Đã đổi mật khẩu. Vui lòng đăng nhập lại.");
      navigate("/dang-nhap");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="page-width account-page">
      <div className="page-heading">
        <span className="eyebrow">YOUR MODENA SPACE</span>
        <h1>Xin chào, {user.fullName}.</h1>
        <p>Mọi thứ bạn cần cho hành trình mua sắm của mình.</p>
      </div>
      <div className="account-layout">
        <aside className="account-sidebar">
          <div className="avatar">
            {user.fullName?.slice(0, 1).toUpperCase()}
          </div>
          <strong>{user.fullName}</strong>
          <span>{user.email}</span>
          <Link className="active" to="/tai-khoan">
            <Icon name="user" size={18} />
            Thông tin cá nhân
          </Link>
          <Link to="/don-hang">
            <Icon name="box" size={18} />
            Đơn hàng của tôi
          </Link>
          {user.role === "admin" && (
            <Link to="/quan-tri">
              <Icon name="lock" size={18} />
              Quản trị cửa hàng
            </Link>
          )}
          <Link to="/yeu-thich">
            <Icon name="heart" size={18} />
            Thiết kế yêu thích
          </Link>
          <button className="text-button" disabled={busy} onClick={signOut}>
            Đăng xuất <Icon name="arrow" size={16} />
          </button>
        </aside>
        <div className="account-forms">
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <section className="panel">
            <h2>Thông tin cá nhân</h2>
            <form className="form-stack" onSubmit={save}>
              <label>
                Họ và tên
                <input
                  name="fullName"
                  defaultValue={user.fullName}
                  autoComplete="name"
                  required
                />
              </label>
              <label>
                Email
                <input value={user.email} readOnly type="email" />
              </label>
              <label>
                Số điện thoại
                <input
                  name="phone"
                  defaultValue={user.phone}
                  autoComplete="tel"
                  type="tel"
                  pattern="[+]?[0-9 ]{9,19}"
                  required
                />
              </label>
              <button className="button" disabled={busy}>
                Lưu thay đổi <Icon name="check" size={17} />
              </button>
            </form>
          </section>
          <section className="panel">
            <h2>Đổi mật khẩu</h2>
            <form className="form-stack" onSubmit={password}>
              <label>
                Mật khẩu hiện tại
                <input
                  name="currentPassword"
                  type="password"
                  autoComplete="current-password"
                  required
                />
              </label>
              <label>
                Mật khẩu mới
                <input
                  name="newPassword"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={128}
                  required
                />
              </label>
              <p className="muted">
                Sau khi đổi mật khẩu, bạn sẽ cần đăng nhập lại.
              </p>
              <button className="button button-outline" disabled={busy}>
                Cập nhật mật khẩu
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
