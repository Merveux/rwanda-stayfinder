import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { customerApi } from "../services";
import { useAuth } from "./AuthContext";

const WishlistContext = createContext(null);

export function WishlistProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const [ids, setIds] = useState(new Set());
  const navigate = useNavigate();

  useEffect(() => {
    if (!isAuthenticated) { setIds(new Set()); return; }
    customerApi.wishlistIds().then((list) => setIds(new Set(list))).catch(() => {});
  }, [isAuthenticated]);

  const toggle = useCallback(async (propertyId) => {
    if (!isAuthenticated) {
      navigate("/login", { state: { from: window.location.pathname, message: "Log in to save properties." } });
      return;
    }
    const saved = ids.has(propertyId);
    setIds((prev) => { const n = new Set(prev); saved ? n.delete(propertyId) : n.add(propertyId); return n; });
    try {
      saved ? await customerApi.unsave(propertyId) : await customerApi.save(propertyId);
    } catch {
      setIds((prev) => { const n = new Set(prev); saved ? n.add(propertyId) : n.delete(propertyId); return n; });
    }
  }, [ids, isAuthenticated, navigate]);

  return <WishlistContext.Provider value={{ ids, toggle }}>{children}</WishlistContext.Provider>;
}

export const useWishlist = () => useContext(WishlistContext);
