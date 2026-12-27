import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { useShop } from "../context/ShopContext";
import { api, money, orderStatus } from "../lib/api";
import { Icon, Modal, ProductImage, State } from "../components/UI";
import { RequireUser } from "./Account";

export function CartPage() {
  return (
    <RequireUser>
      <CartContent />
    </RequireUser>
  );
}
function CartContent() {
  const { cart, summary, loadCart } = useShop();
  const [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    loadCart()
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadCart]);
  async function mutate(item, quantity) {
    setBusy(true);
    setError("");
    try {
      await api(`/cart/${cart._id}/items/${item._id}`, {
        method: quantity === null ? "DELETE" : "PATCH",
        ...(quantity === null ? {} : { body: { quantity } }),
      });
      await loadCart();
    } catch (err) {
      setError(err.message);
      await loadCart().catch(() => {});
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="page-width shopping-page">
      <div className="breadcrumb">
        <Link to="/">Trang chủ</Link>
        <span>/</span>
        <span>Giỏ hàng</span>
      </div>
      <div className="page-heading">
        <span className="eyebrow">YOUR GOOD FINDS</span>
        <h1>
          Giỏ hàng của bạn<span>.</span>
        </h1>
        <p>Những lựa chọn đang chờ trở thành một phần phong cách của bạn.</p>
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}{" "}
          <button
            className="text-button"
            onClick={() => {
              setError("");
              setLoading(true);
              loadCart()
                .catch((err) => setError(err.message))
                .finally(() => setLoading(false));
            }}
          >
            Thử lại
          </button>
        </p>
      )}
      {loading ? (
        <State title="Đang tải giỏ hàng..." />
      ) : !cart?.items?.length ? (
        <State
          title="Giỏ hàng đang chờ những điều đẹp đẽ"
          action={
            <Link className="button" to="/san-pham">
              Khám phá sản phẩm <Icon name="arrow" size={18} />
            </Link>
          }
        >
          Chọn một thiết kế yêu thích để bắt đầu.
        </State>
      ) : (
        <div className="shopping-layout">
          <section className="cart-items">
            <div className="cart-table-heading">
              <span>
                Sản phẩm ({summary?.totalQuantity ?? cart.items.length})
              </span>
              <span>Thành tiền</span>
            </div>
            {cart.items.map((item) => (
              <article className="cart-item" key={item._id}>
                <Link
                  to={
                    item.productId
                      ? `/san-pham/${item.productId._id}`
                      : "/san-pham"
                  }
                >
                  <ProductImage
                    src={item.productId?.images?.[0]}
                    alt={item.productId?.name || "Sản phẩm không còn tồn tại"}
                  />
                </Link>
                <div className="cart-item-info">
                  <Link
                    to={
                      item.productId
                        ? `/san-pham/${item.productId._id}`
                        : "/san-pham"
                    }
                  >
                    <h3>
                      {item.productId?.name || "Sản phẩm không còn tồn tại"}
                    </h3>
                  </Link>
                  <p>
                    {item.color} / {item.size}
                  </p>
                  <span>{money(item.productId?.price)}</span>
                  {item.unavailableReason && (
                    <p className="item-warning">{item.unavailableReason}</p>
                  )}
                  <div className="cart-item-actions">
                    <div className="quantity-control">
                      <button
                        disabled={busy || item.quantity <= 1}
                        aria-label="Giảm số lượng"
                        onClick={() => mutate(item, Math.max(1, Math.min(item.quantity - 1, item.availableStock || 1)))}
                      >
                        <Icon name="minus" size={14} />
                      </button>
                      <span>{item.quantity}</span>
                      <button
                        disabled={
                          busy ||
                          !item.available ||
                          item.quantity >= (item.availableStock || 0)
                        }
                        aria-label="Tăng số lượng"
                        onClick={() => mutate(item, item.quantity + 1)}
                      >
                        <Icon name="plus" size={14} />
                      </button>
                    </div>
                    <button
                      className="icon-button"
                      disabled={busy}
                      aria-label={`Xóa ${item.productId?.name || "sản phẩm"}`}
                      onClick={() => mutate(item, null)}
                    >
                      <Icon name="trash" size={17} />
                    </button>
                  </div>
                </div>
                <strong>{money(item.lineTotal)}</strong>
              </article>
            ))}
            <Link className="text-button" to="/san-pham">
              Tiếp tục khám phá <Icon name="arrow" size={18} />
            </Link>
          </section>
          <aside className="order-summary">
            <h2>Tóm tắt giỏ hàng</h2>
            <div>
              <span>Số lượng</span>
              <span>{summary?.totalQuantity}</span>
            </div>
            <div>
              <span>Tạm tính</span>
              <span>{money(summary?.estimatedTotal)}</span>
            </div>
            <p className="summary-note">
              Số tiền được xác nhận theo giá hiện tại khi đặt hàng. Thanh toán
              khi nhận hàng (COD).
            </p>
            <div className="summary-total">
              <span>Tổng tạm tính</span>
              <strong>{money(summary?.estimatedTotal)}</strong>
            </div>
            {summary?.hasUnavailableItems && (
              <p className="form-error">
                Vui lòng cập nhật hoặc xóa sản phẩm không còn khả dụng.
              </p>
            )}
            {!busy &&
            summary &&
            !summary.hasUnavailableItems &&
            summary.estimatedTotal !== null ? (
              <Link className="button full-width" to="/thanh-toan">
                Tiến hành đặt hàng <Icon name="arrow" size={18} />
              </Link>
            ) : (
              <button className="button full-width" disabled>
                Chưa thể đặt hàng
              </button>
            )}
            <span className="summary-secure">
              <Icon name="lock" size={15} />
              Mua sắm với tài khoản của bạn
            </span>
          </aside>
        </div>
      )}
    </div>
  );
}
export function Checkout() {
  return (
    <RequireUser>
      <CheckoutContent />
    </RequireUser>
  );
}
function CheckoutContent() {
  const { cart, summary, user, loadCart, notify } = useShop();
  const [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [success, setSuccess] = useState(null);
  const navigate = useNavigate();
  const storageKey = `modena.checkout.${user.id || user._id}`;
  const [attempt, setAttempt] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem(storageKey) || 'null'); }
    catch { return null; }
  });
  useEffect(() => {
    let active = true;
    loadCart()
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadCart]);
  async function submit(event) {
    event?.preventDefault();
    setBusy(true);
    setError("");
    const current = attempt || { key: crypto.randomUUID(), body: { id: cart._id,
      customer: Object.fromEntries(new FormData(event.currentTarget)), paymentMethod: 'cod' } };
    sessionStorage.setItem(storageKey, JSON.stringify(current));
    setAttempt(current);
    try {
      const data = await api("/order", {
        method: "POST",
        idempotencyKey: current.key,
        body: current.body,
      });
      setSuccess(data.order);
      sessionStorage.removeItem(storageKey);
      setAttempt(null);
      notify("Đặt hàng thành công!");
      await loadCart().catch(() => {});
    } catch (err) {
      setError(err.message);
      if (err.status && err.status < 500) {
        sessionStorage.removeItem(storageKey);
        setAttempt(null);
      }
      await loadCart().catch(() => {});
    } finally {
      setBusy(false);
    }
  }
  if (success)
    return (
      <div className="page-width">
        <State
          icon="check"
          title="Cảm ơn bạn đã chọn MODENA!"
          action={
            <Link className="button" to="/don-hang">
              Theo dõi đơn hàng <Icon name="arrow" size={18} />
            </Link>
          }
        >
          Đơn #{success._id.slice(-8).toUpperCase()} đã được ghi nhận. Tổng
          tiền: {money(success.totalAmount)}. Thanh toán khi nhận hàng.
        </State>
      </div>
    );
  if (loading) return <State title="Đang kiểm tra giỏ hàng..." />;
  if (attempt) return (
    <div className="page-width shopping-page">
      <State title="Kiểm tra yêu cầu đặt hàng trước đó" action={
        <button className="button" disabled={busy} onClick={() => submit()}>
          {busy ? 'Đang kiểm tra...' : 'Kiểm tra kết quả đặt hàng'}
        </button>
      }>
        {error || 'Yêu cầu trước chưa có phản hồi xác nhận. Kiểm tra lại để nhận kết quả và tránh đặt trùng.'}
      </State>
    </div>
  );
  if (
    !cart?.items?.length ||
    !summary ||
    summary.hasUnavailableItems ||
    summary.estimatedTotal === null
  )
    return (
      <State
        title="Vui lòng kiểm tra lại giỏ hàng"
        action={
          <Link className="button" to="/gio-hang">
            Về giỏ hàng
          </Link>
        }
      >
        {error || "Giỏ hàng cần có sản phẩm khả dụng trước khi đặt hàng."}
      </State>
    );
  return (
    <div className="page-width shopping-page">
      <div className="breadcrumb">
        <Link to="/gio-hang">Giỏ hàng</Link>
        <span>/</span>
        <span>Đặt hàng</span>
      </div>
      <div className="page-heading">
        <span className="eyebrow">ONE STEP CLOSER</span>
        <h1>Hoàn tất đơn hàng.</h1>
        <p>Thêm thông tin nhận hàng để chúng mình có thể gửi đến bạn.</p>
      </div>
      <form className="shopping-layout" onSubmit={submit}>
        <section className="panel">
          <h2>Thông tin nhận hàng</h2>
          <div className="form-stack">
            <label>
              Họ và tên người nhận
              <input
                name="name"
                autoComplete="name"
                defaultValue={user.fullName}
                required
                maxLength={100}
              />
            </label>
            <label>
              Số điện thoại
              <input
                name="phone"
                autoComplete="tel"
                type="tel"
                defaultValue={user.phone}
                required
                pattern="[+]?[0-9 ]{9,19}"
              />
            </label>
            <label>
              Địa chỉ nhận hàng
              <textarea
                name="address"
                autoComplete="street-address"
                placeholder="Số nhà, đường, phường/xã, tỉnh/thành phố"
                minLength={10}
                maxLength={500}
                rows={3}
                required
              />
            </label>
          </div>
          <h2 className="payment-heading">Phương thức thanh toán</h2>
          <div className="cod-option">
            <Icon name="check" />
            <div>
              <strong>Thanh toán khi nhận hàng (COD)</strong>
              <p>Thanh toán cho đơn vị giao hàng khi bạn nhận được sản phẩm.</p>
            </div>
          </div>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
        </section>
        <aside className="order-summary">
          <h2>Đơn hàng của bạn</h2>
          {cart.items.map((item) => (
            <div className="checkout-item" key={item._id}>
              <span>
                {item.productId?.name}
                <small>
                  {item.color} · {item.size} · SL {item.quantity}
                </small>
              </span>
              <strong>{money(item.lineTotal)}</strong>
            </div>
          ))}
          <div className="summary-total">
            <span>Tổng tạm tính</span>
            <strong>{money(summary.estimatedTotal)}</strong>
          </div>
          <p className="summary-note">
            Giá và tình trạng sản phẩm được kiểm tra lại khi bạn xác nhận đơn
            hàng.
          </p>
          <button className="button full-width" disabled={busy}>
            {busy ? "Đang đặt hàng..." : "Xác nhận đặt hàng"}
            <Icon name="arrow" size={18} />
          </button>
          <button
            type="button"
            className="text-button"
            disabled={busy}
            onClick={() => navigate("/gio-hang")}
          >
            Quay lại giỏ hàng
          </button>
        </aside>
      </form>
    </div>
  );
}
export function Orders() {
  return (
    <RequireUser>
      <OrdersContent />
    </RequireUser>
  );
}
function OrdersContent() {
  const [orders, setOrders] = useState([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [selected, setSelected] = useState(null),
    [cancel, setCancel] = useState(null),
    [busy, setBusy] = useState(false),
    [filter, setFilter] = useState("");
  const { notify } = useShop();
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await api("/order");
      setOrders(data.order || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);
  // Refresh the order history from the backend when this page mounts.
  useEffect(() => {
    // eslint-disable-next-line react/set-state-in-effect
    load();
  }, [load]);
  async function detail(id) {
    setBusy(true);
    setError("");
    try {
      const data = await api(`/order/${id}`);
      setSelected(data.order);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  async function cancelOrder() {
    setBusy(true);
    setError("");
    try {
      await api(`/order/${cancel._id}/cancel`, { method: "PATCH", body: {} });
      setCancel(null);
      notify("Đã hủy đơn hàng.");
      await load();
    } catch (err) {
      setError(err.message);
      setCancel(null);
    } finally {
      setBusy(false);
    }
  }
  const visible = orders.filter((order) => !filter || order.status === filter);
  return (
    <div className="page-width orders-page">
      <div className="page-heading">
        <span className="eyebrow">YOUR STYLE JOURNEY</span>
        <h1>Đơn hàng của bạn.</h1>
        <p>Theo dõi từng lựa chọn, từ giỏ hàng đến tay bạn.</p>
      </div>
      <div className="category-tabs">
        <button
          className={!filter ? "active" : ""}
          onClick={() => setFilter("")}
        >
          Tất cả
        </button>
        {Object.entries(orderStatus).map(([key, label]) => (
          <button
            className={filter === key ? "active" : ""}
            key={key}
            onClick={() => setFilter(key)}
          >
            {label}
          </button>
        ))}
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}{" "}
          <button className="text-button" onClick={load}>
            Thử lại
          </button>
        </p>
      )}
      {loading ? (
        <State title="Đang tải đơn hàng..." />
      ) : !visible.length ? (
        <State
          title="Chưa có đơn hàng ở đây"
          action={
            <Link className="button" to="/san-pham">
              Khám phá sản phẩm <Icon name="arrow" size={17} />
            </Link>
          }
        />
      ) : (
        <div className="order-list">
          {visible.map((order) => (
            <article className="order-card" key={order._id}>
              <div className="order-card-heading">
                <div>
                  <strong>#{order._id.slice(-8).toUpperCase()}</strong>
                  <span>
                    {new Date(order.createdAt).toLocaleDateString("vi-VN")}
                  </span>
                </div>
                <span className={`status-badge status-${order.status}`}>
                  {orderStatus[order.status] || order.status}
                </span>
              </div>
              <div className="order-card-items">
                {order.items.map((item, index) => (
                  <p key={index}>
                    <span>
                      {item.name}
                      <small>
                        {item.color} · {item.size} · ×{item.quantity}
                      </small>
                    </span>
                    <strong>{money(item.price * item.quantity)}</strong>
                  </p>
                ))}
              </div>
              <div className="order-card-bottom">
                <span>
                  Tổng cộng <strong>{money(order.totalAmount)}</strong>
                </span>
                <div>
                  {order.status === "pending" && (
                    <button
                      className="text-button"
                      disabled={busy}
                      onClick={() => setCancel(order)}
                    >
                      Hủy đơn
                    </button>
                  )}
                  <button
                    className="button button-outline"
                    disabled={busy}
                    onClick={() => detail(order._id)}
                  >
                    Chi tiết <Icon name="arrow" size={16} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
      {selected && (
        <Modal
          title={`Đơn #${selected._id.slice(-8).toUpperCase()}`}
          onClose={() => setSelected(null)}
        >
          <div className="order-detail-body">
            <span className={`status-badge status-${selected.status}`}>
              {orderStatus[selected.status]}
            </span>
            <h3>Thông tin nhận hàng</h3>
            <p>
              {selected.customer?.name} · {selected.customer?.phone}
            </p>
            <p>{selected.customer?.address}</p>
            <h3>Sản phẩm</h3>
            {selected.items.map((item, index) => (
              <div className="checkout-item" key={index}>
                <span>
                  {item.name}
                  <small>
                    {item.size} / {item.color} · SL {item.quantity}
                  </small>
                </span>
                <strong>{money(item.price * item.quantity)}</strong>
              </div>
            ))}
            <div className="summary-total">
              <span>Tổng tiền</span>
              <strong>{money(selected.totalAmount)}</strong>
            </div>
            <p>Thanh toán khi nhận hàng (COD)</p>
          </div>
        </Modal>
      )}
      {cancel && (
        <Modal
          title="Hủy đơn hàng?"
          onClose={() => {
            if (!busy) setCancel(null);
          }}
        >
          <p>
            Bạn muốn hủy đơn #{cancel._id.slice(-8).toUpperCase()}? Đơn hàng đã
            hủy sẽ không thể khôi phục.
          </p>
          <div className="modal-actions">
            <button
              className="button button-outline"
              disabled={busy}
              onClick={() => setCancel(null)}
            >
              Giữ đơn hàng
            </button>
            <button className="button" disabled={busy} onClick={cancelOrder}>
              {busy ? "Đang hủy..." : "Xác nhận hủy"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
