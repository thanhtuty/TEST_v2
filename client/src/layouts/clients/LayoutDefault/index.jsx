import { useEffect, useState } from "react";
import {
  Link,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router";
import { useShop } from "../../../context/ShopContext";
import { Icon, State } from "../../../components/UI";
import { Home, Catalog, ProductDetail } from "../../../pages/Storefront";
import { Account, AuthPage } from "../../../pages/Account";
import { CartPage, Checkout, Orders } from "../../../pages/Shopping";
import "./LayoutDefault.scss";
export default function LayoutDefault() {
  const { user, cart, notice } = useShop();
  const [menuKey, setMenuKey] = useState(null),
    [searchKey, setSearchKey] = useState(null),
    [query, setQuery] = useState("");
  const location = useLocation(),
    navigate = useNavigate();
  const menu = menuKey === location.key,
    search = searchKey === location.key;
  const [year] = useState(() => new Date().getFullYear());
  useEffect(() => {
    if (location.hash) {
      requestAnimationFrame(() =>
        document.getElementById(location.hash.slice(1))?.scrollIntoView(),
      );
    } else window.scrollTo(0, 0);
  }, [location.pathname, location.search, location.hash]);
  const count =
    cart?.items?.reduce((total, item) => total + item.quantity, 0) || 0;
  return (
    <div className="layout-default">
      <a className="skip-link" href="#main">
        Đến nội dung chính
      </a>
      <div className="announcement">
        THỂ HIỆN CÁ TÍNH. TỰ TIN LÀ CHÍNH BẠN.{" "}
        <Link to="/san-pham">
          Khám phá MODENA <Icon name="arrow" size={13} />
        </Link>
      </div>
      <header className="site-header">
        <div className="header-inner">
          <button
            className="icon-button mobile-menu"
            aria-label="Mở menu"
            aria-expanded={menu}
            onClick={() => setMenuKey(menu ? null : location.key)}
          >
            <Icon name={menu ? "close" : "menu"} />
          </button>
          <Link to="/" className="logo" aria-label="MODENA trang chủ">
            MODENA<span>.</span>
          </Link>
          <nav
            className={`main-nav ${menu ? "is-open" : ""}`}
            aria-label="Điều hướng chính"
          >
            <NavLink to="/" end>
              Trang chủ
            </NavLink>
            <NavLink to="/san-pham">Sản phẩm</NavLink>
            <NavLink to="/yeu-thich">Yêu thích</NavLink>
            <Link to="/#our-story">Về MODENA</Link>
          </nav>
          <div className="header-actions">
            <button
              className={`icon-button ${search ? "selected" : ""}`}
              aria-label="Tìm kiếm"
              aria-expanded={search}
              onClick={() => setSearchKey(search ? null : location.key)}
            >
              <Icon name="search" />
            </button>
            <Link
              className="icon-button account-link"
              to={user ? "/tai-khoan" : "/dang-nhap"}
              aria-label="Tài khoản"
            >
              <Icon name="user" />
            </Link>
            <Link
              className="icon-button bag-button"
              to="/gio-hang"
              aria-label={`Giỏ hàng: ${count} sản phẩm`}
            >
              <Icon name="bag" />
              <span className="bag-count">{count}</span>
            </Link>
          </div>
        </div>
        {search && (
          <form
            className="header-search"
            onSubmit={(e) => {
              e.preventDefault();
              navigate(`/san-pham?q=${encodeURIComponent(query)}`);
            }}
          >
            <Icon name="search" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Bạn đang tìm thiết kế nào?"
              aria-label="Từ khóa tìm kiếm"
            />
            <button className="text-button">
              Tìm kiếm <Icon name="arrow" size={16} />
            </button>
          </form>
        )}
      </header>
      <main id="main">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/san-pham" element={<Catalog />} />
          <Route path="/yeu-thich" element={<Catalog favoritesOnly />} />
          <Route path="/san-pham/:id" element={<ProductDetail />} />
          <Route
            path="/dang-nhap"
            element={<AuthPage key="login" mode="login" />}
          />
          <Route
            path="/dang-ky"
            element={<AuthPage key="register" mode="register" />}
          />
          <Route
            path="/quen-mat-khau"
            element={<AuthPage key="forgot" mode="forgot" />}
          />
          <Route
            path="/reset-password"
            element={<AuthPage key="reset" mode="reset" />}
          />
          <Route path="/tai-khoan" element={<Account />} />
          <Route path="/gio-hang" element={<CartPage />} />
          <Route path="/thanh-toan" element={<Checkout />} />
          <Route path="/don-hang" element={<Orders />} />
          <Route
            path="*"
            element={
              <State
                title="Trang này không tồn tại"
                action={
                  <Link className="button" to="/">
                    Về trang chủ
                  </Link>
                }
              />
            }
          />
        </Routes>
      </main>
      <footer className="site-footer">
        <div className="footer-top">
          <div>
            <Link className="logo" to="/">
              MODENA<span>.</span>
            </Link>
            <p>
              Ít hơn, nhưng tốt hơn.
              <br />
              Phong cách bắt đầu từ chính bạn.
            </p>
          </div>
          <div>
            <h3>Khám phá</h3>
            <Link to="/san-pham">Tất cả sản phẩm</Link>
            <Link to="/yeu-thich">Thiết kế yêu thích</Link>
            <Link to="/#our-story">Câu chuyện MODENA</Link>
          </div>
          <div>
            <h3>Dành cho bạn</h3>
            <Link to="/tai-khoan">Tài khoản của tôi</Link>
            <Link to="/don-hang">Theo dõi đơn hàng</Link>
            <Link to="/gio-hang">Giỏ hàng</Link>
          </div>
          <div className="footer-note">
            <span className="eyebrow">MAKE IT YOURS</span>
            <h3>
              Mỗi ngày, một phiên bản
              <br />
              tự tin hơn của bạn.
            </h3>
            <Link to="/san-pham" className="text-button">
              Tìm phong cách của bạn <Icon name="arrow" size={18} />
            </Link>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {year} MODENA. All rights reserved.</span>
          <span>
            Được tạo nên cho phong cách của bạn <span className="coral">✳</span>
          </span>
          <span>Việt Nam · Tiếng Việt · VND</span>
        </div>
      </footer>
      {notice && (
        <div className="toast" role="status">
          <Icon name="check" />
          {notice}
        </div>
      )}
    </div>
  );
}
