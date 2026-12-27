import { useEffect, useMemo, useState } from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router";
import { useShop } from "../context/ShopContext";
import { api, money } from "../lib/api";
import { Icon, ProductImage, State } from "../components/UI";
import heroImage from "../assets/modena/hero.jpg";

function ProductCard({ product }) {
  const { favorites, toggleFavorite } = useShop();
  const liked = favorites.includes(product._id);
  return (
    <article className="product-card">
      <div className="product-card-visual">
        <Link to={`/san-pham/${product._id}`} tabIndex={-1} aria-hidden="true">
          <ProductImage src={product.images?.[0]} alt={product.name} />
        </Link>
        {product.stock === 0 && (
          <span className="product-tag">Tạm hết hàng</span>
        )}
        <button
          className={`favorite-button ${liked ? "is-liked" : ""}`}
          onClick={() => toggleFavorite(product._id)}
          aria-label={`${liked ? "Bỏ yêu thích" : "Yêu thích"} ${product.name}`}
          aria-pressed={liked}
        >
          <Icon name="heart" size={18} fill={liked ? "currentColor" : "none"} />
        </button>
        <Link className="quick-view" to={`/san-pham/${product._id}`}>
          Khám phá thiết kế <Icon name="arrow" size={17} />
        </Link>
      </div>
      <div className="product-card-meta">
        <span>{product.category || "MODENA"}</span>
        {product.colors?.length > 0 && (
          <span>{product.colors.length} màu sắc</span>
        )}
      </div>
      <Link to={`/san-pham/${product._id}`} className="product-name">
        {product.name}
      </Link>
      <p className="product-price">{money(product.price)}</p>
    </article>
  );
}

export function ProductGrid({ products, loading, error, retry }) {
  if (loading)
    return (
      <div
        className="product-grid"
        aria-label="Đang tải sản phẩm"
        aria-busy="true"
      >
        {Array.from({ length: 4 }, (_, i) => (
          <div className="skeleton-card" key={i}>
            <div />
            <span />
            <span />
          </div>
        ))}
      </div>
    );
  if (error)
    return (
      <State
        title="Chưa thể tải sản phẩm"
        action={
          <button className="button" onClick={retry}>
            Thử lại <Icon name="arrow" size={17} />
          </button>
        }
      >
        {error}
      </State>
    );
  if (!products.length)
    return (
      <State title="Chưa có thiết kế phù hợp">
        Thử tìm kiếm khác hoặc quay lại khám phá những sản phẩm mới.
      </State>
    );
  return (
    <div className="product-grid">
      {products.map((product) => (
        <ProductCard key={product._id} product={product} />
      ))}
    </div>
  );
}

