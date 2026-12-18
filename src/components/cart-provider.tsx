"use client";

import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { getProductById, type Product } from "@/data/products";

export interface CartItem {
  productId: string;
  quantity: number;
}

export interface DetailedCartLine {
  product: Product;
  quantity: number;
  lineTotal: number;
}

interface CartContextValue {
  items: CartItem[];
  lines: DetailedCartLine[];
  hydrated: boolean;
  isOpen: boolean;
  count: number;
  subtotal: number;
  weightKg: number;
  openCart: () => void;
  closeCart: () => void;
  addItem: (productId: string, quantity?: number, options?: { open?: boolean }) => void;
  removeItem: (productId: string) => void;
  setQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
}

const STORAGE_KEY = "iroko-cart-v1";
const MAX_PER_LINE = 20;
const EMPTY_ITEMS: CartItem[] = [];

const CartContext = createContext<CartContextValue | null>(null);

function maxQuantityFor(product: Product): number {
  return Math.max(1, Math.min(product.stock, MAX_PER_LINE));
}

function sanitizeStoredItems(value: unknown): CartItem[] {
  if (!Array.isArray(value)) return EMPTY_ITEMS;
  const merged = new Map<string, number>();
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const productId = (entry as { productId?: unknown }).productId;
    const quantity = (entry as { quantity?: unknown }).quantity;
    if (typeof productId !== "string" || typeof quantity !== "number" || !Number.isFinite(quantity)) continue;
    const product = getProductById(productId);
    if (!product) continue;
    const next = (merged.get(product.id) ?? 0) + Math.floor(quantity);
    merged.set(product.id, Math.max(1, Math.min(next, maxQuantityFor(product))));
  }
  return merged.size === 0
    ? EMPTY_ITEMS
    : Array.from(merged, ([productId, quantity]) => ({ productId, quantity }));
}

/* -------------------------------------------------------------------------- */
/*  Tiny external store backed by localStorage (shared across components)     */
/* -------------------------------------------------------------------------- */

let cartItems: CartItem[] | null = null;
const listeners = new Set<() => void>();
let storageBound = false;

function readStoredItems(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_ITEMS;
    return sanitizeStoredItems(JSON.parse(raw));
  } catch {
    return EMPTY_ITEMS;
  }
}

function getClientItems(): CartItem[] {
  if (cartItems === null) cartItems = readStoredItems();
  return cartItems;
}

function getServerItems(): CartItem[] {
  return EMPTY_ITEMS;
}

function getClientHydrated(): boolean {
  // Reading the snapshot initialises the module store from localStorage on the client.
  getClientItems();
  return true;
}

function getServerHydrated(): boolean {
  return false;
}

function emitChange(): void {
  for (const listener of listeners) listener();
}

function onStorage(event: StorageEvent): void {
  if (event.key !== STORAGE_KEY) return;
  cartItems = readStoredItems();
  emitChange();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (typeof window !== "undefined" && !storageBound) {
    window.addEventListener("storage", onStorage);
    storageBound = true;
  }
  return () => {
    listeners.delete(listener);
  };
}

function commitItems(next: CartItem[]): void {
  cartItems = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage may be full or blocked; the cart still works for this visit.
  }
  emitChange();
}

function updateItems(updater: (previous: CartItem[]) => CartItem[]): void {
  const previous = getClientItems();
  const next = updater(previous);
  if (next !== previous) commitItems(next);
}

export function CartProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const items = useSyncExternalStore(subscribe, getClientItems, getServerItems);
  const hydrated = useSyncExternalStore(subscribe, getClientHydrated, getServerHydrated);
  // Tie the open drawer to the pathname it was opened on, so navigation closes it without an effect.
  const [openPath, setOpenPath] = useState<string | null>(null);
  const isOpen = openPath === pathname;

  useEffect(() => {
    if (!isOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenPath(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen]);

  const openCart = useCallback(() => setOpenPath(pathname), [pathname]);
  const closeCart = useCallback(() => setOpenPath(null), []);

  const addItem = useCallback((productId: string, quantity = 1, options?: { open?: boolean }) => {
    const product = getProductById(productId);
    if (!product) return;
    updateItems((prev) => {
      const existing = prev.find((item) => item.productId === product.id);
      const nextQty = Math.min(
        (existing?.quantity ?? 0) + Math.max(1, Math.floor(quantity)),
        maxQuantityFor(product),
      );
      if (existing) {
        if (existing.quantity === nextQty) return prev;
        return prev.map((item) => (item.productId === product.id ? { ...item, quantity: nextQty } : item));
      }
      return [...prev, { productId: product.id, quantity: nextQty }];
    });
    if (options?.open !== false) setOpenPath(pathname);
  }, [pathname]);

  const removeItem = useCallback((productId: string) => {
    updateItems((prev) => {
      if (!prev.some((item) => item.productId === productId)) return prev;
      return prev.filter((item) => item.productId !== productId);
    });
  }, []);

  const setQuantity = useCallback((productId: string, quantity: number) => {
    const product = getProductById(productId);
    if (!product) return;
    updateItems((prev) => {
      const existing = prev.find((item) => item.productId === productId);
      if (!existing) return prev;
      if (quantity <= 0) return prev.filter((item) => item.productId !== productId);
      const capped = Math.min(Math.floor(quantity), maxQuantityFor(product));
      if (capped === existing.quantity) return prev;
      return prev.map((item) => (item.productId === productId ? { ...item, quantity: capped } : item));
    });
  }, []);

  const clearCart = useCallback(() => {
    updateItems((prev) => (prev.length === 0 ? prev : EMPTY_ITEMS));
  }, []);

  const lines = useMemo<DetailedCartLine[]>(() => {
    return items.flatMap((item) => {
      const product = getProductById(item.productId);
      if (!product) return [];
      return [{ product, quantity: item.quantity, lineTotal: product.price * item.quantity }];
    });
  }, [items]);

  const count = useMemo(() => lines.reduce((sum, line) => sum + line.quantity, 0), [lines]);
  const subtotal = useMemo(() => lines.reduce((sum, line) => sum + line.lineTotal, 0), [lines]);
  const weightKg = useMemo(
    () => Math.round(lines.reduce((sum, line) => sum + line.product.weightKg * line.quantity, 0) * 100) / 100,
    [lines],
  );

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      lines,
      hydrated,
      isOpen,
      count,
      subtotal,
      weightKg,
      openCart,
      closeCart,
      addItem,
      removeItem,
      setQuantity,
      clearCart,
    }),
    [
      items,
      lines,
      hydrated,
      isOpen,
      count,
      subtotal,
      weightKg,
      openCart,
      closeCart,
      addItem,
      removeItem,
      setQuantity,
      clearCart,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used inside CartProvider");
  return context;
}
