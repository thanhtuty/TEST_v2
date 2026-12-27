import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { api, setToken } from "../lib/api";
const ShopContext = createContext(null);
// The context hook is intentionally colocated with its provider.
// eslint-disable-next-line react/only-export-components
export const useShop = () => useContext(ShopContext);
export function ShopProvider({ children }) {
  const [products, setProducts] = useState([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  const [user, setUser] = useState(null),
    [authLoading, setAuthLoading] = useState(
      () => !!sessionStorage.getItem("modena.token"),
    );
  const [cart, setCart] = useState(null),
    [summary, setSummary] = useState(null),
    [notice, setNotice] = useState("");
  const [favorites, setFavorites] = useState(() => {
    try {
      const value = JSON.parse(
        localStorage.getItem("modena.favorites") || "[]",
      );
      return Array.isArray(value) ? value : [];
    } catch {
      return [];
    }
  });
  const notify = useCallback((message) => setNotice(message), []);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 5000);
    return () => clearTimeout(timer);
  }, [notice]);
  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await api("/product?page=1&limit=24&sort=newest");
      setProducts(Array.isArray(data.product) ? data.product : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);
  const loadCart = useCallback(async () => {
    try {
      const data = await api("/cart");
      setCart(data.cart);
      setSummary(data.summary);
      return data.cart;
    } catch (err) {
      if (err.status === 404) {
        setCart(null);
        setSummary(null);
        return null;
      }
      throw err;
    }
  }, []);
  // Initial request synchronizes the storefront with the existing backend.
  useEffect(() => {
    // eslint-disable-next-line react/set-state-in-effect
    loadProducts();
  }, [loadProducts]);
  useEffect(() => {
    let active = true;
    const expire = () => {
      setToken("");
      setUser(null);
      setCart(null);
      setSummary(null);
      notify("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
    };
    window.addEventListener("modena:expired", expire);
    if (sessionStorage.getItem("modena.token")) {
      api("/user/profile")
        .then((data) => {
          if (active) {
            setUser(data.user);
            loadCart().catch((err) => notify(err.message));
          }
        })
        .catch((err) => {
          if (active) notify(err.message);
        })
        .finally(() => {
          if (active) setAuthLoading(false);
        });
    }
    return () => {
      active = false;
      window.removeEventListener("modena:expired", expire);
    };
  }, [loadCart, notify]);
  async function login(body) {
    const data = await api("/auth/login", { method: "POST", body });
    setToken(data.token);
    setUser(data.user);
    await loadCart().catch((err) => notify(err.message));
  }
  function clearSession() {
    if (user) sessionStorage.removeItem(`modena.checkout.${user.id || user._id}`);
    setToken("");
    setUser(null);
    setCart(null);
    setSummary(null);
  }
  async function logout() {
    await api("/auth/logout", { method: "POST" });
    clearSession();
    notify("Bạn đã đăng xuất.");
  }
  async function addItem(product, size, color, quantity) {
    let current = cart;
    if (!current) {
      const data = await api("/cart", { method: "POST", body: {} });
      current = data.cart;
    }
    await api(`/cart/${current._id}/items`, {
      method: "POST",
      body: { productId: product._id, size, color, quantity },
    });
    await loadCart();
    notify("Đã thêm vào giỏ hàng của bạn.");
  }
  function toggleFavorite(id) {
    setFavorites((previous) => {
      const next = previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id];
      localStorage.setItem("modena.favorites", JSON.stringify(next));
      return next;
    });
  }
  return (
    <ShopContext.Provider
      value={{
        products,
        loading,
        error,
        loadProducts,
        user,
        setUser,
        authLoading,
        login,
        logout,
        clearSession,
        cart,
        summary,
        loadCart,
        addItem,
        notice,
        notify,
        favorites,
        toggleFavorite,
      }}
    >
      {children}
    </ShopContext.Provider>
  );
}