export function Home() {
  const { products, loading, error, loadProducts } = useShop();
  const [category, setCategory] = useState("");
  const categories = [
    ...new Set(products.map((p) => p.category).filter(Boolean)),
  ];
  const featured = useMemo(
    () =>
      [...products]
        .filter((p) => !category || p.category === category)
        .sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0))
        .slice(0, 8),
    [products, category],
  );
  return (
    <>
      <section className="hero page-width">
        <div className="hero-copy">
          <span className="eyebrow">
            <i /> EVERYDAY, YOUR WAY
          </span>
          <h1>
            Mặc đẹp mỗi ngày.
            <br />
            Tự tin <em>là bạn.</em>
          </h1>
          <p>
            Một chút tinh giản. Một chút khác biệt.
            <br />
            Tìm những thiết kế đồng điệu với chính bạn.
          </p>
          <Link className="button" to="/san-pham">
            Khám phá ngay <Icon name="arrow" size={19} />
          </Link>
          <div className="hero-bottom">
            <span>THE MODENA EDIT</span>
            <span>01 — EVERYDAY ESSENTIALS</span>
          </div>
        </div>
        <div className="hero-photo">
          <img
            src={heroImage}
            alt="Cảm hứng phong cách tinh giản MODENA trong khu vườn ngập nắng"
            fetchPriority="high"
          />
          <div className="hero-photo-label">
            <span>EFFORTLESSLY YOU.</span>
            <Link to="/san-pham" aria-label="Khám phá bộ sưu tập">
              <Icon name="arrow" />
            </Link>
          </div>
          <div className="hero-stamp">
            M<span>YOUR STYLE, YOUR STORY</span>
          </div>
        </div>
      </section>
      <div className="brand-strip page-width">
        <span>THIẾT KẾ TINH GIẢN</span>
        <span className="star">✳</span>
        <span>CÁ TÍNH RIÊNG BẠN</span>
        <span className="star">✳</span>
        <span>CẢM HỨNG MỖI NGÀY</span>
        <span className="star">✳</span>
        <span>MADE FOR YOUR EVERYDAY</span>
      </div>
      <section className="products-section page-width" id="products">
        <div className="section-heading">
          <div>
            <span className="eyebrow">CURATED FOR YOU</span>
            <h2>
              Thiết kế dành cho bạn<span>.</span>
            </h2>
          </div>
          <Link to="/san-pham" className="text-button">
            Xem tất cả <Icon name="arrow" size={18} />
          </Link>
        </div>
        <div className="category-tabs">
          <button
            className={!category ? "active" : ""}
            onClick={() => setCategory("")}
          >
            Tất cả thiết kế
          </button>
          {categories.map((item) => (
            <button
              key={item}
              className={category === item ? "active" : ""}
              onClick={() => setCategory(item)}
            >
              {item}
            </button>
          ))}
        </div>
        <ProductGrid
          products={featured}
          loading={loading}
          error={error}
          retry={loadProducts}
        />
      </section>
      <section className="story-section page-width" id="our-story">
        <div className="story-art">
          <span>
            less,
            <br />
            <em>but better.</em>
          </span>
          <div className="story-orbit">MODENA · EVERYDAY ESSENTIALS ·</div>
        </div>
        <div className="story-copy">
          <span className="eyebrow">THE MODENA PHILOSOPHY</span>
          <h2>
            Không cần cầu kỳ.
            <br />
            Chỉ cần đúng với bạn.
          </h2>
          <p>
            Chúng mình tin rằng phong cách không nằm ở việc có thật nhiều, mà ở
            những lựa chọn thể hiện được chính bạn. Tinh giản trong cách mặc, tự
            do trong cách sống.
          </p>
          <Link to="/san-pham" className="text-button">
            Khám phá phong cách MODENA <Icon name="arrow" size={18} />
          </Link>
        </div>
      </section>
      <section className="values page-width">
        <div>
          <Icon name="leaf" size={28} />
          <h3>Tinh giản & linh hoạt</h3>
          <p>Thêm cảm hứng cho tủ đồ mỗi ngày.</p>
        </div>
        <div>
          <Icon name="bag" size={28} />
          <h3>Chọn theo cách bạn</h3>
          <p>Khám phá màu sắc, kích cỡ và thiết kế.</p>
        </div>
        <div>
          <Icon name="box" size={28} />
          <h3>Theo dõi dễ dàng</h3>
          <p>Quản lý giỏ hàng và đơn mua tại một nơi.</p>
        </div>
        <div>
          <Icon name="lock" size={28} />
          <h3>Mua sắm an tâm</h3>
          <p>Thanh toán khi nhận hàng với COD.</p>
        </div>
      </section>
    </>
  );
}

