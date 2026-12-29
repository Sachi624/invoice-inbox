import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { createApp } from "../src/app.js";
import { connectDb } from "../src/db.js";
import type { InvoiceData } from "../src/invoice.js";

process.env.JWT_SECRET = "test-secret";
const answer: InvoiceData = {
  supplier: "Blue Kettle Foods",
  invoiceNumber: "INV-1001",
  invoiceDate: "2026-11-02",
  currency: "USD",
  items: [{ description: "Coffee", quantity: 2, unitPrice: 5, amount: 10 }],
  tax: null,
  total: 10,
};
const fakeAi = vi.fn(async () => answer);
const app = createApp(fakeAi);
let mongo: MongoMemoryServer;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await connectDb(mongo.getUri());
}, 120_000);
beforeEach(async () => {
  fakeAi.mockReset().mockResolvedValue(answer);
  for (const m of Object.values(mongoose.models)) await m.deleteMany({});
});
afterAll(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});

async function login(email = "nadia@shop.test") {
  const agent = request.agent(app);
  await agent
    .post("/api/auth/register")
    .send({ name: "Nadia", email, password: "password123" })
    .expect(201);
  return agent;
}
const pdf = (text = "one") => Buffer.from(`%PDF-1.4 ${text}`);
const upload = (
  agent: ReturnType<typeof request.agent>,
  file = pdf(),
  name = "a.pdf",
) => agent.post("/api/invoices").attach("file", file, name);

test("a clean invoice can be approved and appears in the summary and CSV", async () => {
  const agent = await login();
  const { body } = await upload(agent).expect(201);
  expect(body.issues).toEqual([]);
  await agent.post(`/api/invoices/${body.id}/approve`).expect(200);
  const summary = await agent.get("/api/invoices/summary").expect(200);
  expect(summary.body).toEqual([
    { supplier: "Blue Kettle Foods", currency: "USD", count: 1, total: 10 },
  ]);
  const csv = await agent.get("/api/invoices/export.csv").expect(200);
  expect(csv.text).toContain(
    '"Blue Kettle Foods","INV-1001","2026-11-02","USD","","10"',
  );
});

test("a wrong total blocks approval until a person fixes it", async () => {
  fakeAi.mockResolvedValue({ ...answer, total: 99 });
  const agent = await login();
  const { body } = await upload(agent).expect(201);
  await agent.post(`/api/invoices/${body.id}/approve`).expect(409);
  const fixed = await agent
    .put(`/api/invoices/${body.id}`)
    .send(answer)
    .expect(200);
  expect(fixed.body.aiData.total).toBe(99);
  await agent.post(`/api/invoices/${body.id}/approve`).expect(200);
});

test("the same invoice sent twice is flagged", async () => {
  const agent = await login();
  await upload(agent, pdf("one"), "first.pdf").expect(201);
  const { body } = await upload(agent, pdf("two"), "second.pdf").expect(201);
  expect(body.issues[0].message).toBe("Looks like a duplicate of first.pdf");
});

test("if the AI fails, the upload is kept for typing in by hand", async () => {
  fakeAi.mockRejectedValue(new Error("quota"));
  vi.spyOn(console, "error").mockImplementationOnce(() => {});
  const agent = await login();
  const { body } = await upload(agent).expect(201);
  expect(body.readError).toMatch(/type the details/);
  expect(body.data.total).toBeNull();
});

test("a renamed file that isn't an invoice type is refused", async () => {
  const agent = await login();
  await upload(agent, Buffer.from("<script>"), "invoice.pdf").expect(400);
  await upload(
    agent,
    Buffer.concat([pdf(), Buffer.alloc(3 * 1024 * 1024)]),
  ).expect(400);
  expect(fakeAi).not.toHaveBeenCalled();
});

test("you can't open, change or delete someone else's invoice", async () => {
  const nadia = await login();
  const { body } = await upload(nadia).expect(201);
  const other = await login("other@shop.test");
  await other.get(`/api/invoices/${body.id}/file`).expect(404);
  await other.put(`/api/invoices/${body.id}`).send(answer).expect(404);
  await other.delete(`/api/invoices/${body.id}`).expect(404);
  await request(app).get("/api/invoices").expect(401);
});
