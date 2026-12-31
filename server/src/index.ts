import "dotenv/config";
import cors from "cors";
import express from "express";
import { v2 as cloudinary } from "cloudinary";
import { z } from "zod";
import { sql } from "./db.js";
import { requireUser } from "./auth.js";

const app = express();
app.use(cors());
app.use(express.json());
const port = Number(process.env.PORT || 4000);

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// =====================================================
// HELPERS
// =====================================================

async function notify(
  userId: string,
  type: string,
  title: string,
  body: string,
  linkType?: string,
  linkId?: string,
  dedupeKey?: string,
) {
  try {
    if (dedupeKey) {
      await sql`
        insert into notifications (clerk_user_id, type, title, body, link_type, link_id, dedupe_key)
        values (${userId}, ${type}, ${title}, ${body}, ${linkType ?? null}, ${linkId ?? null}, ${dedupeKey})
        on conflict (clerk_user_id, dedupe_key) do nothing
      `;
    } else {
      await sql`
        insert into notifications (clerk_user_id, type, title, body, link_type, link_id)
        values (${userId}, ${type}, ${title}, ${body}, ${linkType ?? null}, ${linkId ?? null})
      `;
    }
  } catch (e) {
    console.error("notify failed", e);
  }
}

// =====================================================
// HEALTH
// =====================================================

app.get("/health", (_req, res) => res.json({ ok: true }));

// =====================================================
// PUBLIC READS
// =====================================================

app.get("/api/providers", async (_req, res) => {
  res.json(
    await sql`
      select id, name, category, location, rating::float, image, images, description,
             available_days, available_start, available_end, created_at
      from providers order by rating desc nulls last, created_at desc
    `,
  );
});

app.get("/api/products", async (_req, res) => {
  res.json(
    await sql`
      select id, name, seller, category, price, image, images, description,
             in_stock, stock_count, created_at
      from products order by created_at desc
    `,
  );
});

// Single-item reads (detail screens)
app.get("/api/providers/:id", async (req, res) => {
  const rows = await sql`
    select id, name, category, location, rating::float, image, images, description,
           available_days, available_start, available_end, created_at
    from providers where id = ${req.params.id} limit 1
  `;
  if (rows.length === 0) return res.status(404).json({ error: "Not found" });
  res.json(rows[0]);
});

app.get("/api/products/:id", async (req, res) => {
  const rows = await sql`
    select id, name, seller, category, price, image, images, description,
           in_stock, stock_count, created_at
    from products where id = ${req.params.id} limit 1
  `;
  if (rows.length === 0) return res.status(404).json({ error: "Not found" });
  res.json(rows[0]);
});

// =====================================================
// CLOUDINARY SIGNED UPLOAD
// =====================================================

app.post("/api/uploads/signature", requireUser, (req, res) => {
  const folder =
    typeof req.body?.folder === "string" && req.body.folder.startsWith("victor/")
      ? req.body.folder
      : "victor/avatars";
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = cloudinary.utils.api_sign_request(
    { folder, timestamp },
    process.env.CLOUDINARY_API_SECRET || "",
  );
  res.json({
    timestamp,
    folder,
    signature,
    apiKey: process.env.CLOUDINARY_API_KEY,
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
  });
});

// =====================================================
// PROFILE
// =====================================================

app.get("/api/me/profile", requireUser, async (_req, res) => {
  const owner = res.locals.userId as string;
  const rows = await sql`
    select clerk_user_id, name, email, phone, avatar_url
    from profiles where clerk_user_id = ${owner} limit 1
  `;
  res.json(
    rows[0] ?? {
      clerk_user_id: owner,
      name: null,
      email: null,
      phone: null,
      avatar_url: null,
    },
  );
});

