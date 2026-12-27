import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const mocks = vi.hoisted(() => ({
  addToCart: vi.fn(async () => {}),
  toggleWishlist: vi.fn(async () => {}),
}));

vi.mock("../context/StoreContext.jsx", () => ({
  useShop: () => ({
    toggleWishlist: mocks.toggleWishlist,
    isWishlisted: () => false,
    addToCart: mocks.addToCart,
  }),
  useToast: () => ({ success: vi.fn(), error: vi.fn() }),
}));

import ProductCard from "./Card.jsx";

const product = {
  _id: "abc123",
  name: "Oversized Tee",
  brand: { name: "Balvaure" },
  images: ["https://example.com/tee.jpg"],
  price: 899,
  originalPrice: 1499,
  ratingAverage: 4.5,
  ratingCount: 12,
  sizes: [{ label: "M", stock: 5 }],
  isBestseller: true,
};

describe("ProductCard", () => {
  it("renders brand, name, formatted price and discount", () => {
    render(
      <MemoryRouter>
        <ProductCard product={product} />
      </MemoryRouter>
    );
    expect(screen.getByText("Balvaure")).toBeInTheDocument();
    expect(screen.getByText("Oversized Tee")).toBeInTheDocument();
    expect(screen.getByText("₹899")).toBeInTheDocument();
    expect(screen.getByText("₹1,499")).toBeInTheDocument();
    expect(screen.getAllByText("40% OFF").length).toBeGreaterThan(0);
    expect(screen.getByText("BESTSELLER")).toBeInTheDocument();
  });

  it("links to the product detail page", () => {
    render(
      <MemoryRouter>
        <ProductCard product={product} />
      </MemoryRouter>
    );
    const link = screen.getByLabelText("View Oversized Tee");
    expect(link.getAttribute("href")).toBe("/product/abc123");
  });

  it("shows out-of-stock state and hides quick add", () => {
    render(
      <MemoryRouter>
        <ProductCard product={{ ...product, sizes: [{ label: "M", stock: 0 }] }} />
      </MemoryRouter>
    );
    expect(screen.getByText("OUT OF STOCK")).toBeInTheDocument();
    expect(screen.queryByText("Add to Bag")).not.toBeInTheDocument();
  });

  it("calls addToCart when quick-add is clicked", () => {
    render(
      <MemoryRouter>
        <ProductCard product={product} />
      </MemoryRouter>
    );
    fireEvent.click(screen.getByText("Add to Bag"));
    expect(mocks.addToCart).toHaveBeenCalledWith(product, "M", 1);
  });
});