export function Catalog({ favoritesOnly = false }) {
  const { favorites } = useShop();
  const [params, setParams] = useSearchParams();
  const [result, setResult] = useState({ product: [], pagination: { page: 1, pages: 1, total: 0 }, categories: [], catalogTotal: 0 });
  const [loading, setLoading] = useState(true), [error, setError] = useState(''), [revision, setRevision] = useState(0);
  const queryString = params.toString();
  const q = params.get('q') || '', category = params.get('category') || '', sort = params.get('sort') || 'newest', stock = params.get('stock') === 'true';
  const favoriteIds = favoritesOnly ? favorites.slice(0, 100).join(',') : '';
  const loadProducts = () => setRevision(v => v + 1);
  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams(queryString);
    query.set('page', query.get('page') || '1'); query.set('limit', '12');
    if (favoritesOnly) query.set('ids', favoriteIds);
    // Synchronize loading state with the new abortable HTTP request.
    // eslint-disable-next-line react/set-state-in-effect
    setLoading(true); setError('');
    api('/product?' + query.toString(), { signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setResult(data); })
      .catch(err => { if (!controller.signal.aborted) setError(err.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [queryString, favoritesOnly, favoriteIds, revision]);
  function update(key, value) {
    setParams(previous => {
      const next = new URLSearchParams(previous);
      if (value) next.set(key, value); else next.delete(key);
      next.delete('page'); return next;
    });
  }
  const filtered = result.product || [];
  const pagination = result.pagination || { page: 1, pages: 1, total: filtered.length };
  const page = pagination.page;
  const categories = (result.categories || []).map(c => c.name);
  return (
    <div className="page-width catalog-page">
      <div className="breadcrumb">
        <Link to="/">Trang chủ</Link>
        <span>/</span>
        <span>{favoritesOnly ? "Yêu thích" : "Sản phẩm"}</span>
      </div>
      <div className="page-heading">
        <span className="eyebrow">
          {favoritesOnly ? "SAVED BY YOU" : "THE EVERYDAY WARDROBE"}
        </span>
        <h1>
          {favoritesOnly
            ? "Những thiết kế bạn yêu."
            : "Tìm phong cách của bạn."}
        </h1>
        <p>
          {favoritesOnly
            ? "Một góc nhỏ dành cho những lựa chọn khiến bạn rung động. Lưu trên trình duyệt này."
            : "Những lựa chọn tinh giản, dành cho mọi khoảnh khắc trong ngày."}
        </p>
      </div>
      <div className="catalog-layout">
        <aside className="filters">
          <h3>
            Bộ lọc <Icon name="search" size={17} />
          </h3>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              update("q", new FormData(e.currentTarget).get("q"));
            }}
            className="catalog-search"
          >
            <input
              aria-label="Tìm sản phẩm"
              placeholder="Tên sản phẩm..."
              name="q"
              key={q}
              defaultValue={q}
            />
            <button className="icon-button" aria-label="Tìm kiếm">
              <Icon name="search" size={18} />
            </button>
          </form>
          <h4>Danh mục</h4>
          <button
            className={`filter-category ${!category ? "active" : ""}`}
            onClick={() => update("category", "")}
          >
            Tất cả sản phẩm <span>{result.catalogTotal || 0}</span>
          </button>
          {categories.map((item) => (
            <button
              className={`filter-category ${category === item ? "active" : ""}`}
              key={item}
              onClick={() => update("category", item)}
            >
              {item}
              <span>{result.categories?.find(c => c.name === item)?.count || 0}</span>
            </button>
          ))}
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={stock}
              onChange={(e) => update("stock", e.target.checked ? "true" : "")}
            />
            Chỉ còn hàng
          </label>
          <button
            className="text-button"
            onClick={() => {
              setParams({});
            }}
          >
            Xóa bộ lọc <Icon name="close" size={14} />
          </button>
        </aside>
        <section className="catalog-results">
          <div className="results-toolbar">
            <span>
              {loading ? "Đang tải..." : `${pagination.total} thiết kế`}
              {q && ` cho “${q}”`}
            </span>
            <label>
              Sắp xếp{" "}
              <select
                value={sort}
                onChange={(e) => update("sort", e.target.value)}
                aria-label="Sắp xếp sản phẩm"
              >
                <option value="newest">Cập nhật mới nhất</option>
                <option value="price-asc">Giá: thấp đến cao</option>
                <option value="price-desc">Giá: cao đến thấp</option>
                <option value="name">Tên: A – Z</option>
              </select>
            </label>
          </div>
          <ProductGrid
            products={filtered}
            loading={loading}
            error={error}
            retry={loadProducts}
          />
          {pagination.pages > 1 && (
            <nav className="pagination" aria-label="Phân trang">
              {[...new Set([1, ...Array.from({ length: 5 }, (_, i) => page - 2 + i), pagination.pages])]
                .filter(number => number >= 1 && number <= pagination.pages).sort((a, b) => a - b).map(number => (
                  <button
                    className={page === number ? "active" : ""}
                    key={number}
                    aria-current={page === number ? "page" : undefined}
                    onClick={() =>
                      setParams((previous) => {
                        const next = new URLSearchParams(previous);
                        next.set("page", String(number));
                        return next;
                      })
                    }
                  >
                    {number}
                  </button>
                ))}
            </nav>
          )}
        </section>
      </div>
    </div>
  );
}