app.put("/api/me/profile", requireUser, async (req, res) => {
  const data = z
    .object({
      name: z.string().optional(),
      email: z.string().optional(),
      phone: z.string().optional(),
      avatar_url: z.string().url().optional(),
    })
    .parse(req.body);
  const owner = res.locals.userId as string;
  const rows = await sql`
    insert into profiles (clerk_user_id, name, email, phone, avatar_url)
    values (${owner}, ${data.name ?? null}, ${data.email ?? null}, ${data.phone ?? null}, ${data.avatar_url ?? null})
    on conflict (clerk_user_id) do update set
      name = coalesce(excluded.name, profiles.name),
      email = coalesce(excluded.email, profiles.email),
      phone = coalesce(excluded.phone, profiles.phone),
      avatar_url = coalesce(excluded.avatar_url, profiles.avatar_url)
    returning clerk_user_id, name, email, phone, avatar_url
  `;
  res.json(rows[0]);
});

// =====================================================
// MY LISTINGS
// =====================================================

app.get("/api/me/listings", requireUser, async (_req, res) => {
  const owner = res.locals.userId as string;
  const [providers, products] = await Promise.all([
    sql`
      select id, name, category, location, rating::float, image, images, description,
             available_days, available_start, available_end, created_at
      from providers where owner_id = ${owner} order by created_at desc
    `,
    sql`
      select id, name, seller, category, price, image, images, description,
             in_stock, stock_count, created_at
      from products where owner_id = ${owner} order by created_at desc
    `,
  ]);
  res.json({ providers, products });
});

// =====================================================
// CREATE PROVIDERS & PRODUCTS
// =====================================================

const createProviderSchema = z.object({
  name: z.string().min(1),
  category: z.string().min(1),
  location: z.string().min(1),
  description: z.string().optional().default(""),
  image: z.string().url(),
  available_days: z.string().optional().default("Mon,Tue,Wed,Thu,Fri,Sat"),
  available_start: z.string().optional().default("09:00"),
  available_end: z.string().optional().default("18:00"),
  images: z.array(z.string().url()).optional().default([]),
});

app.post("/api/providers", requireUser, async (req, res) => {
  const data = createProviderSchema.parse(req.body);
  const rows = await sql`
    insert into providers (owner_id, name, category, location, image, images, description,
                           available_days, available_start, available_end)
    values (${res.locals.userId}, ${data.name}, ${data.category}, ${data.location},
            ${data.image}, ${data.images}, ${data.description},
            ${data.available_days}, ${data.available_start}, ${data.available_end})
    returning id, name, category, location, rating::float, image, images, description,
              available_days, available_start, available_end
  `;
  res.status(201).json(rows[0]);
});

const createProductSchema = z.object({
  name: z.string().min(1),
  category: z.string().min(1),
  price: z.number().int().positive(),
  seller: z.string().min(1),
  description: z.string().optional().default(""),
  image: z.string().url(),
  images: z.array(z.string().url()).optional().default([]),
});

app.post("/api/products", requireUser, async (req, res) => {
  const data = createProductSchema.parse(req.body);
  const rows = await sql`
    insert into products (owner_id, name, seller, category, price, image, images, description)
    values (${res.locals.userId}, ${data.name}, ${data.seller}, ${data.category},
            ${data.price}, ${data.image}, ${data.images}, ${data.description})
    returning id, name, seller, category, price, image, images, description, in_stock, stock_count
  `;
  res.status(201).json(rows[0]);
});

// =====================================================
// PATCH PROVIDERS & PRODUCTS
// =====================================================

const updateProviderSchema = z.object({
  name: z.string().min(1).optional(),
  category: z.string().min(1).optional(),
  location: z.string().min(1).optional(),
  description: z.string().optional(),
  image: z.string().url().optional(),
  available_days: z.string().optional(),
  available_start: z.string().optional(),
  available_end: z.string().optional(),
  images: z.array(z.string().url()).optional(),
});

