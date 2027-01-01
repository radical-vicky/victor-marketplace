import * as FileSystem from "expo-file-system/legacy";
import type {
  Product,
  Provider,
  CreateProviderInput,
  CreateProductInput,
  MyListings,
} from "./marketplace";

type TokenGetter = () => Promise<string | null>;
const apiUrl = process.env.EXPO_PUBLIC_API_URL;

async function request<T>(path: string, token: string | null, init?: RequestInit): Promise<T> {
  if (!apiUrl) throw new Error("EXPO_PUBLIC_API_URL is not configured");

  const cleanToken = token?.replace(/^Bearer\s+/i, "").trim() || null;

  const response = await fetch(`${apiUrl.replace(/\/$/, "")}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(cleanToken ? { Authorization: `Bearer ${cleanToken}` } : {}),
      ...init?.headers,
    },
  });

  const text = await response.text();

  if (!response.ok) {
    let errMsg = `API request failed: ${response.status}`;
    if (text) {
      try {
        const j = JSON.parse(text);
        if (j?.error) errMsg = `${errMsg} — ${j.error}`;
      } catch {}
    }
    if (response.status === 401) {
      errMsg =
        "Your session has expired. Please sign out and sign in again, then retry.";
    }
    throw new Error(errMsg);
  }

  if (!text || text.trim() === "") {
    return null as T;
  }

  try {
    return JSON.parse(text) as T;
  } catch (e) {
    throw new Error(`Invalid JSON from server: ${text.slice(0, 80)}`);
  }
}

/**
 * Waits for Clerk to provide a valid session token.
 * Retries aggressively because the native and JS SDKs can briefly
 * disagree on the active client right after sign-in [citation:4][citation:11].
 */
async function waitForToken(getToken: TokenGetter): Promise<string> {
  let lastError: unknown = null;

  for (let i = 0; i < 8; i++) {
    try {
      const t = await getToken();
      if (t && t.trim().length > 0) {
        return t;
      }
    } catch (e) {
      lastError = e;
      // "No session was found with id sess_..." — retry after a short delay
      const msg = e instanceof Error ? e.message : String(e);
      if (!msg.includes("session") && !msg.includes("sess_")) {
        throw e;
      }
    }
    await new Promise((r) => setTimeout(r, 250 * (i + 1)));
  }

  if (lastError) {
    const msg = lastError instanceof Error ? lastError.message : String(lastError);
    if (msg.includes("session") || msg.includes("sess_")) {
      throw new Error(
        "Your sign-in session is still syncing. Please wait a moment and try again.",
      );
    }
    throw lastError;
  }

  throw new Error("Not signed in. Please sign in again to continue.");
}

async function authedRequest<T>(
  getToken: TokenGetter,
  path: string,
  init?: RequestInit,
): Promise<T> {
  const token = await waitForToken(getToken);
  return request<T>(path, token, init);
}

type Profile = {
  clerk_user_id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  avatar_url: string | null;
};

export const marketplaceApi = {
  providers: async (getToken: TokenGetter) =>
    authedRequest<Provider[]>(getToken, "/api/providers"),

  products: async (getToken: TokenGetter) =>
    authedRequest<Product[]>(getToken, "/api/products"),

  providerById: async (getToken: TokenGetter, id: string) =>
    authedRequest<Provider>(getToken, `/api/providers/${id}`),

  productById: async (getToken: TokenGetter, id: string) =>
    authedRequest<Product>(getToken, `/api/products/${id}`),

  createBooking: async (
    getToken: TokenGetter,
    payload: { providerId?: string; slot?: string; phone: string },
  ) =>
    authedRequest(getToken, "/api/bookings", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  createPayment: async (
    getToken: TokenGetter,
    payload: { phone: string; amount: number; productId?: string; bookingId?: string },
  ) =>
    authedRequest(getToken, "/api/payments/mpesa/stkpush", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  paymentStatus: async (getToken: TokenGetter, checkoutRequestId: string) =>
    authedRequest<{ status: string }>(
      getToken,
      `/api/me/payment-status?checkoutRequestId=${encodeURIComponent(checkoutRequestId)}`,
    ),

  cancelPayment: async (getToken: TokenGetter, checkoutRequestId: string) =>
    authedRequest<{ ok: boolean }>(getToken, "/api/payments/mpesa/cancel", {
      method: "POST",
      body: JSON.stringify({ checkoutRequestId }),
    }),

  myListings: async (getToken: TokenGetter) =>
    authedRequest<MyListings>(getToken, "/api/me/listings"),

  createProvider: async (getToken: TokenGetter, payload: CreateProviderInput) =>
    authedRequest<Provider>(getToken, "/api/providers", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  createProduct: async (getToken: TokenGetter, payload: CreateProductInput) =>
    authedRequest<Product>(getToken, "/api/products", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateProvider: async (
    getToken: TokenGetter,
    id: string,
    payload: Partial<CreateProviderInput>,
  ) =>
    authedRequest<Provider>(getToken, `/api/providers/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  updateProduct: async (
    getToken: TokenGetter,
    id: string,
    payload: Partial<CreateProductInput> & { in_stock?: boolean; stock_count?: number },
  ) =>
    authedRequest<Product>(getToken, `/api/products/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  deleteProvider: async (getToken: TokenGetter, id: string) =>
    authedRequest<void>(getToken, `/api/providers/${id}`, { method: "DELETE" }),

  deleteProduct: async (getToken: TokenGetter, id: string) =>
    authedRequest<void>(getToken, `/api/products/${id}`, { method: "DELETE" }),

  getProfile: async (getToken: TokenGetter) =>
    authedRequest<Profile>(getToken, "/api/me/profile"),

  updateProfile: async (
    getToken: TokenGetter,
    payload: { name?: string; email?: string; phone?: string; avatar_url?: string },
  ) =>
    authedRequest<Profile>(getToken, "/api/me/profile", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  providerBookings: async (getToken: TokenGetter, providerId: string) =>
    authedRequest<any[]>(getToken, `/api/providers/${providerId}/bookings`),

  updateBookingStatus: async (
    getToken: TokenGetter,
    id: string,
    status: "pending" | "confirmed" | "completed" | "cancelled",
  ) =>
    authedRequest<{ id: string; status: string }>(getToken, `/api/bookings/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),

  confirmBooking: async (getToken: TokenGetter, id: string) =>
    authedRequest<{ id: string; status: string }>(getToken, `/api/bookings/${id}/confirm`, {
      method: "POST",
    }),

  productOrders: async (getToken: TokenGetter, productId: string) =>
    authedRequest<any[]>(getToken, `/api/products/${productId}/orders`),

  updateOrderStatus: async (
    getToken: TokenGetter,
    id: string,
    status: "pending" | "paid" | "delivered" | "cancelled",
  ) =>
    authedRequest<{ id: string; status: string }>(getToken, `/api/orders/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),

  myBookings: async (getToken: TokenGetter) =>
    authedRequest<any[]>(getToken, "/api/me/bookings"),

  myOrders: async (getToken: TokenGetter) =>
    authedRequest<any[]>(getToken, "/api/me/orders"),

  mySales: async (getToken: TokenGetter) =>
    authedRequest<{ bookings: any[]; orders: any[] }>(getToken, "/api/me/sales"),

  notifications: async (getToken: TokenGetter) =>
    authedRequest<{ notifications: any[]; unreadCount: number }>(
      getToken,
      "/api/me/notifications",
    ),

  markNotificationRead: async (getToken: TokenGetter, id: string) =>
    authedRequest<{ id: string; read: boolean }>(getToken, `/api/notifications/${id}/read`, {
      method: "PATCH",
    }),

  markAllNotificationsRead: async (getToken: TokenGetter) =>
    authedRequest<{ ok: boolean }>(getToken, "/api/me/notifications/read-all", {
      method: "PATCH",
    }),

  deleteNotification: async (getToken: TokenGetter, id: string) =>
    authedRequest<void>(getToken, `/api/notifications/${id}`, { method: "DELETE" }),

  savedProducts: async (getToken: TokenGetter) =>
    authedRequest<any[]>(getToken, "/api/me/saved-products"),

  saveProduct: async (getToken: TokenGetter, productId: string) =>
    authedRequest<{ ok: boolean }>(getToken, "/api/me/saved-products", {
      method: "POST",
      body: JSON.stringify({ productId }),
    }),

  unsaveProduct: async (getToken: TokenGetter, productId: string) =>
    authedRequest<void>(getToken, `/api/me/saved-products/${productId}`, {
      method: "DELETE",
    }),

  isProductSaved: async (getToken: TokenGetter, productId: string) =>
    authedRequest<{ saved: boolean }>(getToken, `/api/me/saved-products/${productId}`),

  savedProviders: async (getToken: TokenGetter) =>
    authedRequest<any[]>(getToken, "/api/me/saved-providers"),

  saveProvider: async (getToken: TokenGetter, providerId: string) =>
    authedRequest<{ ok: boolean }>(getToken, "/api/me/saved-providers", {
      method: "POST",
      body: JSON.stringify({ providerId }),
    }),

  unsaveProvider: async (getToken: TokenGetter, providerId: string) =>
    authedRequest<void>(getToken, `/api/me/saved-providers/${providerId}`, {
      method: "DELETE",
    }),

  isProviderSaved: async (getToken: TokenGetter, providerId: string) =>
    authedRequest<{ saved: boolean }>(getToken, `/api/me/saved-providers/${providerId}`),

  adminOwed: async (getToken: TokenGetter) =>
    authedRequest<any[]>(getToken, "/api/admin/owed"),

  adminPayout: async (
    getToken: TokenGetter,
    payload: { ownerId: string; amount: number; phone: string },
  ) =>
    authedRequest<any>(getToken, "/api/admin/payouts", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  uploadImage: async (
    getToken: TokenGetter,
    localUri: string,
    folder: "providers" | "products" | "avatars",
  ) => {
    const token = await waitForToken(getToken);
    if (!apiUrl) throw new Error("EXPO_PUBLIC_API_URL is not configured");

    const cleanToken = token.replace(/^Bearer\s+/i, "").trim();

    const sig = await request<{
      timestamp: number;
      folder: string;
      signature: string;
      apiKey: string;
      cloudName: string;
    }>("/api/uploads/signature", cleanToken, {
      method: "POST",
      body: JSON.stringify({ folder: `victor/${folder}` }),
    });

    const response = await FileSystem.uploadAsync(
      `https://api.cloudinary.com/v1_1/${sig.cloudName}/image/upload`,
      localUri,
      {
        httpMethod: "POST",
        uploadType: FileSystem.FileSystemUploadType.MULTIPART,
        fieldName: "file",
        mimeType: "image/jpeg",
        parameters: {
          api_key: sig.apiKey,
          timestamp: String(sig.timestamp),
          signature: sig.signature,
          folder: sig.folder,
        },
      },
    );

    if (response.status < 200 || response.status >= 300) {
      throw new Error(`Cloudinary upload failed: ${response.status}`);
    }
    const json = JSON.parse(response.body) as { secure_url?: string };
    if (!json.secure_url) throw new Error("Cloudinary did not return a URL");
    return { url: json.secure_url };
  },
};