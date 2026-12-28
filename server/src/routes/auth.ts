import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { requireUser, setSession } from "../auth.js";
import { User, type UserDoc } from "../models.js";

export const authRouter = Router();

const loginBody = z.object({
  email: z.email().toLowerCase(),
  password: z.string().min(8).max(72),
});
const registerBody = loginBody.extend({
  name: z.string().trim().min(1).max(80),
});

const publicUser = (user: UserDoc) => ({ id: user.id, name: user.name });

authRouter.post("/register", async (req, res) => {
  const { name, email, password } = registerBody.parse(req.body);
  if (await User.exists({ email })) {
    return res.status(409).json({ error: "That email is already registered." });
  }
  const user = await User.create({
    name,
    email,
    passwordHash: await bcrypt.hash(password, 10),
  });
  setSession(res, user.id);
  res.status(201).json(publicUser(user));
});

authRouter.post("/login", async (req, res) => {
  const { email, password } = loginBody.parse(req.body);
  const user = await User.findOne({ email }).select("+passwordHash");
  const ok = user && (await bcrypt.compare(password, user.passwordHash));
  if (!ok) return res.status(401).json({ error: "Wrong email or password" });
  setSession(res, user.id);
  res.json(publicUser(user));
});

authRouter.post("/logout", (_req, res) => {
  res.clearCookie("session");
  res.sendStatus(204);
});

authRouter.get("/me", requireUser, (req, res) => {
  res.json(publicUser(req.user));
});