app.patch("/api/providers/:id", requireUser, async (req, res) => {
  const data = updateProviderSchema.parse(req.body);
  const rows = await sql`
    update providers set
      name = coalesce(${data.name ?? null}, name),
      category = coalesce(${data.category ?? null}, category),
      location = coalesce(${data.location ?? null}, location),
      description = coalesce(${data.description ?? null}, description),
      image = coalesce(${data.image ?? null}, image),
      available_days = coalesce(${data.available_days ?? null}, available_days),
      available_start = coalesce(${data.available_start ?? null}, available_start),
      available_end = coalesce(${data.available_end ?? null}, available_end),
      images = coalesce(${data.images ?? null}, images)
    where id = ${req.params.id} and owner_id = ${res.locals.userId}
    returning id, name, category, location, rating::float, image, images, description,
              available_days, available_start, available_end
  `;
  if (rows.length === 0) return res.status(404).json({ error: "Not found" });
  res.json(rows[0]);
});

const updateProductSchema = z.object({
  name: z.string().min(1).optional(),
  category: z.string().min(1).optional(),
  price: z.number().int().positive().optional(),
  seller: z.string().min(1).optional(),
  description: z.string().optional(),
  image: z.string().url().optional(),
  in_stock: z.boolean().optional(),
  stock_count: z.number().int().nonnegative().optional(),
  images: z.array(z.string().url()).optional(),
});

app.patch("/api/products/:id", requireUser, async (req, res) => {
  const data = updateProductSchema.parse(req.body);
  const rows = await sql`
    update products set
      name = coalesce(${data.name ?? null}, name),
      category = coalesce(${data.category ?? null}, category),
      price = coalesce(${data.price ?? null}, price),
      seller = coalesce(${data.seller ?? null}, seller),
      description = coalesce(${data.description ?? null}, description),
      image = coalesce(${data.image ?? null}, image),
      in_stock = coalesce(${data.in_stock ?? null}, in_stock),
      stock_count = coalesce(${data.stock_count ?? null}, stock_count),
      images = coalesce(${data.images ?? null}, images)
    where id = ${req.params.id} and owner_id = ${res.locals.userId}
    returning id, name, seller, category, price, image, images, description, in_stock, stock_count
  `;
  if (rows.length === 0) return res.status(404).json({ error: "Not found" });
  res.json(rows[0]);
});

// =====================================================
// DELETE
// =====================================================

app.delete("/api/providers/:id", requireUser, async (req, res) => {
  const rows = await sql`
    delete from providers
    where id = ${req.params.id} and owner_id = ${res.locals.userId}
    returning id
  `;
  if (rows.length === 0) return res.status(404).json({ error: "Not found" });
  res.status(200).json({ ok: true });
});

app.delete("/api/products/:id", requireUser, async (req, res) => {
  const rows = await sql`
    delete from products
    where id = ${req.params.id} and owner_id = ${res.locals.userId}
    returning id
  `;
  if (rows.length === 0) return res.status(404).json({ error: "Not found" });
  res.status(200).json({ ok: true });
});

// =====================================================
// BOOKINGS
// =====================================================

app.post("/api/bookings", requireUser, async (req, res) => {
  const data = z
    .object({ providerId: z.string(), slot: z.string(), phone: z.string().min(8) })
    .parse(req.body);

  const rows = await sql`
    insert into bookings (clerk_user_id, provider_id, slot, phone)
    values (${res.locals.userId}, ${data.providerId}, ${data.slot}, ${data.phone})
    returning id, status
  `;

  const ownerRows = await sql`
    select p.owner_id, p.name from providers p where p.id = ${data.providerId} limit 1
  `;
  const owner = ownerRows[0];
  const providerName = owner?.name ?? "the provider";

  await notify(
    res.locals.userId as string,
    "booking_created",
    "Booking requested",
    `We've sent your booking for ${providerName} (${data.slot}). The provider will confirm shortly.`,
    "provider",
    data.providerId,
  );

  if (owner?.owner_id) {
    await notify(
      owner.owner_id,
      "booking_created",
      "New booking request",
      `Someone booked a slot (${data.slot}) for ${providerName}. Phone: ${data.phone}`,
      "provider",
      data.providerId,
    );
  }

  res.status(201).json(rows[0]);
});

