// src/pages/dashboard/Productforcash.tsx
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Search,
  UserCheck,
  AlertTriangle,
  ShoppingCart,
  PackageX,
  Plus,
  Minus,
  Trash2,
  Loader2,
  CheckCircle2,
  XCircle,
  FileText,
} from "lucide-react";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { useToast } from "@/components/ui/use-toast";
import { API_BASE_URL } from "@/apiConfig";

const API = import.meta.env.VITE_API_BASE_URL || "";

// ─── types ────────────────────────────────────────────────────
type CustomerStatus = {
  isLap: boolean;
  hasArrears: boolean;
  arrearsAmount: number;
  loanBalance: number;
  weeksElapsed: number;
  weekPayment: number;
  hasActiveProductLoan: boolean;
  productLoanDetails: any;
};

type CustomerInfo = {
  nic: string;
  name: string | null;
  customer_code: string | null;
  loan_code: string | null;
  bname: string | null;
  center: string | null;
  ccode: string | null;
};

type Product = {
  id: number;
  product_id: string;
  name: string;
  price: number;
  care_fee: number;
  stock: number;
  category?: string;
  product_weight?: string;
  images?: string | null;
  availability: "in_stock" | "low_stock" | "out_of_stock";
};

type PendingItem = {
  product: Product;
  quantity: number;
  mode: "cart" | "request";
};

// ─── tiny fetch helper ───────────────────────────────────────
async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
    ...init,
  });
  const json = await res.json();
  if (!res.ok || json.success === false) {
    throw new Error(json.error || `Request failed (${res.status})`);
  }
  return json as T;
}

