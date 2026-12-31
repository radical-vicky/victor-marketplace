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
  const response = await fetch(`${apiUrl.replace(/\/$/, "")}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
  });

  // Read text first — some routes (204, empty, HTML error) don't return JSON.
  const text = await response.text();

  if (!response.ok) {
    // Try to surface the server's error message if the body is JSON
    let errMsg = `API request failed: ${response.status}`;
    if (text) {
      try {
        const j = JSON.parse(text);
        if (j?.error) errMsg = `${errMsg} — ${j.error}`;
      } catch {
        // body is not JSON — leave the status-only message
      }
    }
    throw new Error(errMsg);
  }

  // 204 No Content / empty body → return null (typed as T)
  if (!text || text.trim() === "") {
    return null as T;
  }

  try {
    return JSON.parse(text) as T;
  } catch (e) {
    throw new Error(`Invalid JSON from server: ${text.slice(0, 80)}`);
  }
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
    request<Provider[]>("/api/providers", await getToken()),

  products: async (getToken: TokenGetter) =>
    request<Product[]>("/api/products", await getToken()),

  providerById: async (getToken: TokenGetter, id: string) =>
    request<Provider>(`/api/providers/${id}`, await getToken()),

  productById: async (getToken: TokenGetter, id: string) =>
    request<Product>(`/api/products/${id}`, await getToken()),

  createBooking: async (
    getToken: TokenGetter,
    payload: { providerId?: string; slot?: string; phone: string },
  ) =>
    request("/api/bookings", await getToken(), {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  createPayment: async (
    getToken: TokenGetter,
    payload: { phone: string; amount: number; productId?: string; bookingId?: string },
  ) =>
    request("/api/payments/mpesa/stkpush", await getToken(), {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  myListings: async (getToken: TokenGetter) =>
    request<MyListings>("/api/me/listings", await getToken()),

  createProvider: async (getToken: TokenGetter, payload: CreateProviderInput) =>
    request<Provider>("/api/providers", await getToken(), {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  createProduct: async (getToken: TokenGetter, payload: CreateProductInput) =>
    request<Product>("/api/products", await getToken(), {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateProvider: async (
    getToken: TokenGetter,
    id: string,
    payload: Partial<CreateProviderInput>,
  ) =>
    request<Provider>(`/api/providers/${id}`, await getToken(), {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  updateProduct: async (
    getToken: TokenGetter,
    id: string,
    payload: Partial<CreateProductInput> & { in_stock?: boolean; stock_count?: number },
  ) =>
    request<Product>(`/api/products/${id}`, await getToken(), {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  deleteProvider: async (getToken: TokenGetter, id: string) =>
    request<void>(`/api/providers/${id}`, await getToken(), { method: "DELETE" }),

  deleteProduct: async (getToken: TokenGetter, id: string) =>
    request<void>(`/api/products/${id}`, await getToken(), { method: "DELETE" }),

  getProfile: async (getToken: TokenGetter) =>
    request<Profile>("/api/me/profile", await getToken()),

  updateProfile: async (
    getToken: TokenGetter,
    payload: { name?: string; email?: string; phone?: string; avatar_url?: string },
  ) =>
    request<Profile>("/api/me/profile", await getToken(), {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  // ---- Bookings & Orders management ----
  providerBookings: async (getToken: TokenGetter, providerId: string) =>
    request<any[]>(`/api/providers/${providerId}/bookings`, await getToken()),

  updateBookingStatus: async (
    getToken: TokenGetter,
    id: string,
    status: "pending" | "confirmed" | "completed" | "cancelled",
  ) =>
    request<{ id: string; status: string }>(`/api/bookings/${id}`, await getToken(), {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),

  productOrders: async (getToken: TokenGetter, productId: string) =>
    request<any[]>(`/api/products/${productId}/orders`, await getToken()),

  updateOrderStatus: async (
    getToken: TokenGetter,
    id: string,
    status: "pending" | "paid" | "delivered" | "cancelled",
  ) =>
    request<{ id: string; status: string }>(`/api/orders/${id}`, await getToken(), {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),

  myBookings: async (getToken: TokenGetter) =>
    request<any[]>("/api/me/bookings", await getToken()),

  myOrders: async (getToken: TokenGetter) =>
    request<any[]>("/api/me/orders", await getToken()),

  mySales: async (getToken: TokenGetter) =>
    request<{ bookings: any[]; orders: any[] }>("/api/me/sales", await getToken()),

  // ---- Notifications ----
  notifications: async (getToken: TokenGetter) =>
    request<{ notifications: any[]; unreadCount: number }>(
      "/api/me/notifications",
      await getToken(),
    ),

  markNotificationRead: async (getToken: TokenGetter, id: string) =>
    request<{ id: string; read: boolean }>(`/api/notifications/${id}/read`, await getToken(), {
      method: "PATCH",
    }),

  markAllNotificationsRead: async (getToken: TokenGetter) =>
    request<{ ok: boolean }>("/api/me/notifications/read-all", await getToken(), {
      method: "PATCH",
    }),

  deleteNotification: async (getToken: TokenGetter, id: string) =>
    request<void>(`/api/notifications/${id}`, await getToken(), { method: "DELETE" }),

  // ---- Cloudinary upload via expo-file-system/legacy (static import) ----
  // ---- Saved products ----
  savedProducts: async (getToken: TokenGetter) =>
    request<any[]>("/api/me/saved-products", await getToken()),

  saveProduct: async (getToken: TokenGetter, productId: string) =>
    request<{ ok: boolean }>("/api/me/saved-products", await getToken(), {
      method: "POST",
      body: JSON.stringify({ productId }),
    }),

  unsaveProduct: async (getToken: TokenGetter, productId: string) =>
    request<void>(`/api/me/saved-products/${productId}`, await getToken(), {
      method: "DELETE",
    }),

  isProductSaved: async (getToken: TokenGetter, productId: string) =>
    request<{ saved: boolean }>(`/api/me/saved-products/${productId}`, await getToken()),


  // ---- Saved products ----
  savedProducts: async (getToken: TokenGetter) =>
    request<any[]>("/api/me/saved-products", await getToken()),

  saveProduct: async (getToken: TokenGetter, productId: string) =>
    request<{ ok: boolean }>("/api/me/saved-products", await getToken(), {
      method: "POST",
      body: JSON.stringify({ productId }),
    }),

  unsaveProduct: async (getToken: TokenGetter, productId: string) =>
    request<void>(`/api/me/saved-products/${productId}`, await getToken(), {
      method: "DELETE",
    }),

  isProductSaved: async (getToken: TokenGetter, productId: string) =>
    request<{ saved: boolean }>(`/api/me/saved-products/${productId}`, await getToken()),
 
  // ---- Saved products ----
  savedProducts: async (getToken: TokenGetter) =>
    request<any[]>("/api/me/saved-products", await getToken()),

  saveProduct: async (getToken: TokenGetter, productId: string) =>
    request<{ ok: boolean }>("/api/me/saved-products", await getToken(), {
      method: "POST",
      body: JSON.stringify({ productId }),
    }),

  unsaveProduct: async (getToken: TokenGetter, productId: string) =>
    request<void>(`/api/me/saved-products/${productId}`, await getToken(), {
      method: "DELETE",
    }),

  isProductSaved: async (getToken: TokenGetter, productId: string) =>
    request<{ saved: boolean }>(`/api/me/saved-products/${productId}`, await getToken()),
 
  // ---- Saved products ----
  savedProducts: async (getToken: TokenGetter) =>
    request<any[]>("/api/me/saved-products", await getToken()),

  saveProduct: async (getToken: TokenGetter, productId: string) =>
    request<{ ok: boolean }>("/api/me/saved-products", await getToken(), {
      method: "POST",
      body: JSON.stringify({ productId }),
    }),

  unsaveProduct: async (getToken: TokenGetter, productId: string) =>
    request<void>(`/api/me/saved-products/${productId}`, await getToken(), {
      method: "DELETE",
    }),

  isProductSaved: async (getToken: TokenGetter, productId: string) =>
    request<{ saved: boolean }>(`/api/me/saved-products/${productId}`, await getToken()),
uploadImage: async (
    getToken: TokenGetter,
    localUri: string,
    folder: "providers" | "products" | "avatars",
  ) => {
    const token = await getToken();
    if (!apiUrl) throw new Error("EXPO_PUBLIC_API_URL is not configured");

    const sig = await request<{
      timestamp: number;
      folder: string;
      signature: string;
      apiKey: string;
      cloudName: string;
    }>("/api/uploads/signature", token, {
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