app.get("/api/providers/:id/bookings", requireUser, async (req, res) => {
  const owner = res.locals.userId as string;
  const rows = await sql`
    select b.id, b.slot, b.phone, b.status, b.amount, b.created_at,
           b.clerk_user_id as customer_id
    from bookings b
    join providers p on p.id = b.provider_id
    where b.provider_id = ${req.params.id} and p.owner_id = ${owner}
    order by b.created_at desc
  `;
  res.json(rows);
});

app.patch("/api/bookings/:id", requireUser, async (req, res) => {
  const data = z
    .object({ status: z.enum(["pending", "confirmed", "completed", "cancelled"]) })
    .parse(req.body);
  const owner = res.locals.userId as string;
  const rows = await sql`
    update bookings b set status = ${data.status}
    from providers p
    where b.id = ${req.params.id} and b.provider_id = p.id and p.owner_id = ${owner}
    returning b.id, b.status, b.clerk_user_id, b.provider_id
  `;
  if (rows.length === 0) return res.status(404).json({ error: "Not found" });
  const b = rows[0];
  if (b?.clerk_user_id) {
    await notify(
      b.clerk_user_id,
      "booking_status",
      `Booking ${data.status}`,
      `Your booking has been ${data.status}.`,
      "provider",
      b.provider_id,
    );
  }
  res.json({ id: b.id, status: b.status });
});

app.get("/api/me/bookings", requireUser, async (_req, res) => {
  const user = res.locals.userId as string;
  const rows = await sql`
    select b.id, b.slot, b.phone, b.status, b.amount, b.created_at,
           pr.id as provider_id, pr.name as provider_name, pr.image as provider_image
    from bookings b
    join providers pr on pr.id = b.provider_id
    where b.clerk_user_id = ${user}
    order by b.created_at desc
  `;
  res.json(rows);
});

// =====================================================
// ORDERS
// =====================================================

app.get("/api/products/:id/orders", requireUser, async (req, res) => {
  const owner = res.locals.userId as string;
  const rows = await sql`
    select o.id, o.amount, o.phone, o.status, o.created_at,
           o.clerk_user_id as customer_id
    from orders o
    join products pr on pr.id = o.product_id
    where o.product_id = ${req.params.id} and pr.owner_id = ${owner}
    order by o.created_at desc
  `;
  res.json(rows);
});

app.patch("/api/orders/:id", requireUser, async (req, res) => {
  const data = z
    .object({ status: z.enum(["pending", "paid", "delivered", "cancelled"]) })
    .parse(req.body);
  const owner = res.locals.userId as string;
  const rows = await sql`
    update orders o set status = ${data.status}
    from products pr
    where o.id = ${req.params.id} and o.product_id = pr.id and pr.owner_id = ${owner}
    returning o.id, o.status, o.clerk_user_id, o.product_id
  `;
  if (rows.length === 0) return res.status(404).json({ error: "Not found" });
  const o = rows[0];
  if (o?.clerk_user_id) {
    await notify(
      o.clerk_user_id,
      "order_status",
      `Order ${data.status}`,
      `Your order has been marked ${data.status}.`,
      "product",
      o.product_id,
    );
  }
  res.json({ id: o.id, status: o.status });
});

app.get("/api/me/orders", requireUser, async (_req, res) => {
  const user = res.locals.userId as string;
  const rows = await sql`
    select o.id, o.amount, o.phone, o.status, o.created_at,
           pr.id as product_id, pr.name as product_name, pr.image as product_image
    from orders o
    join products pr on pr.id = o.product_id
    where o.clerk_user_id = ${user}
    order by o.created_at desc
  `;
  res.json(rows);
});

