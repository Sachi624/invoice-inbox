import {
  Schema,
  model,
  type HydratedDocument,
  type InferSchemaType,
} from "mongoose";

const userSchema = new Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true, select: false },
});

export const User = model("User", userSchema);

export type UserDoc = HydratedDocument<InferSchemaType<typeof userSchema>>;
