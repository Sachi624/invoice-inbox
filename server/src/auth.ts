import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { User, type UserDoc } from "./models.js";

declare global {
  namespace Express {
    interface Request {
      user: UserDoc;
    }
  }
}

function secret() {
  const value = process.env.JWT_SECRET;
  if (!value) throw new Error("JWT_SECRET is not set");
  return value;
}

export function setSession(res: Response, userId: string) {
  const token = jwt.sign({ sub: userId }, secret(), { expiresIn: "7d" });
  res.cookie("session", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

export async function requireUser(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  let userId: String | undefined;
  try {
    userId = jwt.verify(req.cookies.session ?? "", secret()).sub as string;
  } catch {}
  const user = userId ? await User.findById(userId) : null;
  if (!user) return res.status(401).json({ error: "Please log in" });
  req.user = user;
  next();
}
