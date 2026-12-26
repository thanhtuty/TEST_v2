# Giao di?n MODENA theo Figma

B?n ch?p code ph?n giao di?n. D? li?u s?n ph?m l? n?i dung m?u, ch?a n?i API.

## index.jsx

```jsx
import { NavLink } from "react-router";
import heroImage from "../../../assets/modena/hero.jpg";
import linenImage from "../../../assets/modena/linen-shirt.jpg";
import cottonImage from "../../../assets/modena/cotton-polo.jpg";
import trousersImage from "../../../assets/modena/wide-leg-trousers.jpg";
import jacketImage from "../../../assets/modena/oversized-jacket.jpg";
import "./LayoutDefault.scss";

// Nội dung mẫu từ Figma, chỉ phục vụ phần giao diện, chưa nối API.
const featuredProducts = [
  { name: "Áo sơ mi linen", price: "590.000đ", image: linenImage },
  { name: "Áo thun cotton", price: "320.000đ", image: cottonImage },
  { name: "Quần ống suông", price: "690.000đ", image: trousersImage },
  { name: "Áo khoác dáng rộng", price: "890.000đ", image: jacketImage },
];

function LayoutDefault() {
  return (
    <div className="layout-default">
      <div className="layout-default__announcement">
        MIỄN PHÍ GIAO HÀNG CHO ĐƠN TỪ 799.000đ
      </div>
      <header className="layout-default__header">
        <div className="layout-default__logo">MODENA.</div>
        <nav className="layout-default__menu" aria-label="Danh mục sản phẩm">
          <ul>
            <li>
              <NavLink to="/">Hàng mới</NavLink>
            </li>
            <li>
              <NavLink to="/">Nữ</NavLink>
            </li>
            <li>
              <NavLink to="/">Nam</NavLink>
            </li>
            <li>
              <NavLink to="/">Bộ sưu tập</NavLink>
            </li>
            <li>
              <NavLink to="/">Ưu đãi</NavLink>
            </li>
          </ul>
        </nav>

        <nav className="layout-default__info" aria-label="Tiện ích tài khoản">
          <ul>
            <li>
              <NavLink to="/">
                <span aria-hidden="true">⌕</span> Tìm kiếm
              </NavLink>
            </li>
            <li>
              <NavLink to="/">Tài khoản</NavLink>
            </li>
            <li>
              <NavLink to="/">Giỏ hàng</NavLink>
            </li>
          </ul>
        </nav>
      </header>
      <main className="layout-default__main">
        <section className="home-hero" aria-labelledby="home-title">
          <div className="home-hero__content">
            <p className="home-hero__eyebrow">BỘ SƯU TẬP MỚI 2026</p>
            <h1 id="home-title">
              Mặc đẹp mỗi ngày,<br />tự tin theo cách bạn.
            </h1>
            <p className="home-hero__description">
              Những thiết kế tinh giản dành cho nhịp sống hiện đại.
            </p>
            <a className="home-hero__cta" href="#featured-products">
              KHÁM PHÁ NGAY <span aria-hidden="true">→</span>
            </a>
          </div>
          <img
            className="home-hero__image"
            src={heroImage}
            alt="Bộ sưu tập thời trang MODENA trong khu vườn ngập nắng"
            width="430"
            height="333"
            fetchPriority="high"
          />
        </section>

        <section className="home-products" id="featured-products" aria-labelledby="products-title">
          <div className="home-products__heading">
            <h2 id="products-title">Thiết kế dành cho bạn</h2>
            <div className="home-products__categories">
              <span>Mới nhất</span>
              <span>Bán chạy</span>
              <span>Yêu thích</span>
            </div>
          </div>
          <div className="home-products__grid">
            {featuredProducts.map((product) => (
              <article className="product-card" key={product.name}>
                <img
                  className="product-card__image"
                  src={product.image}
                  alt={product.name}
                  width="270"
                  height="240"
                  decoding="async"
                />
                <h3>{product.name}</h3>
                <p className="product-card__price">{product.price}</p>
                <div className="product-card__swatches" aria-hidden="true">● ● ●</div>
              </article>
            ))}
          </div>
        </section>
      </main>
      <footer className="layout-default__footer"></footer>
    </div>
  );
}
export default LayoutDefault;

```

## LayoutDefault.scss

