# Victor API

This is the separate server for Neon, Clerk token verification, Cloudinary signed uploads, and M-Pesa. Copy `.env.example` to `.env`, fill it with server-side values, run `npm install`, then `npm run dev`.

Run `schema.sql` against Neon once. Set the mobile app's `EXPO_PUBLIC_API_URL` to this server's reachable URL. Never put `CLERK_SECRET_KEY`, Cloudinary API secret, or M-Pesa secrets in an `EXPO_PUBLIC_*` variable.