export function ProductDetail() {
  const { id } = useParams();
  return <ProductDetailContent key={id} id={id} />;
}
function ProductDetailContent({ id }) {
  const { products, user, addItem, favorites, toggleFavorite } = useShop();
  const [product, setProduct] = useState(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [size, setSize] = useState(""),
    [color, setColor] = useState(""),
    [quantity, setQuantity] = useState(1),
    [image, setImage] = useState(0),
    [busy, setBusy] = useState(false),
    [actionError, setActionError] = useState("");
  const navigate = useNavigate(),
    location = useLocation();
  useEffect(() => {
    const controller = new AbortController();
    api(`/product/${id}`, { signal: controller.signal })
      .then((data) => {
        setProduct(data.product);
        setSize(data.product.sizes?.[0] || "");
        setColor(data.product.colors?.[0] || "");
      })
      .catch((err) => {
        if (err.name !== "AbortError") setError(err.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [id]);
  if (loading)
    return (
      <div className="page-width">
        <State title="Đang tải thiết kế..." />
      </div>
    );
  if (error || !product)
    return (
      <State
        title="Không thể mở thiết kế này"
        action={
          <Link className="button" to="/san-pham">
            Về danh sách sản phẩm
          </Link>
        }
      >
        {error}
      </State>
    );
  async function add() {
    if (!user) {
      navigate("/dang-nhap", { state: { from: location.pathname } });
      return;
    }
    setBusy(true);
    setActionError("");
    try {
      await addItem(product, size, color, quantity);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(false);
    }
  }
  const sharedInventory = !product.variants?.length;
  const variantStock = sharedInventory ? product.stock : product.variants.find(v => v.size === size && v.color === color)?.stock ?? 0;
  const available = Number.isSafeInteger(variantStock) && variantStock > 0;
  const canBuy = available && size && color && quantity <= variantStock && Number.isFinite(product.price);
  return (
    <div className="page-width detail-page">
      <div className="breadcrumb">
        <Link to="/">Trang chủ</Link>
        <span>/</span>
        <Link to="/san-pham">Sản phẩm</Link>
        <span>/</span>
        <span>{product.name}</span>
      </div>
      <div className="product-detail">
        <div className="product-gallery">
          <ProductImage src={product.images?.[image]} alt={product.name} />
          {product.images?.length > 1 && (
            <div className="image-thumbnails">
              {product.images.map((src, index) => (
                <button
                  className={image === index ? "active" : ""}
                  key={`${src}-${index}`}
                  onClick={() => setImage(index)}
                  aria-label={`Xem ảnh ${index + 1}`}
                >
                  <ProductImage
                    src={src}
                    alt={`${product.name} - ảnh ${index + 1}`}
                  />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="detail-info">
          <span className="eyebrow">
            {product.category || "MODENA ESSENTIALS"}
          </span>
          <h1>{product.name}</h1>
          <p className="detail-price">{money(product.price)}</p>
          <p className={`stock-label ${available ? "" : "out"}`}>
            <i />
            {available ? sharedInventory ? `Còn ${variantStock} sản phẩm (kho chung)` : `Còn ${variantStock} sản phẩm cho lựa chọn này` : "Lựa chọn này hiện chưa có hàng"}
          </p>
          <p className="product-description">
            {product.description ||
              "Khám phá các lựa chọn màu sắc và kích cỡ bên dưới."}
          </p>
          <fieldset className="variant-group">
            <legend>
              Màu sắc <span>{color}</span>
            </legend>
            <div>
              {product.colors?.map((item) => (
                <button
                  type="button"
                  key={item}
                  className={color === item ? "active" : ""}
                  onClick={() => { setColor(item); setQuantity(1); }}
                  aria-pressed={color === item}
                >
                  {item}
                </button>
              ))}
            </div>
            {!product.colors?.length && (
              <p className="muted">Chưa có lựa chọn màu sắc.</p>
            )}
          </fieldset>
          <fieldset className="variant-group">
            <legend>Kích cỡ</legend>
            <div>
              {product.sizes?.map((item) => (
                <button
                  type="button"
                  key={item}
                  className={size === item ? "active" : ""}
                  onClick={() => { setSize(item); setQuantity(1); }}
                  aria-pressed={size === item}
                >
                  {item}
                </button>
              ))}
            </div>
            {!product.sizes?.length && (
              <p className="muted">Chưa có lựa chọn kích cỡ.</p>
            )}
          </fieldset>
          <div className="purchase-row">
            <div className="quantity-control">
              <button
                aria-label="Giảm số lượng"
                disabled={quantity <= 1}
                onClick={() => setQuantity(quantity - 1)}
              >
                <Icon name="minus" size={16} />
              </button>
              <span>{quantity}</span>
              <button
                aria-label="Tăng số lượng"
                disabled={!available || quantity >= variantStock}
                onClick={() => setQuantity(quantity + 1)}
              >
                <Icon name="plus" size={16} />
              </button>
            </div>
            <button className="button" disabled={busy || !canBuy} onClick={add}>
              <Icon name="bag" size={18} />
              {busy ? "Đang thêm..." : "Thêm vào giỏ"}
            </button>
            <button
              className={`icon-button favorite-detail ${favorites.includes(id) ? "is-liked" : ""}`}
              aria-label="Yêu thích thiết kế"
              aria-pressed={favorites.includes(id)}
              onClick={() => toggleFavorite(id)}
            >
              <Icon
                name="heart"
                fill={favorites.includes(id) ? "currentColor" : "none"}
              />
            </button>
          </div>
          {actionError && (
            <p className="form-error" role="alert">
              {actionError}
            </p>
          )}
          <Link className="text-button" to="/gio-hang">
            Xem giỏ hàng <Icon name="arrow" size={16} />
          </Link>
          <div className="detail-perks">
            <span>
              <Icon name="lock" size={17} />
              Thanh toán khi nhận hàng
            </span>
            <span>
              <Icon name="box" size={17} />
              Theo dõi đơn hàng trong tài khoản
            </span>
          </div>
        </div>
      </div>
      <section className="products-section">
        <div className="section-heading">
          <div>
            <span className="eyebrow">YOU MAY ALSO LIKE</span>
            <h2>Thêm một chút cảm hứng.</h2>
          </div>
        </div>
        <ProductGrid
          products={products
            .filter(
              (p) =>
                p._id !== id &&
                (!product.category || p.category === product.category),
            )
            .slice(0, 4)}
        />
      </section>
    </div>
  );
}
