import mongoose, { Schema } from "mongoose";

export const addressFields = {
  fullName: { type: String, required: true, trim: true },
  phone: { type: String, required: true, trim: true },
  addressLine: { type: String, required: true, trim: true },
  city: { type: String, required: true, trim: true },
  state: { type: String, required: true, trim: true },
  pincode: { type: String, required: true, trim: true, match: [/^\d{6}$/, "Pincode must be 6 digits"] },
  country: { type: String, default: "India" },
  isDefault: { type: Boolean, default: false },
};

const addressSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    ...addressFields,
  },
  { timestamps: true }
);

export const Address = mongoose.models.Address || mongoose.model("Address", addressSchema);
