import { User } from "../model/User.js";
import { Product } from "../model/Product.js";
import { Order } from "../model/Order.js";
import { ApiError } from "../utils/Apierror.js";
import { ApiResponse } from "../utils/Apiresponse.js";
import { asyncHandler } from "../utils/Asynchandler.js";
import { safeUser } from "../services/token.service.js";

export const getDashboardStats = asyncHandler(async (req, res) => {
  const [totalUsers, totalProducts, totalOrders, revenueAgg, pendingOrders, lowStock, recentOrders] =
    await Promise.all([
      User.countDocuments({ role: "user" }),
      Product.countDocuments({ isActive: true }),
      Order.countDocuments({}),
      Order.aggregate([
        { $match: { paymentStatus: "paid" } },
        { $group: { _id: null, total: { $sum: "$total" } } },
      ]),
      Order.countDocuments({ status: { $in: ["Placed", "Processing", "PaymentPending"] } }),
      Product.find({ isActive: true, "sizes.stock": { $lt: 5 } })
        .select("name sizes")
        .populate("brand", "name")
        .limit(20),
      Order.find({}).populate("user", "username email").sort({ createdAt: -1 }).limit(8),
    ]);

  const [bestSellers, categoryPerformance, salesByMonth] = await Promise.all([
    Order.aggregate([
      { $unwind: "$items" },
      { $group: { _id: "$items.product", name: { $first: "$items.name" }, qty: { $sum: "$items.quantity" }, revenue: { $sum: { $multiply: ["$items.price", "$items.quantity"] } } } },
      { $sort: { qty: -1 } },
      { $limit: 5 },
    ]),
    Order.aggregate([
      { $unwind: "$items" },
      { $group: { _id: "$items.category", qty: { $sum: "$items.quantity" }, revenue: { $sum: { $multiply: ["$items.price", "$items.quantity"] } } } },
      { $sort: { revenue: -1 } },
    ]),
    Order.aggregate([
      { $match: { createdAt: { $gte: new Date(Date.now() - 180 * 24 * 60 * 60 * 1000) } } },
      { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } }, orders: { $sum: 1 }, revenue: { $sum: "$total" } } },
      { $sort: { _id: 1 } },
    ]),
  ]);

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        totalUsers,
        totalProducts,
        totalOrders,
        totalRevenue: revenueAgg[0]?.total || 0,
        pendingOrders,
        lowStockProducts: lowStock,
        recentOrders,
        bestSellers,
        categoryPerformance,
        salesByMonth,
      },
      "Dashboard stats fetched"
    )
  );
});

export const listUsers = asyncHandler(async (req, res) => {
  const users = await User.find({}).select("-password -refreshToken").sort({ createdAt: -1 }).limit(200);
  return res.status(200).json(new ApiResponse(200, { users: users.map(safeUser) }, "Users fetched"));
});

export const updateUserAdmin = asyncHandler(async (req, res) => {
  if (String(req.params.id) === String(req.user._id) && req.body.isActive === false)
    throw new ApiError(400, "You cannot deactivate your own admin account");
  const updates = {};
  if (req.body.role) updates.role = req.body.role;
  if (req.body.isActive !== undefined) updates.isActive = req.body.isActive;
  const user = await User.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
  if (!user) throw new ApiError(404, "User not found");
  return res.status(200).json(new ApiResponse(200, { user: safeUser(user) }, "User updated"));
});