app.get("/api/me/sales", requireUser, async (_req, res) => {
  const owner = res.locals.userId as string;
  const [bookings, orders] = await Promise.all([
    sql`
      select b.id, b.slot, b.phone, b.status, b.amount, b.created_at,
             b.clerk_user_id, p.id as provider_id, p.name as listing_name, p.image as listing_image
      from bookings b join providers p on p.id = b.provider_id
      where p.owner_id = ${owner}
      order by b.created_at desc
    `,
    sql`
      select o.id, o.amount, o.phone, o.status, o.created_at,
             o.clerk_user_id, pr.id as product_id, pr.name as listing_name, pr.image as listing_image
      from orders o join products pr on pr.id = o.product_id
      where pr.owner_id = ${owner}
      order by o.created_at desc
    `,
  ]);
  res.json({ bookings, orders });
});

// =====================================================
// MPESA PAYMENTS
// =====================================================

app.post("/api/payments/mpesa/stkpush", requireUser, async (req, res) => {
  const data = z
    .object({
      amount: z.number().positive(),
      phone: z.string().min(8),
      productId: z.string().optional(),
      bookingId: z.string().optional(),
    })
    .parse(req.body);

  const base =
    process.env.MPESA_ENVIRONMENT === "production"
      ? "https://api.safaricom.co.ke"
      : "https://sandbox.safaricom.co.ke";
  const auth = Buffer.from(
    `${process.env.MPESA_CONSUMER_KEY}:${process.env.MPESA_CONSUMER_SECRET}`,
  ).toString("base64");
  const access = (await fetch(`${base}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: { Authorization: `Basic ${auth}` },
  }).then((r) => r.json())) as { access_token: string };
  const timestamp = new Date().toISOString().replace(/[-:TZ.]/g, "").slice(0, 14);
  const password = Buffer.from(
    `${process.env.MPESA_SHORTCODE}${process.env.MPESA_PASSKEY}${timestamp}`,
  ).toString("base64");

  const response = await fetch(`${base}/mpesa/stkpush/v1/processrequest`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${access.access_token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      BusinessShortCode: process.env.MPESA_SHORTCODE,
      Password: password,
      Timestamp: timestamp,
      TransactionType: "CustomerPayBillOnline",
      Amount: data.amount,
      PartyA: data.phone,
      PartyB: process.env.MPESA_SHORTCODE,
      PhoneNumber: data.phone,
      CallBackURL: process.env.MPESA_CALLBACK_URL,
      AccountReference: "Victor",
      TransactionDesc: "Victor marketplace payment",
    }),
  }).then((r) => r.json());

  let orderId: string | null = null;
  if (data.productId) {
    const orderRows = await sql`
      insert into orders (clerk_user_id, product_id, amount, phone, status)
      values (${res.locals.userId}, ${data.productId}, ${data.amount}, ${data.phone}, 'pending')
      returning id
    `;
    orderId = orderRows[0]?.id ?? null;
  }

  await sql`
    insert into payments (clerk_user_id, phone, amount, checkout_request_id, status, order_id)
    values (${res.locals.userId}, ${data.phone}, ${data.amount}, ${response.CheckoutRequestID || null}, 'pending', ${orderId})
  `;

  if (data.productId) {
    const prodRows = await sql`
      select p.name, p.owner_id, p.seller from products p where p.id = ${data.productId} limit 1
    `;
    const prod = prodRows[0];

    await notify(
      res.locals.userId as string,
      "order_created",
      "Order started",
      `Confirm your payment of KES ${data.amount.toLocaleString()} on your phone to complete the order for ${prod?.name ?? "your item"}.`,
      "product",
      data.productId,
    );

    if (prod?.owner_id) {
      await notify(
        prod.owner_id,
        "order_created",
        "New order in progress",
        `A customer started a payment of KES ${data.amount.toLocaleString()} for ${prod.name}.`,
        "product",
        data.productId,
      );
    }
  } else if (data.bookingId) {
    await notify(
      res.locals.userId as string,
      "order_created",
      "Booking payment started",
      `Confirm your payment of KES ${data.amount.toLocaleString()} on your phone.`,
    );
  }

  res.status(201).json(response);
});

app.post("/api/payments/mpesa/callback", async (req, res) => {
  const callback = req.body?.Body?.stkCallback;
  if (callback?.CheckoutRequestID) {
    const success = callback.ResultCode === 0;

    const payRows = await sql`
      update payments
      set status = ${success ? "paid" : "failed"}
      where checkout_request_id = ${callback.CheckoutRequestID}
      returning clerk_user_id, amount, order_id
    `;
    const pay = payRows[0];

    if (pay?.order_id) {
      await sql`
        update orders set status = ${success ? "paid" : "cancelled"}
        where id = ${pay.order_id}
      `;
    }

    if (pay?.clerk_user_id) {
      if (success) {
        await notify(
          pay.clerk_user_id,
          "payment_paid",
          "Payment received ✅",
          `Your payment of KES ${Number(pay.amount).toLocaleString()} was successful.`,
        );
      } else {
        const payRow = await sql`
          select p.order_id, o.product_id, pr.name as product_name
          from payments p
          left join orders o on o.id = p.order_id
          left join products pr on pr.id = o.product_id
          where p.checkout_request_id = ${callback.CheckoutRequestID}
          limit 1
        `;
        const row = payRow[0];
        await notify(
          pay.clerk_user_id,
          "payment_failed",
          "Payment failed",
          `Your payment of KES ${Number(pay.amount).toLocaleString()} did not complete. Tap to try again.`,
          row?.product_id ? "checkout" : undefined,
          row?.product_id ?? undefined,
          `payment_failed:${callback.CheckoutRequestID}`,
        );
      }
    }
  }
  res.json({ ResultCode: 0, ResultDesc: "Accepted" });
});

// =====================================================
// NOTIFICATIONS
// =====================================================

app.get("/api/me/notifications", requireUser, async (_req, res) => {
  const user = res.locals.userId as string;
  const rows = await sql`
    select id, type, title, body, link_type, link_id, read, created_at
    from notifications
    where clerk_user_id = ${user}
    order by created_at desc
    limit 100
  `;
  const unread = await sql`
    select count(*)::int as count
    from notifications
    where clerk_user_id = ${user} and read = false
  `;
  res.json({ notifications: rows, unreadCount: unread[0]?.count ?? 0 });
});

app.patch("/api/notifications/:id/read", requireUser, async (req, res) => {
  const user = res.locals.userId as string;
  const rows = await sql`
    update notifications set read = true
    where id = ${req.params.id} and clerk_user_id = ${user}
    returning id, read
  `;
  if (rows.length === 0) return res.status(404).json({ error: "Not found" });
  res.json(rows[0]);
});

app.patch("/api/me/notifications/read-all", requireUser, async (_req, res) => {
  const user = res.locals.userId as string;
  await sql`update notifications set read = true where clerk_user_id = ${user} and read = false`;
  res.json({ ok: true });
});

app.delete("/api/notifications/:id", requireUser, async (req, res) => {
  const user = res.locals.userId as string;
  await sql`delete from notifications where id = ${req.params.id} and clerk_user_id = ${user}`;
  res.status(200).json({ ok: true });
});

// =====================================================
// BOOKING REMINDER CRON
// =====================================================

function parseSlotToDate(slot: string, now = new Date()): Date | null {
  try {
    const trimmed = slot.trim();
    if (/^\d{4}-\d{2}-\d{2}T/.test(trimmed)) return new Date(trimmed);

    const m = trimmed.match(
      /^(Today|Tomorrow|Sun|Mon|Tue|Wed|Thu|Fri|Sat)\s*[·\-]\s*(\d{1,2}):(\d{2})/i,
    );
    if (!m) return null;

    const [, dayWord, hh, mm] = m;
    const d = new Date(now);

    if (dayWord === "Tomorrow") d.setDate(d.getDate() + 1);
    else if (dayWord !== "Today") {
      const map: Record<string, number> = {
        Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6,
      };
      const target = map[dayWord.slice(0, 3)];
      let delta = (target - d.getDay() + 7) % 7;
      if (delta === 0) delta = 7;
      d.setDate(d.getDate() + delta);
    }

    d.setHours(Number(hh), Number(mm), 0, 0);
    return d;
  } catch {
    return null;
  }
}

let reminderRunning = false;

async function runBookingReminders() {
  if (reminderRunning) return;
  reminderRunning = true;
  try {
    const bookings = await sql`
      select b.id, b.slot, b.phone, b.status, b.clerk_user_id, b.provider_id,
             b.reminded_24h, b.reminded_1h,
             p.owner_id, p.name as provider_name
      from bookings b
      join providers p on p.id = b.provider_id
      where b.status in ('pending','confirmed')
        and b.created_at > now() - interval '14 days'
      limit 200
    `;

    const now = new Date();
    for (const b of bookings as any[]) {
      const slotDate = parseSlotToDate(String(b.slot || ""));
      if (!slotDate) continue;

      const diffMin = Math.round((slotDate.getTime() - now.getTime()) / 60000);

      if (!b.reminded_24h && diffMin > 23 * 60 && diffMin <= 25 * 60) {
        if (b.clerk_user_id) {
          await notify(
            b.clerk_user_id,
            "booking_reminder",
            "Booking tomorrow",
            `Reminder: your ${b.provider_name} booking is in 24 hours (${b.slot}).`,
            "provider",
            b.provider_id,
            `rem24:${b.id}`,
          );
        }
        if (b.owner_id) {
          await notify(
            b.owner_id,
            "booking_reminder",
            "Booking tomorrow",
            `Reminder: you have a customer booking for ${b.provider_name} in 24 hours (${b.slot}). Phone: ${b.phone}.`,
            "provider",
            b.provider_id,
            `rem24o:${b.id}`,
          );
        }
        await sql`update bookings set reminded_24h = true where id = ${b.id}`;
      }

      if (!b.reminded_1h && diffMin > 45 && diffMin <= 90) {
        if (b.clerk_user_id) {
          await notify(
            b.clerk_user_id,
            "booking_reminder",
            "Starting soon",
            `Your ${b.provider_name} booking starts in under an hour (${b.slot}).`,
            "provider",
            b.provider_id,
            `rem1:${b.id}`,
          );
        }
        if (b.owner_id) {
          await notify(
            b.owner_id,
            "booking_reminder",
            "Starting soon",
            `A customer booking for ${b.provider_name} starts in under an hour (${b.slot}). Phone: ${b.phone}.`,
            "provider",
            b.provider_id,
            `rem1o:${b.id}`,
          );
        }
        await sql`update bookings set reminded_1h = true where id = ${b.id}`;
      }

      if (b.status === "pending" && b.owner_id && diffMin > 0) {
        await notify(
          b.owner_id,
          "booking_pending_reminder",
          "Pending booking needs confirmation",
          `A booking for ${b.provider_name} at ${b.slot} is still pending. Confirm or cancel it.`,
          "provider",
          b.provider_id,
          `pend:${b.id}`,
        );
      }
    }
  } catch (e) {
    console.error("runBookingReminders error", e);
  } finally {
    reminderRunning = false;
  }
}

setTimeout(() => void runBookingReminders(), 6000);
setInterval(() => void runBookingReminders(), 15 * 60 * 1000);

// =====================================================
// SAVED PRODUCTS
// =====================================================

app.get("/api/me/saved-products", requireUser, async (_req, res) => {
  const user = res.locals.userId as string;
  const rows = await sql`
    select p.id, p.name, p.seller, p.category, p.price, p.image, p.description,
           p.in_stock, p.stock_count, p.created_at, sp.created_at as saved_at
    from saved_products sp
    join products p on p.id = sp.product_id
    where sp.clerk_user_id = ${user}
    order by sp.created_at desc
  `;
  res.json(rows);
});

app.post("/api/me/saved-products", requireUser, async (req, res) => {
  try {
    const data = z.object({ productId: z.string().uuid() }).parse(req.body);
    const user = res.locals.userId as string;
    const exists = await sql`select id from products where id = ${data.productId} limit 1`;
    if (exists.length === 0) {
      return res.status(404).json({ error: "Product not found" });
    }
    const rows = await sql`
      insert into saved_products (clerk_user_id, product_id)
      values (${user}, ${data.productId})
      on conflict (clerk_user_id, product_id) do nothing
      returning id
    `;
    res.status(201).json({ ok: true, id: rows[0]?.id ?? null });
  } catch (e) {
    console.error("[saved-products POST] error:", e);
    res.status(400).json({ error: e instanceof Error ? e.message : "Could not save" });
  }
});

app.delete("/api/me/saved-products/:productId", requireUser, async (req, res) => {
  const user = res.locals.userId as string;
  await sql`
    delete from saved_products
    where clerk_user_id = ${user} and product_id = ${req.params.productId}
  `;
  res.status(200).json({ ok: true });
});

app.get("/api/me/saved-products/:productId", requireUser, async (req, res) => {
  try {
    const user = res.locals.userId as string;
    const rows = await sql`
      select id from saved_products
      where clerk_user_id = ${user} and product_id = ${req.params.productId}
      limit 1
    `;
    res.json({ saved: rows.length > 0 });
  } catch {
    res.json({ saved: false });
  }
});

// =====================================================
// SAVED PROVIDERS (SERVICES)
// =====================================================

app.get("/api/me/saved-providers", requireUser, async (_req, res) => {
  const user = res.locals.userId as string;
  const rows = await sql`
    select p.id, p.name, p.category, p.location, p.rating::float, p.image, p.images,
           p.description, p.available_days, p.available_start, p.available_end,
           p.created_at, sp.created_at as saved_at
    from saved_providers sp
    join providers p on p.id = sp.provider_id
    where sp.clerk_user_id = ${user}
    order by sp.created_at desc
  `;
  res.json(rows);
});

app.post("/api/me/saved-providers", requireUser, async (req, res) => {
  try {
    const data = z.object({ providerId: z.string().uuid() }).parse(req.body);
    const user = res.locals.userId as string;

    const exists = await sql`select id from providers where id = ${data.providerId} limit 1`;
    if (exists.length === 0) {
      return res.status(404).json({ error: "Provider not found" });
    }

    const rows = await sql`
      insert into saved_providers (clerk_user_id, provider_id)
      values (${user}, ${data.providerId})
      on conflict (clerk_user_id, provider_id) do nothing
      returning id
    `;
    res.status(201).json({ ok: true, id: rows[0]?.id ?? null });
  } catch (e) {
    console.error("[saved-providers POST] error:", e);
    res.status(400).json({ error: e instanceof Error ? e.message : "Could not save" });
  }
});

app.delete("/api/me/saved-providers/:providerId", requireUser, async (req, res) => {
  const user = res.locals.userId as string;
  await sql`
    delete from saved_providers
    where clerk_user_id = ${user} and provider_id = ${req.params.providerId}
  `;
  res.status(200).json({ ok: true });
});

app.get("/api/me/saved-providers/:providerId", requireUser, async (req, res) => {
  try {
    const user = res.locals.userId as string;
    const rows = await sql`
      select id from saved_providers
      where clerk_user_id = ${user} and provider_id = ${req.params.providerId}
      limit 1
    `;
    res.json({ saved: rows.length > 0 });
  } catch {
    res.json({ saved: false });
  }
});

app.listen(port, "0.0.0.0", () => console.log(`Victor API listening on ${port}`));