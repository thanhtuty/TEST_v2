import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { adminApi, api, money, orderStatus } from "../lib/api";
import { Icon, Modal, ProductImage, State } from "../components/UI";
import "./Admin.scss";

export default function Admin() {
  const [authenticated, setAuthenticated] = useState(
    () => !!sessionStorage.getItem("modena.adminToken"),
  );
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    const expire = () => {
      sessionStorage.removeItem("modena.adminToken");
      setAuthenticated(false);
      setError("Phiên quản trị đã hết hạn. Vui lòng đăng nhập lại.");
    };
    window.addEventListener("modena:admin-expired", expire);
    return () => window.removeEventListener("modena:admin-expired", expire);
  }, []);
  async function login(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const data = await api("/admin/auth/login", {
        method: "POST",
        body: Object.fromEntries(new FormData(event.currentTarget)),
        authToken: "",
        authScope: "admin",
      });
      sessionStorage.setItem("modena.adminToken", data.token);
      setAuthenticated(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  if (authenticated)
    return (
      <AdminDashboard
        onLogout={async () => {
          try { await adminApi('/auth/logout', { method: 'POST', body: {} }); }
          catch (err) { setError(err.message); return; }
          sessionStorage.removeItem("modena.adminToken");
          setAuthenticated(false);
          setError("");
        }}
      />
    );
  return (
    <main className="admin-login">
      <div className="admin-login-brand">
        <Link className="logo" to="/">
          MODENA<span>.</span>
        </Link>
        <span className="eyebrow">MANAGEMENT STUDIO</span>
        <h1>
          Không gian quản lý.
          <br />
          <em>Cảm hứng vận hành.</em>
        </h1>
        <p>Sản phẩm, đơn hàng và những điều làm nên cửa hàng của bạn.</p>
      </div>
      <section className="admin-login-form">
        <span className="eyebrow">DÀNH CHO QUẢN TRỊ VIÊN</span>
        <h2>Chào mừng trở lại.</h2>
        <p className="muted">Đăng nhập bằng tài khoản có quyền quản trị.</p>
        <form className="form-stack" onSubmit={login}>
          <label>
            Email
            <input
              name="email"
              type="email"
              autoComplete="username"
              required
              placeholder="Email quản trị viên"
            />
          </label>
          <label>
            Mật khẩu
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
              placeholder="Nhập mật khẩu"
            />
          </label>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button className="button full-width" disabled={busy}>
            {busy ? "Đang đăng nhập..." : "Vào trang quản trị"}
            <Icon name="arrow" size={18} />
          </button>
        </form>
        <Link className="text-button" to="/">
          Về cửa hàng <Icon name="arrow" size={16} />
        </Link>
      </section>
    </main>
  );
}

function AdminDashboard({ onLogout }) {
  const [products, setProducts] = useState([]),
    [orders, setOrders] = useState([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [search, setSearch] = useState(""),
    [status, setStatus] = useState(""),
    [editing, setEditing] = useState(null),
    [deleting, setDeleting] = useState(null),
    [selectedOrder, setSelectedOrder] = useState(null),
    [transition, setTransition] = useState(null),
    [busy, setBusy] = useState(false);
  const [params, setParams] = useSearchParams();
  const view = ["products", "orders"].includes(params.get("view"))
    ? params.get("view")
    : "overview";
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [p, o] = await Promise.all([
        adminApi("/product"),
        adminApi("/order"),
      ]);
      setProducts(p.product || []);
      setOrders(
        (o.order || []).sort(
          (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
        ),
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    // Initial synchronization with protected management endpoints.
    // eslint-disable-next-line react/set-state-in-effect
    load();
  }, [load]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 4500);
    return () => clearTimeout(timer);
  }, [notice]);
  function changeView(value) {
    setParams(value === "overview" ? {} : { view: value });
    setSearch("");
    setStatus("");
  }
  async function removeProduct() {
    setBusy(true);
    setError("");
    try {
      await adminApi(`/product/${deleting._id}`, { method: "DELETE" });
      setDeleting(null);
      setNotice("Đã ẩn sản phẩm, giữ dữ liệu cho đơn hàng.");
      await load();
    } catch (err) {
      setError(err.message);
      setDeleting(null);
    } finally {
      setBusy(false);
    }
  }
  async function openOrder(id) {
    setBusy(true);
    setError("");
    try {
      const data = await adminApi(`/order/${id}`);
      if (!data.order) throw new Error("Đơn hàng không còn tồn tại.");
      setSelectedOrder(data.order);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  async function updateStatus() {
    setBusy(true);
    setError("");
    try {
      const data = await adminApi(`/order/${transition.order._id}`, {
        method: "PATCH",
        body: { status: transition.status },
      });
      setSelectedOrder(data.order);
      setTransition(null);
      setNotice("Đã cập nhật trạng thái đơn hàng.");
      await load();
    } catch (err) {
      setError(err.message);
      setTransition(null);
    } finally {
      setBusy(false);
    }
  }
  const nextStatuses = {
    pending: ["confirmed", "cancelled"],
    confirmed: ["shipping", "cancelled"],
    shipping: ["completed"],
    completed: [],
    cancelled: [],
  };
  const filteredProducts = products.filter(
    (p) =>
      `${p.name} ${p.category || ""}`
        .toLowerCase()
        .includes(search.toLowerCase()) &&
      (!status ||
        (status === "active" ? p.isActive === true : p.isActive !== true)),
  );
  const filteredOrders = orders.filter(
    (o) =>
      `${o._id} ${o.customer?.name || ""} ${o.customer?.phone || ""}`
        .toLowerCase()
        .includes(search.toLowerCase()) &&
      (!status || o.status === status),
  );
  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <Link to="/" className="logo">
          MODENA<span>.</span>
        </Link>
        <span className="eyebrow">MANAGEMENT STUDIO</span>
        <nav aria-label="Quản trị">
          <button
            className={view === "overview" ? "active" : ""}
            onClick={() => changeView("overview")}
          >
            <Icon name="menu" />
            Tổng quan
          </button>
          <button
            className={view === "products" ? "active" : ""}
            onClick={() => changeView("products")}
          >
            <Icon name="bag" />
            Sản phẩm<span>{products.length}</span>
          </button>
          <button
            className={view === "orders" ? "active" : ""}
            onClick={() => changeView("orders")}
          >
            <Icon name="box" />
            Đơn hàng<span>{orders.length}</span>
          </button>
        </nav>
        <div className="admin-sidebar-bottom">
          <Link to="/">
            Xem cửa hàng <Icon name="arrow" size={16} />
          </Link>
          <button onClick={onLogout}>
            Đăng xuất <Icon name="user" size={16} />
          </button>
        </div>
      </aside>
      <div className="admin-workspace">
        <header className="admin-topbar">
          <span>
            Workspace{" "}
            <span>
              /{" "}
              {view === "products"
                ? "Sản phẩm"
                : view === "orders"
                  ? "Đơn hàng"
                  : "Tổng quan"}
            </span>
          </span>
          <span>
            <i />
            Quản trị cửa hàng
          </span>
        </header>
        <main className="admin-main">
          <div className="admin-page-heading">
            <div>
              <span className="eyebrow">YOUR STORE, AT A GLANCE</span>
              <h1>
                {view === "products"
                  ? "Quản lý sản phẩm."
                  : view === "orders"
                    ? "Quản lý đơn hàng."
                    : "Một góc nhìn toàn cảnh."}
              </h1>
              <p>Dữ liệu mới nhất từ cửa hàng của bạn.</p>
            </div>
            {view === "products" ? (
              <button className="button" onClick={() => setEditing({})}>
                <Icon name="plus" size={17} />
                Thêm sản phẩm
              </button>
            ) : (
              <button
                className="button button-outline"
                onClick={load}
                disabled={loading}
              >
                Làm mới <Icon name="arrow" size={17} />
              </button>
            )}
          </div>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          {loading ? (
            <State title="Đang tải dữ liệu quản trị..." />
          ) : error ? (
            <State
              title="Chưa thể tải đầy đủ dữ liệu"
              action={
                <button className="button" onClick={load}>
                  Thử lại
                </button>
              }
            >
              Kiểm tra kết nối và thử tải lại dữ liệu cửa hàng.
            </State>
          ) : (
            <>
              {view === "overview" && (
                <>
                  <div className="admin-stats">
                    <div>
                      <span>
                        Sản phẩm đang bán
                        <Icon name="bag" />
                      </span>
                      <strong>
                        {products.filter((p) => p.isActive === true).length}
                      </strong>
                      <small>Trên tổng {products.length} sản phẩm</small>
                    </div>
                    <div>
                      <span>
                        Đơn chờ xác nhận
                        <Icon name="box" />
                      </span>
                      <strong>
                        {orders.filter((o) => o.status === "pending").length}
                      </strong>
                      <small>Cần bạn xử lý</small>
                    </div>
                    <div>
                      <span>
                        Sản phẩm sắp hết
                        <Icon name="leaf" />
                      </span>
                      <strong>
                        {
                          products.filter(
                            (p) =>
                              Number.isFinite(p.stock) &&
                              p.stock <= 5 &&
                              p.isActive === true,
                          ).length
                        }
                      </strong>
                      <small>Tồn kho từ 0 đến 5</small>
                    </div>
                    <div>
                      <span>
                        Giá trị đơn hoàn tất
                        <Icon name="check" />
                      </span>
                      <strong className="stat-money">
                        {money(
                          orders
                            .filter((o) => o.status === "completed")
                            .reduce((total, o) => total + o.totalAmount, 0),
                        )}
                      </strong>
                      <small>Theo các đơn đã hoàn tất</small>
                    </div>
                  </div>
                  <div className="admin-section-heading">
                    <h2>Đơn hàng gần đây</h2>
                    <button
                      className="text-button"
                      onClick={() => changeView("orders")}
                    >
                      Xem tất cả <Icon name="arrow" size={16} />
                    </button>
                  </div>
                </>
              )}
              {view !== "overview" && (
                <div className="admin-toolbar">
                  <div>
                    <Icon name="search" size={18} />
                    <input
                      aria-label="Tìm kiếm quản trị"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder={
                        view === "products"
                          ? "Tìm tên sản phẩm, danh mục..."
                          : "Tìm mã đơn, khách hàng, điện thoại..."
                      }
                    />
                  </div>
                  <select
                    aria-label="Lọc trạng thái"
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                  >
                    <option value="">Tất cả trạng thái</option>
                    {view === "products" ? (
                      <>
                        <option value="active">Đang bán</option>
                        <option value="inactive">Đã ẩn</option>
                      </>
                    ) : (
                      Object.entries(orderStatus).map(([key, label]) => (
                        <option key={key} value={key}>
                          {label}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              )}
              {view === "products" ? (
                !filteredProducts.length ? (
                  <State title="Chưa có sản phẩm phù hợp" />
                ) : (
                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Sản phẩm</th>
                          <th>Danh mục</th>
                          <th>Giá bán</th>
                          <th>Tồn kho</th>
                          <th>Trạng thái</th>
                          <th>Thao tác</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredProducts.map((product) => (
                          <tr key={product._id}>
                            <td>
                              <div className="admin-product-name">
                                <ProductImage
                                  src={product.images?.[0]}
                                  alt={product.name}
                                />
                                <span>
                                  {product.name}
                                  <small>#{product._id.slice(-8)}</small>
                                </span>
                              </div>
                            </td>
                            <td>{product.category || "Chưa phân loại"}</td>
                            <td>{money(product.price)}</td>
                            <td>{product.stock ?? "Chưa có"}</td>
                            <td>
                              <span
                                className={`status-badge ${product.isActive ? "status-completed" : "status-cancelled"}`}
                              >
                                {product.isActive ? "Đang bán" : "Đã ẩn"}
                              </span>
                            </td>
                            <td>
                              <div className="admin-row-actions">
                                <button
                                  className="text-button"
                                  onClick={() => setEditing(product)}
                                >
                                  Sửa
                                </button>
                                <button
                                  className="icon-button"
                                  onClick={() => setDeleting(product)}
                                  aria-label={`Ẩn ${product.name}`}
                                >
                                  <Icon name="trash" size={17} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              ) : !(view === "overview" ? orders : filteredOrders).length ? (
                <State title="Chưa có đơn hàng phù hợp" />
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Mã đơn / Ngày tạo</th>
                        <th>Khách hàng</th>
                        <th>Số lượng</th>
                        <th>Tổng tiền</th>
                        <th>Trạng thái</th>
                        <th>Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(view === "overview"
                        ? orders.slice(0, 6)
                        : filteredOrders
                      ).map((order) => (
                        <tr key={order._id}>
                          <td>
                            <strong>
                              #{order._id.slice(-8).toUpperCase()}
                            </strong>
                            <small>
                              {new Date(order.createdAt).toLocaleDateString(
                                "vi-VN",
                              )}
                            </small>
                          </td>
                          <td>
                            {order.customer?.name}
                            <small>{order.customer?.phone}</small>
                          </td>
                          <td>
                            {order.items.reduce(
                              (total, item) => total + item.quantity,
                              0,
                            )}
                          </td>
                          <td>{money(order.totalAmount)}</td>
                          <td>
                            <span
                              className={`status-badge status-${order.status}`}
                            >
                              {orderStatus[order.status] || order.status}
                            </span>
                          </td>
                          <td>
                            <button
                              className="text-button"
                              disabled={busy}
                              onClick={() => openOrder(order._id)}
                            >
                              Chi tiết <Icon name="arrow" size={15} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </main>
      </div>
      {notice && (
        <div className="toast" role="status">
          <Icon name="check" />
          {notice}
        </div>
      )}
      {editing && (
        <ProductEditor
          product={editing}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null);
            setNotice("Đã lưu sản phẩm.");
            await load();
          }}
        />
      )}
      {deleting && (
        <Modal
          title="Ẩn sản phẩm?"
          onClose={() => {
            if (!busy) setDeleting(null);
          }}
        >
          <p>
            Bạn muốn ẩn “{deleting.name}” khỏi cửa hàng? Dữ liệu sản phẩm được
            giữ để xử lý đơn cũ. Có thể bật Đang bán trong màn hình Sửa để bán lại.
          </p>
          <div className="modal-actions">
            <button
              className="button button-outline"
              disabled={busy}
              onClick={() => setDeleting(null)}
            >
              Giữ sản phẩm
            </button>
            <button className="button" disabled={busy} onClick={removeProduct}>
              {busy ? "Đang ẩn..." : "Xác nhận ẩn"}
            </button>
          </div>
        </Modal>
      )}
      {selectedOrder && !transition && (
        <Modal
          title={`Đơn #${selectedOrder._id.slice(-8).toUpperCase()}`}
          onClose={() => setSelectedOrder(null)}
        >
          <div className="order-detail-body">
            <span className={`status-badge status-${selectedOrder.status}`}>
              {orderStatus[selectedOrder.status]}
            </span>
            <h3>Khách hàng</h3>
            <p>
              {selectedOrder.customer?.name} · {selectedOrder.customer?.phone}
            </p>
            <p>{selectedOrder.customer?.address}</p>
            <h3>Sản phẩm</h3>
            {selectedOrder.items.map((item, index) => (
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
              <span>Tổng tiền · COD</span>
              <strong>{money(selectedOrder.totalAmount)}</strong>
            </div>
            <div className="admin-status-actions">
              {nextStatuses[selectedOrder.status]?.map((next) => (
                <button
                  className={`button ${next === "cancelled" ? "button-outline" : ""}`}
                  key={next}
                  disabled={busy}
                  onClick={() =>
                    setTransition({ order: selectedOrder, status: next })
                  }
                >
                  {orderStatus[next]}
                </button>
              ))}
            </div>
          </div>
        </Modal>
      )}
      {transition && (
        <Modal
          title="Cập nhật trạng thái đơn?"
          onClose={() => {
            if (!busy) setTransition(null);
          }}
        >
          <p>
            Chuyển đơn #{transition.order._id.slice(-8).toUpperCase()} sang “
            {orderStatus[transition.status]}”?
          </p>
          <div className="modal-actions">
            <button
              className="button button-outline"
              disabled={busy}
              onClick={() => setTransition(null)}
            >
              Quay lại
            </button>
            <button className="button" disabled={busy} onClick={updateStatus}>
              {busy ? "Đang lưu..." : "Xác nhận cập nhật"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function ProductEditor({ product, onClose, onSaved }) {
  const legacy = Boolean(product._id && !product.variants?.length);
  const [allocate, setAllocate] = useState(!legacy);
  const [variants, setVariants] = useState(() => product.variants?.map(v => ({ ...v })) || [{ size: '', color: '', stock: 0 }]);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const fields = new FormData(event.currentTarget);
    const images = String(fields.get("images") || "")
      .split(/\r?\n/)
      .map((item) => item.trim())
      .filter(Boolean);
    if (
      images.some((src) => {
        try {
          return !["http:", "https:"].includes(
            new URL(src, location.origin).protocol,
          );
        } catch {
          return true;
        }
      })
    ) {
      setError("Vui lòng nhập URL hình ảnh hợp lệ, mỗi URL một dòng.");
      setBusy(false);
      return;
    }
    const body = {
      name: fields.get("name").trim(),
      description: fields.get("description").trim(),
      category: fields.get("category").trim(),
      price: Number(fields.get("price")),
      ...(allocate ? { variants: variants.map(v => ({ size: v.size.trim(), color: v.color.trim(), stock: Number(v.stock) })), confirmAllocation: legacy } : {
        stock: Number(fields.get('sharedStock')),
        sizes: String(fields.get('sharedSizes') || '').split(',').map(v => v.trim()).filter(Boolean),
        colors: String(fields.get('sharedColors') || '').split(',').map(v => v.trim()).filter(Boolean),
      }),
      version: product.__v ?? 0,
      images,
      isActive: fields.get("isActive") === "on",
    };
    try {
      await adminApi(`/product${product._id ? `/${product._id}` : ""}`, {
        method: product._id ? "PATCH" : "POST",
        body,
      });
      await onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title={product._id ? "Chỉnh sửa sản phẩm" : "Thêm sản phẩm"}
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <form className="form-stack" onSubmit={save}>
        <label>
          Tên sản phẩm
          <input
            name="name"
            defaultValue={product.name || ""}
            required
            maxLength={200}
          />
        </label>
        <label>
          Danh mục
          <input
            name="category"
            defaultValue={product.category || ""}
            maxLength={100}
          />
        </label>
        <div className="admin-form-row">
          <label>
            Giá bán (VNĐ)
            <input
              name="price"
              type="number"
              min="0"
              step="1"
              defaultValue={product.price ?? ""}
              required
            />
          </label>

        </div>
        <label>
          Mô tả
          <textarea
            name="description"
            defaultValue={product.description || ""}
            rows={3}
          />
        </label>
        {legacy && !allocate && <fieldset className="form-stack">
          <legend>Kho chung của sản phẩm cũ</legend>
          <p className="muted">Số lượng có thể bán sau khi đã trừ các đơn giữ kho. Điền màu/kích cỡ thực tế để khách chọn.</p>
          <label>Tồn kho chung<input name="sharedStock" type="number" min="0" step="1" defaultValue={product.stock ?? 0} required /></label>
          <label>Kích cỡ — phân cách bằng dấu phẩy<input name="sharedSizes" defaultValue={product.sizes?.join(', ') || ''} maxLength={2000} /></label>
          <label>Màu sắc — phân cách bằng dấu phẩy<input name="sharedColors" defaultValue={product.colors?.join(', ') || ''} maxLength={4000} /></label>
        </fieldset>}
        {legacy && <label className="admin-check">
          <input type="checkbox" checked={allocate} onChange={e => setAllocate(e.target.checked)} />
          Chuyển kho chung ({product.stock ?? 0}) sang biến thể sau khi kiểm đếm. Cần xử lý các đơn đang giữ kho chung trước.
        </label>}
        {allocate && <fieldset className="form-stack">
          <legend>Biến thể và tồn kho</legend>
          <p className="muted">Nhập số lượng thực tế cho từng cặp màu/kích cỡ. Giữ biến thể cũ với tồn kho 0 khi ngừng bán.</p>
          {variants.map((variant, index) => (
            <div className="admin-form-row" key={index}>
              <label>Kích cỡ
                <input aria-label={`Kích cỡ ${index + 1}`} required maxLength={50} value={variant.size}
                  readOnly={index < (product.variants?.length || 0)}
                  onChange={e => setVariants(variants.map((v, i) => i === index ? { ...v, size: e.target.value } : v))} />
              </label>
              <label>Màu sắc
                <input aria-label={`Màu sắc ${index + 1}`} required maxLength={100} value={variant.color}
                  readOnly={index < (product.variants?.length || 0)}
                  onChange={e => setVariants(variants.map((v, i) => i === index ? { ...v, color: e.target.value } : v))} />
              </label>
              <label>Số lượng
                <input aria-label={`Tồn kho ${index + 1}`} required type="number" min="0" step="1" value={variant.stock}
                  onChange={e => setVariants(variants.map((v, i) => i === index ? { ...v, stock: e.target.value } : v))} />
              </label>
              {index >= (product.variants?.length || 0) && variants.length > 1 &&
                <button type="button" onClick={() => setVariants(variants.filter((_, i) => i !== index))}>Bỏ dòng</button>}
            </div>
          ))}
          <button type="button" className="text-button" onClick={() => setVariants([...variants, { size: '', color: '', stock: 0 }])}>Thêm biến thể</button>
        </fieldset>}
        <label>
          URL ảnh — mỗi dòng một URL
          <textarea
            name="images"
            defaultValue={product.images?.join("\n") || ""}
            rows={3}
            placeholder="Dán các đường dẫn ảnh sản phẩm"
          />
        </label>
        <label className="admin-check">
          <input
            name="isActive"
            type="checkbox"
            defaultChecked={product._id ? product.isActive === true : true}
          />
          Đang bán — hiển thị trên cửa hàng
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button className="button full-width" disabled={busy}>
          {busy ? "Đang lưu..." : "Lưu sản phẩm"}
          <Icon name="check" size={17} />
        </button>
      </form>
    </Modal>
  );
}
