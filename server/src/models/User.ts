import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const userSchema = new Schema({
  username: { type: String, required: true, unique: true, trim: true, lowercase: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['admin', 'customer'], required: true },
  displayName: { type: String, required: true, trim: true },
  active: { type: Boolean, default: true }
}, { timestamps: true });

export type UserDocument = InferSchemaType<typeof userSchema> & mongoose.Document;
export default mongoose.model('User', userSchema);
