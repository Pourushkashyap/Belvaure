import { Subscriber, ContactMessage } from "../model/Support.js";
import { ApiResponse } from "../utils/Apiresponse.js";
import { asyncHandler } from "../utils/Asynchandler.js";

export const subscribeNewsletter = asyncHandler(async (req, res) => {
  const email = String(req.body.email || "").toLowerCase().trim();
  await Subscriber.findOneAndUpdate({ email }, { email }, { upsert: true, new: true });
  return res.status(200).json(new ApiResponse(200, {}, "Subscribed to the Balvaure newsletter"));
});

export const submitContact = asyncHandler(async (req, res) => {
  const { name, email, subject = "General", message } = req.body;
  await ContactMessage.create({ name, email, subject, message });
  return res.status(201).json(new ApiResponse(201, {}, "Message received. We will reply within 1–2 business days."));
});
