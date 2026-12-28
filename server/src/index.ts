import { createApp } from "./app.js";
import { connectDb } from "./db.js";

const { MONGO_URI, JWT_SECRET, PORT = "4000" } = process.env;
if (!MONGO_URI || !JWT_SECRET)
  throw new Error("Set MONGO_URI and JWT_SECRET first.");

await connectDb(MONGO_URI);
createApp().listen(Number(PORT), () => {
  console.log(`Server on http://localhost:${PORT}`);
});