// ─── component ────────────────────────────────────────────────
export default function Productforcash() {
  const { toast } = useToast();

  // step 1 — NIC
  const [nic, setNic] = useState("");
  const [checking, setChecking] = useState(false);
  const [customer, setCustomer] = useState<CustomerInfo | null>(null);
  const [status, setStatus] = useState<CustomerStatus | null>(null);
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [reason, setReason] = useState<string>("");

  // step 2 — products
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [productSearch, setProductSearch] = useState("");
  const [category, setCategory] = useState("");

  // step 3 — pending list
  const [pending, setPending] = useState<PendingItem[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const createdByID = useMemo(() => {
    try {
      const raw = localStorage.getItem("user");
      const u = raw ? JSON.parse(raw) : null;
      return u?.id || "cashier";
    } catch {
      return "cashier";
    }
  }, []);
  const CreatedByName = useMemo(() => {
    try {
      const raw = localStorage.getItem("user");
      const u = raw ? JSON.parse(raw) : null;
      return u?.name || u?.username || "cashier";
    } catch {
      return "cashier";
    }
  }, []);

  // ── step 1: check NIC ───────────────────────────────────────
  const handleCheckNic = useCallback(
    async (e?: React.FormEvent) => {
      e?.preventDefault();
      const clean = nic.trim().toUpperCase();
      if (!clean) {
        toast({ title: "Enter a NIC first", variant: "destructive" });
        return;
      }
      setChecking(true);
      setCustomer(null);
      setStatus(null);
      setAllowed(null);
      setReason("");
      setPending([]);

      try {
        const data = await api<{
          customer: CustomerInfo;
          status: CustomerStatus;
          allowed: boolean;
          reason: string;
        }>(
          `${API_BASE_URL}/cash-cart/check-customer/${encodeURIComponent(clean)}`,
        );

        setCustomer(data.customer);
        setStatus(data.status);
        setAllowed(data.allowed);
        setReason(data.reason);

        if (data.allowed) {
          // fetch products right away
          loadProducts();
        }
      } catch (err: any) {
        toast({
          title: "Customer lookup failed",
          description: err.message,
          variant: "destructive",
        });
      } finally {
        setChecking(false);
      }
    },
    [nic, toast],
  );

  // ── step 2: load products ───────────────────────────────────
  const loadProducts = useCallback(async () => {
    setLoadingProducts(true);
    try {
      const q = new URLSearchParams();
      if (productSearch) q.set("search", productSearch);
      if (category) q.set("category", category);
      const data = await api<{ data: Product[] }>(
        `${API_BASE_URL}/cash-cart/products?${q.toString()}`,
      );
      setProducts(data.data);
    } catch (err: any) {
      toast({
        title: "Failed to load products",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setLoadingProducts(false);
    }
  }, [productSearch, category, toast]);

  useEffect(() => {
    if (allowed) {
      const t = setTimeout(loadProducts, 250);
      return () => clearTimeout(t);
    }
  }, [allowed, loadProducts]);

  // ── step 3: add to pending list ─────────────────────────────
  const addItem = (p: Product) => {
    if (p.availability === "out_of_stock") {
      setPending((prev) => {
        const idx = prev.findIndex(
          (x) => x.product.id === p.id && x.mode === "request",
        );
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = { ...copy[idx], quantity: copy[idx].quantity + 1 };
          return copy;
        }
        return [...prev, { product: p, quantity: 1, mode: "request" }];
      });
      return;
    }

    // if the same product is already pending in cart mode → bump quantity
    setPending((prev) => {
      const idx = prev.findIndex(
        (x) => x.product.id === p.id && x.mode === "cart",
      );
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], quantity: copy[idx].quantity + 1 };
        return copy;
      }
      return [...prev, { product: p, quantity: 1, mode: "cart" }];
    });
  };

  const changeQty = (idx: number, delta: number) => {
    setPending((prev) => {
      const copy = [...prev];
      const cur = copy[idx];
      const next = Math.max(1, cur.quantity + delta);
      // if the cart-mode quantity exceeds stock, auto-switch to request
      if (cur.mode === "cart" && cur.product.stock < next) {
        copy[idx] = { ...cur, mode: "request", quantity: next };
      } else {
        copy[idx] = { ...cur, quantity: next };
      }
      return copy;
    });
  };

  const removeItem = (idx: number) => {
    setPending((prev) => prev.filter((_, i) => i !== idx));
  };

  // totals
  const subtotal = pending
    .filter((x) => x.mode === "cart")
    .reduce((s, x) => s + x.product.price * x.quantity, 0);
  const requestTotal = pending
    .filter((x) => x.mode === "request")
    .reduce((s, x) => s + x.product.price * x.quantity, 0);

  // ── step 4: submit ──────────────────────────────────────────
  const handleConfirmSubmit = async () => {
    if (!pending.length || !customer) return;
    setSubmitting(true);
    try {
      const payload = {
        customer_nic: customer.nic,
        created_by: createdByID,
        createdByName: CreatedByName,
        doc_fee: 0,
        // optional — server computes subtotal from cart-mode items, but
        // sending the grand total lets the server sanity-check or store it
        grand_total: subtotal + requestTotal,
        items: pending.map((x) => ({
          product_id: x.product.id,
          quantity: x.quantity,
          mode: x.mode,
        })),
      };
      const data = await api<{
        cart_id: number;
        subtotal: number;
        total: number;
        items: any[];
      }>(`${API_BASE_URL}/cash-cart/add`, {
        method: "POST",
        body: JSON.stringify(payload),
      });

      toast({
        title: "Saved",
        description: `Cart #${data.cart_id} saved — total Rs. ${data.total.toLocaleString()}`,
      });

      // reset the pending list (cart items are now persisted)
      setPending([]);
      setConfirmOpen(false);
    } catch (err: any) {
      toast({
        title: "Submit failed",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  // Convenience: first usable image or null

  // ── render ──────────────────────────────────────────────────
  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center gap-3">
        <ShoppingCart className="w-6 h-6" />
        <h1 className="text-2xl font-semibold">Products for Cash</h1>
      </div>

      {/* ── Step 1: NIC lookup ─────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserCheck className="w-5 h-5" />
            Customer Lookup
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCheckNic} className="flex gap-2">
            <Input
              placeholder="Enter NIC (e.g. 123456789V or 123456789012)"
              value={nic}
              onChange={(e) => setNic(e.target.value.toUpperCase())}
              className="max-w-sm"
            />
            <Button type="submit" disabled={checking}>
              {checking ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Checking…
                </>
              ) : (
                <>
                  <Search className="w-4 h-4 mr-2" />
                  Check
                </>
              )}
            </Button>
          </form>

          {customer && (
            <div className="mt-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <div className="text-xs text-muted-foreground">Name</div>
                <div className="font-medium">{customer.name || "-"}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">
                  Customer Code
                </div>
                <div className="font-mono text-sm">
                  {customer.customer_code || "-"}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">
                  Branch / Center
                </div>
                <div className="font-medium">
                  {customer.bname || "-"} / {customer.center || "-"}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">NIC</div>
                <div className="font-mono text-sm">{customer.nic}</div>
              </div>
            </div>
          )}

          {/* status badges */}
          {status && (
            <div className="mt-4 flex flex-wrap gap-2">
              {status.isLap ? (
                <Badge variant="destructive" className="gap-1">
                  <XCircle className="w-3 h-3" /> LAP (Past Due)
                </Badge>
              ) : (
                <Badge
                  variant="success"
                  className="gap-1 bg-green-100 text-green-800"
                >
                  <CheckCircle2 className="w-3 h-3" /> Active Loan
                </Badge>
              )}

              {status.hasArrears ? (
                <Badge variant="destructive" className="gap-1">
                  <AlertTriangle className="w-3 h-3" />
                  Arrears Rs. {status.arrearsAmount.toLocaleString()}
                </Badge>
              ) : (
                <Badge className="bg-green-100 text-green-800">
                  No Arrears
                </Badge>
              )}

              {status.hasActiveProductLoan && (
                <Badge variant="destructive" className="gap-1">
                  <PackageX className="w-3 h-3" /> Active Product Loan
                </Badge>
              )}

              <Badge variant="outline">
                Balance Rs. {Number(status.loanBalance).toLocaleString()}
              </Badge>
              <Badge variant="outline">
                Weekly Rs. {Number(status.weekPayment).toLocaleString()}
              </Badge>
              <Badge variant="outline">
                {status.weeksElapsed} week{status.weeksElapsed !== 1 ? "s" : ""}{" "}
                elapsed
              </Badge>
            </div>
          )}

          {allowed === false && (
            <div className="mt-4 p-3 rounded-md bg-red-50 border border-red-200 text-red-800 text-sm">
              <strong>Cannot add to cart:</strong> {reason}
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── Step 2: products + pending list ────────────────── */}
      {allowed && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* products list */}
          <Card className="xl:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>Available Products</span>
                <div className="flex gap-2">
                  <Input
                    placeholder="Search products…"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    className="w-48"
                  />
                  <Input
                    placeholder="Category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-32"
                  />
                </div>
              </CardTitle>
            </CardHeader>
            <CardContent className="max-h-[70vh] overflow-y-auto">
              {loadingProducts ? (
                <div className="flex justify-center py-10">
                  <Loader2 className="w-6 h-6 animate-spin" />
                </div>
              ) : products.length === 0 ? (
                <div className="text-center text-muted-foreground py-10">
                  No products found
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {products.map((p) => (
                    <ProductCard
                      key={p.id}
                      product={p}
                      onAdd={() => addItem(p)}
                    />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* pending list */}
          <Card>
            <CardHeader>
              <CardTitle>Cart / Request</CardTitle>
            </CardHeader>
            <CardContent>
              {pending.length === 0 ? (
                <div className="text-sm text-muted-foreground py-6 text-center">
                  No items yet — add products from the left
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Product</TableHead>
                      <TableHead className="w-24">Qty</TableHead>
                      <TableHead className="w-24 text-right">Total</TableHead>
                      <TableHead className="w-8" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pending.map((x, idx) => (
                      <TableRow key={`${x.product.id}-${x.mode}`}>
                        <TableCell>
                          <div className="font-medium text-sm">
                            {x.product.name}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {x.product.product_id}
                            {x.mode === "request" && (
                              <Badge
                                variant="destructive"
                                className="ml-2 text-[10px] px-1 py-0"
                              >
                                Request
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Button
                              size="icon"
                              variant="outline"
                              className="h-6 w-6"
                              onClick={() => changeQty(idx, -1)}
                            >
                              <Minus className="w-3 h-3" />
                            </Button>
                            <span className="text-sm w-6 text-center">
                              {x.quantity}
                            </span>
                            <Button
                              size="icon"
                              variant="outline"
                              className="h-6 w-6"
                              onClick={() => changeQty(idx, 1)}
                            >
                              <Plus className="w-3 h-3" />
                            </Button>
                          </div>
                        </TableCell>
                        <TableCell className="text-right text-sm">
                          {(x.product.price * x.quantity).toLocaleString()}
                        </TableCell>
                        <TableCell>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => removeItem(idx)}
                          >
                            <Trash2 className="w-4 h-4 text-red-500" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}

              {pending.length > 0 && (
                <div className="mt-4 border-t pt-3 space-y-1 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Cart subtotal</span>
                    <span>Rs. {subtotal.toLocaleString()}</span>
                  </div>
                  {requestTotal > 0 && (
                    <div className="flex justify-between text-amber-700">
                      <span>Request total (not charged now)</span>
                      <span>Rs. {requestTotal.toLocaleString()}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-semibold text-base mt-2 pt-2 border-t">
                    <span>Total</span>
                    {/* ── changed: cart + request + (doc_fee if any) ── */}
                    <span>
                      Rs. {(subtotal + requestTotal).toLocaleString()}
                    </span>
                  </div>
                  {requestTotal > 0 && (
                    <div className="text-xs text-muted-foreground">
                      Charge now: Rs. {subtotal.toLocaleString()} · Requested:
                      Rs. {requestTotal.toLocaleString()}
                    </div>
                  )}
                </div>
              )}

              <Button
                className="w-full mt-4"
                disabled={pending.length === 0 || submitting}
                onClick={() => setConfirmOpen(true)}
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Saving…
                  </>
                ) : (
                  "Save Cart"
                )}
              </Button>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ── Confirm dialog ─────────────────────────────────── */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm</DialogTitle>
          </DialogHeader>
          <div className="space-y-2 text-sm">
            <p>
              <strong>{pending.filter((x) => x.mode === "cart").length}</strong>{" "}
              cart item(s) and{" "}
              <strong>
                {pending.filter((x) => x.mode === "request").length}
              </strong>{" "}
              request item(s) will be saved for{" "}
              <strong>{customer?.name || customer?.nic}</strong>.
            </p>
            <p className="text-muted-foreground">
              Cart total: <strong>Rs. {subtotal.toLocaleString()}</strong>
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleConfirmSubmit} disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Saving…
                </>
              ) : (
                "Confirm & Save"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// Turn whatever `images` is (string | JSON string | array | null) into an array of URLs
function parseImages(images: unknown): string[] {
  if (!images) return [];

  // Already an array
  if (Array.isArray(images)) {
    return images.filter((x): x is string => typeof x === "string" && !!x);
  }

  // String — try JSON first, fall back to "single URL"
  if (typeof images === "string") {
    const trimmed = images.trim();
    if (!trimmed) return [];

    if (trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed
            .map((x) => (typeof x === "string" ? x.trim() : ""))
            .filter(Boolean);
        }
      } catch {
        // fall through — treat as a single URL
      }
    }

    return [trimmed];
  }

  return [];
}

function primaryImage(images: unknown): string | null {
  const list = parseImages(images);
  return list.length ? list[0] : null;
}
// ─── Product card ────────────────────────────────────────────
function ProductCard({
  product,
  onAdd,
}: {
  product: Product;
  onAdd: () => void;
}) {
  const unavailable = product.availability === "out_of_stock";
  const low = product.availability === "low_stock";
  const img = primaryImage(product.images);

  return (
    <div className="border rounded-lg p-3 flex gap-3 hover:shadow-sm transition-shadow">
      <div className="w-16 h-16 bg-muted rounded flex items-center justify-center overflow-hidden flex-shrink-0">
        {img ? (
          <img
            src={img}
            alt={product.name}
            className="w-full h-full object-cover"
            onError={(e) => {
              // hide broken image so the fallback icon shows
              (e.currentTarget as HTMLImageElement).style.display = "none";
            }}
          />
        ) : (
          <ShoppingCart className="w-6 h-6 text-muted-foreground" />
        )}
      </div>

      <div className="flex-1 min-w-0">
        <div className="font-medium text-sm truncate">{product.name}</div>
        <div className="text-xs text-muted-foreground font-mono">
          {product.product_id}
        </div>
        <div className="text-sm mt-1">
          Rs. {product.price.toLocaleString()}
          {product.care_fee > 0 && (
            <span className="text-xs text-muted-foreground ml-1">
              + care fee Rs. {product.care_fee.toLocaleString()}
            </span>
          )}
        </div>
        <div className="mt-1">
          {unavailable ? (
            <Badge variant="destructive" className="text-[10px]">
              Out of stock
            </Badge>
          ) : low ? (
            <Badge
              variant="outline"
              className="text-[10px] border-amber-400 text-amber-700"
            >
              Low stock ({product.stock})
            </Badge>
          ) : (
            <Badge
              variant="outline"
              className="text-[10px] border-green-400 text-green-700"
            >
              In stock ({product.stock})
            </Badge>
          )}
        </div>
      </div>

      <div className="flex flex-col justify-center">
        <Button
          size="sm"
          onClick={onAdd}
          variant={unavailable ? "outline" : "default"}
        >
          {unavailable ? (
            <>
              <FileText className="w-3 h-3 mr-1" />
              Request
            </>
          ) : (
            <>
              <Plus className="w-3 h-3 mr-1" />
              Add
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
