import type { NextFunction, Request, Response } from "express";
import { verifyToken } from "@clerk/backend";
export async function requireUser(req: Request, res: Response, next: NextFunction) { try { const token = req.headers.authorization?.replace(/^Bearer\s+/i, ""); if (!token) return res.status(401).json({ error: "Missing bearer token" }); const session = await verifyToken(token, { secretKey: process.env.CLERK_SECRET_KEY }); res.locals.userId = session.sub; return next(); } catch { return res.status(401).json({ error: "Invalid Clerk token" }); } }
