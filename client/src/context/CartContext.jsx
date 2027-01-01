import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { cartApi } from '../api';
import { useAuth } from './AuthContext';

const CartContext = createContext(null);

const EMPTY_CART = { items: [], totals: { saleSubtotal: 0, rentalSubtotal: 0, depositTotal: 0, grandTotal: 0 } };

export function CartProvider({ children }) {
  const { user } = useAuth();
  const [cart, setCart] = useState(EMPTY_CART);
  const [loading, setLoading] = useState(false);
  const reqIdRef = useRef(0);

  const refreshCart = useCallback(async (force = false) => {
    if (!user && !force) {
      reqIdRef.current += 1;
      setCart(EMPTY_CART);
      return;
    }
    const reqId = ++reqIdRef.current;
    setLoading(true);
    try {
      const res = await cartApi.get();
      if (reqId === reqIdRef.current) {
        setCart(res.data.data || EMPTY_CART);
      }
    } catch {
      if (reqId === reqIdRef.current) {
        setCart(EMPTY_CART);
      }
    } finally {
      if (reqId === reqIdRef.current) {
        setLoading(false);
      }
    }
  }, [user]);

  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  const itemCount = (cart.items || []).reduce((sum, i) => sum + Number(i.quantity || 0), 0);

  return (
    <CartContext.Provider value={{ cart, setCart, loading, itemCount, refreshCart }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
