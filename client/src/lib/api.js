const baseURL = (import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");
let token = sessionStorage.getItem("modena.token") || "";
export function setToken(value) {
  token = value || "";
  if (token) sessionStorage.setItem("modena.token", token);
  else sessionStorage.removeItem("modena.token");
}
export async function api(
  path,
  {
    method = "GET",
    body,
    signal,
    authToken = token,
    authScope = "customer",
    idempotencyKey,
  } = {},
) {
  let response;
  try {
    response = await fetch(`${baseURL}${path}`, {
      method,
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(20000)])
        : AbortSignal.timeout(20000),
      headers: {
        ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new Error("Chưa kết nối được cửa hàng. Vui lòng thử lại sau.");
  }
  const data = await response.json().catch(() => {
    throw new Error("Cửa hàng chưa phản hồi đúng. Vui lòng thử lại sau.");
  });
  if (!response.ok) {
    if (response.status === 401 && authToken)
      window.dispatchEvent(
        new Event(
          authScope === "admin" ? "modena:admin-expired" : "modena:expired",
        ),
      );
    const error = new Error(
      data.message || "Không thể xử lý yêu cầu. Vui lòng thử lại.",
    );
    error.status = response.status;
    throw error;
  }
  return data;
}
export function adminApi(path, options = {}) {
  return api(`/admin${path}`, {
    ...options,
    authToken: sessionStorage.getItem("modena.adminToken") || "",
    authScope: "admin",
  });
}
export const money = (value) =>
  Number.isFinite(value)
    ? new Intl.NumberFormat("vi-VN", {
        style: "currency",
        currency: "VND",
      }).format(value)
    : "Chưa có giá";
export const orderStatus = {
  pending: "Chờ xác nhận",
  confirmed: "Đã xác nhận",
  shipping: "Đang giao hàng",
  completed: "Hoàn tất",
  cancelled: "Đã hủy",
};
