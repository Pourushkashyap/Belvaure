import { Address } from "../model/Address.js";
import { ApiError } from "../utils/Apierror.js";
import { ApiResponse } from "../utils/Apiresponse.js";
import { asyncHandler } from "../utils/Asynchandler.js";

export const listAddresses = asyncHandler(async (req, res) => {
  const addresses = await Address.find({ user: req.user._id }).sort({ isDefault: -1, createdAt: -1 });
  return res.status(200).json(new ApiResponse(200, { addresses }, "Addresses fetched"));
});

export const createAddress = asyncHandler(async (req, res) => {
  const data = { ...req.body, user: req.user._id };
  if (data.isDefault) await Address.updateMany({ user: req.user._id }, { isDefault: false });
  else {
    const count = await Address.countDocuments({ user: req.user._id });
    if (count === 0) data.isDefault = true;
  }
  const address = await Address.create(data);
  return res.status(201).json(new ApiResponse(201, { address }, "Address added"));
});

export const updateAddress = asyncHandler(async (req, res) => {
  const existing = await Address.findOne({ _id: req.params.id, user: req.user._id });
  if (!existing) throw new ApiError(404, "Address not found");
  if (req.body.isDefault)
    await Address.updateMany({ user: req.user._id }, { isDefault: false });
  const address = await Address.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });
  return res.status(200).json(new ApiResponse(200, { address }, "Address updated"));
});

export const deleteAddress = asyncHandler(async (req, res) => {
  const deleted = await Address.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!deleted) throw new ApiError(404, "Address not found");
  return res.status(200).json(new ApiResponse(200, {}, "Address deleted"));
});
