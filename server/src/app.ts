import express, {
  type NextFunction,
  type Request,
  type Response,
} from "express";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { ZodError } from "zod";
import { authRouter } from "./routes/auth.js";
import { MulterError } from "multer";
import { extract as realExtract } from "./extract.js";
import { invoicesRouter } from "./routes/invoices.js";

export function createApp(extract = realExtract) {
  const app = express();
  app.use(helmet());
  app.use(express.json());
  app.use(cookieParser());

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.use("/api/auth", authRouter);

  app.use("/api/invoices", invoicesRouter(extract));

  app.use((_req, res) => {
    res.status(404).json({ error: "Not found" });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ZodError) {
      const issue = err.issues[0];
      const field = issue.path.join(".");
      return res
        .status(400)
        .json({ error: field ? `${field}: ${issue.message}` : issue.message });
    }
    if (err instanceof MulterError) {
      const tooBig = err.code === "LIMIT_FILE_SIZE";
      return res
        .status(400)
        .json({ error: tooBig ? "The file must be under 2 MB" : err.message });
    }
    console.error(err);
    res.status(500).json({ error: "Something went wrong" });
  });

  return app;
}