```scss
@font-face {
  font-family: "Inter";
  src: url("../../../assets/modena/inter-regular.ttf") format("truetype");
  font-style: normal;
  font-weight: 400;
  font-display: swap;
}

@font-face {
  font-family: "Inter";
  src: url("../../../assets/modena/inter-bold.ttf") format("truetype");
  font-style: normal;
  font-weight: 700;
  font-display: swap;
}

$primary-color: #f05467;
$text-color: #32292c;
$muted-color: #78817c;
$border-color: #e4e8e3;

body { margin: 0; }

.layout-default {
  --page-gutter: clamp(20px, 5.5556vw, 80px);
  min-height: 100vh;
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  background: #ffffff;
  color: $text-color;
  font-family: "Inter", Arial, sans-serif;
  line-height: 1.5;

  &, * { box-sizing: border-box; }
  :where(h1, h2, h3, p) { margin: 0; }

  a:focus-visible {
    outline: 2px solid #b52c4b;
    outline-offset: 4px;
    border-radius: 4px;
  }

  &__announcement {
    display: grid;
    place-items: center;
    min-height: 34px;
    padding: 8px 20px;
    background: $primary-color;
    color: #ffffff;
    text-align: center;
    font-size: 11px;
    font-weight: 700;
    line-height: 18px;
  }

  &__header {
    display: grid;
    grid-template-columns: 280px 1fr 360px;
    align-items: center;
    min-height: 69px;
    padding-inline: max(var(--page-gutter), calc((100% - 1280px) / 2));
    border-bottom: 1px solid $border-color;
  }

  &__logo { font-size: 25px; font-weight: 700; line-height: 1.2; }

  &__menu, &__info {
    min-width: 0;

    ul {
      display: flex;
      align-items: center;
      gap: 24px;
      margin: 0;
      padding: 0;
      list-style: none;
    }

    a {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-height: 44px;
      color: inherit;
      font-size: 14px;
      text-decoration: none;
      white-space: nowrap;
      transition: color 160ms ease;

      &:hover { color: #b52c4b; }
    }
  }

  &__menu ul { gap: 22px; }
  &__info ul { justify-content: flex-start; gap: 32px; }

  &__main {
    flex: 1;
    width: min(calc(100% - var(--page-gutter) * 2), 1280px);
    min-width: 0;
    margin-inline: auto;
    padding-block: 33px 60px;
  }

  &__footer:empty { display: none; }
}

.home-hero {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 430px;
  align-items: center;
  gap: 40px;
  min-height: 390px;
  padding: 28px 50px 28px 46px;
  border-radius: 12px;
  background: #ffe2df;

  &__eyebrow { color: $primary-color; font-size: 13px; font-weight: 700; }

  h1 {
    margin-top: 30px;
    font-size: 46px;
    font-weight: 700;
    line-height: 1.22;
  }

  &__description { margin-top: 20px; color: $muted-color; font-size: 16px; }

  &__cta {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    width: 210px;
    min-height: 48px;
    margin-top: 28px;
    padding: 12px 20px;
    border-radius: 7px;
    background: $primary-color;
    color: #ffffff;
    font-size: 14px;
    font-weight: 700;
    text-decoration: none;
    transition: background-color 160ms ease;

    &:hover { background: #d83f53; }
  }

  &__image {
    display: block;
    width: 100%;
    height: auto;
    aspect-ratio: 430 / 333;
    border-radius: 10px;
    object-fit: cover;
  }
}

.home-products {
  margin-top: 40px;
  scroll-margin-top: 24px;

  &__heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 24px;
    margin-bottom: 22px;
    padding-right: 240px;
  }

  h2 { font-size: 28px; font-weight: 700; line-height: 38px; }

  &__categories {
    display: flex;
    flex-wrap: wrap;
    gap: 24px;
    color: $muted-color;
    font-size: 14px;
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 45px;
    padding-right: 65px;
  }
}

.product-card {
  min-width: 0;

  &__image {
    display: block;
    width: 100%;
    height: auto;
    aspect-ratio: 270 / 240;
    border-radius: 8px;
    object-fit: cover;
  }

  h3 { margin-top: 12px; font-size: 16px; font-weight: 700; line-height: 24px; }
  &__price { margin-top: 4px; color: $primary-color; font-size: 14px; font-weight: 700; }
  &__swatches { margin-top: 5px; color: $muted-color; font-size: 12px; word-spacing: 4px; }
}

@media (max-width: 1200px) {
  .layout-default__header { grid-template-columns: 200px 1fr auto; gap: 20px; }
  .layout-default__info ul { gap: 20px; }
  .home-hero { grid-template-columns: minmax(0, 1fr) 38%; gap: 28px; padding: 32px; }
  .home-hero h1 { font-size: 38px; }
  .home-products__heading, .home-products__grid { padding-right: 0; }
  .home-products__grid { gap: 24px; }
}

@media (max-width: 960px) {
  .layout-default__header { grid-template-columns: auto 1fr; gap: 8px 24px; padding-block: 12px; }
  .layout-default__info ul { justify-content: flex-end; }
  .layout-default__menu { grid-column: 1 / -1; grid-row: 2; }
  .layout-default__menu ul { justify-content: center; }
  .home-hero h1 { font-size: 32px; }
  .home-products__grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 28px 24px; }
}

@media (max-width: 600px) {
  .layout-default__header { grid-template-columns: minmax(0, 1fr); gap: 4px; }
  .layout-default__logo { justify-self: center; }
  .layout-default__menu { overflow-x: auto; padding: 4px; }
  .layout-default__menu ul { justify-content: flex-start; }
  .layout-default__info ul { justify-content: center; flex-wrap: wrap; gap: 0 24px; }
  .layout-default__main { padding-block: 24px 40px; }
  .home-hero { grid-template-columns: minmax(0, 1fr); gap: 28px; padding: 28px 24px; }
  .home-hero h1 { margin-top: 20px; font-size: clamp(25px, 6.5vw, 36px); }
  .home-hero__description { font-size: 14px; }
  .home-hero__image { max-width: 430px; justify-self: center; }
  .home-products { margin-top: 32px; }
  .home-products__heading { align-items: flex-start; flex-direction: column; gap: 12px; margin-bottom: 20px; }
  .home-products h2 { font-size: 24px; line-height: 32px; }
  .home-products__grid { gap: 24px 16px; }
  .product-card h3 { font-size: 14px; line-height: 22px; }
}

@media (prefers-reduced-motion: reduce) {
  .layout-default a { transition: none; }
}

```
