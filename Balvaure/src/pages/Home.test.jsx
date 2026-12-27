import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const authState = vi.hoisted(() => ({ user: null, authLoading: false }));

vi.mock("../context/StoreContext.jsx", () => ({
  useAuth: () => ({
    user: authState.user,
    authLoading: authState.authLoading,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    setUser: vi.fn(),
  }),
  useShop: () => ({
    toggleWishlist: vi.fn(async () => {}),
    isWishlisted: () => false,
    addToCart: vi.fn(async () => {}),
  }),
  useToast: () => ({ success: vi.fn(), error: vi.fn() }),
}));

vi.mock("../lib/api.js", () => ({
  api: { get: vi.fn(async () => ({ data: { data: { items: [], products: [] } } })) },
  apiErrorMessage: (err, fallback) => fallback || "error",
  shippingFor: () => 0,
  FREE_SHIPPING_THRESHOLD: 999,
  SHIPPING_FEE: 79,
}));

import Home from "./Home.jsx";

const renderHome = () =>
  render(
    <MemoryRouter>
      <Home />
    </MemoryRouter>
  );

beforeEach(() => {
  authState.user = null;
  authState.authLoading = false;
});

describe("Home guest-only signup promo", () => {
  it("shows the first-order promo to guests", () => {
    renderHome();
    expect(screen.getByText("First order? Take 10% off")).toBeInTheDocument();
    expect(screen.getByText("Create your account")).toBeInTheDocument();
  });

  it("hides the promo from authenticated users", () => {
    authState.user = { _id: "u1", username: "pourush_7982", email: "p@test.com" };
    renderHome();
    expect(screen.queryByText("First order? Take 10% off")).not.toBeInTheDocument();
    expect(screen.queryByText("Create your account")).not.toBeInTheDocument();
  });

  it("does not flash the promo while the session probe is loading", () => {
    authState.authLoading = true;
    renderHome();
    expect(screen.queryByText("First order? Take 10% off")).not.toBeInTheDocument();
  });
});
