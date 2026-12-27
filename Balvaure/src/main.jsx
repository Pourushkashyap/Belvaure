import { StrictMode, Suspense, lazy } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, Navigate, RouterProvider, useLocation } from "react-router-dom";
import "./index.css";
import App from "./App.jsx";
import { StoreProviders, useAuth } from "./context/StoreContext.jsx";
import { Spinner } from "./components/ui.jsx";
import Home from "./pages/Home.jsx";
import Shop from "./pages/Shop.jsx";
import ProductDetail from "./pages/ProductDetail.jsx";
import Auth from "./pages/Auth.jsx";
import Cart from "./pages/Cart.jsx";
import WishlistPage from "./pages/WishlistPage.jsx";
import StaticPage, { NotFoundPage } from "./pages/Static.jsx";

const Checkout = lazy(() => import("./pages/Checkout.jsx"));
const Account = lazy(() => import("./pages/Account.jsx"));
const Admin = lazy(() => import("./pages/Admin.jsx"));

function ProtectedRoute({ children }) {
  const { user, authLoading } = useAuth();
  const location = useLocation();
  if (authLoading) {
    return (
      <main className="px-4 py-16">
        <Spinner label="Checking your session…" />
      </main>
    );
  }
  if (!user) {
    return (
      <Navigate
        to={`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`}
        replace
      />
    );
  }
  return children;
}

const withSuspense = (element) => (
  <Suspense fallback={<main className="px-4 py-16"><Spinner label="Loading…" /></main>}>
    {element}
  </Suspense>
);

const router = createBrowserRouter([
  {
    path: "/",
    element: <App />,
    children: [
      { path: "/", element: <Home /> },
      { path: "/shop/:slug", element: <Shop mode="category" /> },
      { path: "/search", element: <Shop mode="search" /> },
      { path: "/product/:id", element: <ProductDetail /> },
      { path: "/login", element: <Auth defaultMode="login" /> },
      { path: "/register", element: <Auth defaultMode="register" /> },
      { path: "/bag", element: <Cart /> },
      { path: "/wishlist", element: <WishlistPage /> },
      { path: "/checkout", element: <ProtectedRoute>{withSuspense(<Checkout />)}</ProtectedRoute> },
      { path: "/account", element: <ProtectedRoute>{withSuspense(<Account />)}</ProtectedRoute> },
      { path: "/admin", element: <ProtectedRoute>{withSuspense(<Admin />)}</ProtectedRoute> },
      { path: "/about", element: <StaticPage page="about" /> },
      { path: "/contact", element: <StaticPage page="contact" /> },
      { path: "/faq", element: <StaticPage page="faq" /> },
      { path: "/privacy", element: <StaticPage page="privacy" /> },
      { path: "/terms", element: <StaticPage page="terms" /> },
      { path: "/shipping", element: <StaticPage page="shipping" /> },
      { path: "/returns", element: <StaticPage page="returns" /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <StoreProviders>
      <RouterProvider router={router} />
    </StoreProviders>
  </StrictMode>
);
