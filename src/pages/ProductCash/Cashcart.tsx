// src/pages/dashboard/Cashcart.tsx
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Loader2,
  Trash2,
  Plus,
  Minus,
  CheckCircle2,
  AlertTriangle,
  ShoppingCart,
  FileText,
  Receipt,
  ArrowLeft,
  Ban,
  ChevronDown,
  ChevronRight,
  User,
  Phone,
  MapPin,
  RefreshCw,
  Search,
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

function parseImage(images: unknown): string | null {
  if (!images) return null;
  if (Array.isArray(images))
    return typeof images[0] === "string" ? images[0] : null;
  if (typeof images === "string") {
    const s = images.trim();
    if (!s) return null;
    if (s.startsWith("[")) {
      try {
        const arr = JSON.parse(s);
        if (Array.isArray(arr) && arr.length && typeof arr[0] === "string")
          return arr[0];
      } catch {
        /* fall through */
      }
    }
    return s;
  }
  return null;
}

// ─── types ────────────────────────────────────────────────
type Customer = {
  cname: string | null;
  customer_code: string | null;
  bname: string | null;
  center: string | null;
  ccode: string | null;
  phone1: string | null;
  phone2: string | null;
  address: string | null;
};

type Cart = {
  id: number;
  customer_nic: string;
  customer_name: string | null;
  branch: string | null;
  center: string | null;
  ccode: string | null;
  status: "draft" | "requested" | "paid" | "cancelled" | "completed";
  subtotal: string | number;
  doc_fee: string | number;
  total: string | number;
  created_by: string | null;
  created_at: string;
};

type CartListItem = Cart & {
  item_count: number;
  request_count: number;
  pending_request_count: number;
  customer: Customer | null;
};

type CartItem = {
  id: number;
  cart_id: number;
  product_id: number;
  product_code: string;
  product_name: string;
  product_image: string | string[] | null;
  unit_price: string | number;
  care_fee: string | number;
  quantity: number;
  total: string | number;
  availability: "in_stock" | "low_stock" | "out_of_stock";
  mode: "cart" | "request";
};

type CashRequest = {
  id: number;
  product_code: string;
  product_name: string;
  quantity: number;
  status: "pending" | "approved" | "rejected" | "fulfilled";
};

const money = (v: string | number | null | undefined) =>
  Number(v || 0).toLocaleString("en-LK", { minimumFractionDigits: 2 });

// ─── current user helper ────────────────────────────────────
function getCurrentUser(): { id?: string | number; name?: string } {
  try {
    const raw = localStorage.getItem("user");
    const u = raw ? JSON.parse(raw) : null;
    return {
      id: u?.id,
      name: u?.name || u?.username || u?.full_name || undefined,
    };
  } catch {
    return {};
  }
}

export default function Cashcart() {
  const { toast } = useToast();

  // view state: 'list' | 'detail'
  const [view, setView] = useState<"list" | "detail">("list");

  // list state
  const [listLoading, setListLoading] = useState(false);
  const [list, setList] = useState<CartListItem[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  // detail state
  const [cart, setCart] = useState<Cart | null>(null);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [items, setItems] = useState<CartItem[]>([]);
  const [requests, setRequests] = useState<CashRequest[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const currentUser = useMemo(getCurrentUser, []);

  // ── list load ─────────────────────────────────────────────
  const loadList = useCallback(async () => {
    setListLoading(true);
    try {
      const q = new URLSearchParams();
      if (currentUser.id) q.set("created_by", currentUser.id.toString());
      if (statusFilter) q.set("status", statusFilter);
      const data = await api<{ data: CartListItem[] }>(
        `${API_BASE_URL}/cash-cart/list?${q.toString()}`,
      );
      setList(data.data);
      // auto-expand all groups initially
      const open: Record<string, boolean> = {};
      for (const c of data.data) open[c.customer_nic] = true;
      setOpenGroups(open);
    } catch (err: any) {
      toast({
        title: "Failed to load carts",
        description: err.message,
        variant: "destructive",
      });
      setList([]);
    } finally {
      setListLoading(false);
    }
  }, [currentUser.name, statusFilter, toast]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  // group by NIC + search filter
  const grouped = useMemo(() => {
    const filtered = list.filter((c) => {
      if (!search.trim()) return true;
      const s = search.trim().toLowerCase();
      return (
        (c.customer_nic || "").toLowerCase().includes(s) ||
        (c.customer?.cname || c.customer_name || "")
          .toLowerCase()
          .includes(s) ||
        (c.customer?.customer_code || "").toLowerCase().includes(s) ||
        String(c.id).includes(s)
      );
    });
    const map = new Map<
      string,
      { nic: string; customer: Customer | null; carts: CartListItem[] }
    >();
    for (const c of filtered) {
      const key = c.customer_nic;
      if (!map.has(key)) {
        map.set(key, { nic: key, customer: c.customer, carts: [] });
      }
      map.get(key)!.carts.push(c);
    }
    return [...map.values()].sort((a, b) => a.nic.localeCompare(b.nic));
  }, [list, search]);

  const toggleGroup = (nic: string) => {
    setOpenGroups((prev) => ({ ...prev, [nic]: !prev[nic] }));
  };

  // ── detail load ───────────────────────────────────────────
  const openCart = useCallback(
    async (cartId: number) => {
      setView("detail");
      setDetailLoading(true);
      try {
        const data = await api<{
          cart: Cart;
          customer: Customer | null;
          items: CartItem[];
          requests: CashRequest[];
        }>(`${API_BASE_URL}/cash-cart/${cartId}`);
        setCart(data.cart);
        setCustomer(data.customer);
        setItems(data.items);
        setRequests(data.requests);
      } catch (err: any) {
        toast({
          title: "Failed to load cart",
          description: err.message,
          variant: "destructive",
        });
        setView("list");
      } finally {
        setDetailLoading(false);
      }
    },
    [toast],
  );

  const backToList = () => {
    setView("list");
    setCart(null);
    setCustomer(null);
    setItems([]);
    setRequests([]);
    loadList();
  };

  // ── derived for detail ─────────────────────────────────────
  const pendingRequests = useMemo(
    () => requests.filter((r) => r.status !== "fulfilled"),
    [requests],
  );
  const canSubmit = useMemo(() => {
    if (!cart || cart.status !== "draft") return false;
    if (items.length === 0) return false;
    if (pendingRequests.length > 0) return false;
    if (
      items.some((i) => i.mode === "cart" && i.availability === "out_of_stock")
    )
      return false;
    return true;
  }, [cart, items, pendingRequests]);

  const cartItems = useMemo(
    () => items.filter((i) => i.mode === "cart"),
    [items],
  );
  const requestItems = useMemo(
    () => items.filter((i) => i.mode === "request"),
    [items],
  );
  const subtotal = useMemo(
    () => cartItems.reduce((s, it) => s + Number(it.total || 0), 0),
    [cartItems],
  );
  const requestTotal = useMemo(
    () => requestItems.reduce((s, it) => s + Number(it.total || 0), 0),
    [requestItems],
  );
  const docFee = Number(cart?.doc_fee || 0);
  const grandTotal = subtotal + requestTotal + docFee;

  // ── actions ──────────────────────────────────────────────
  const removeItem = async (itemId: number) => {
    if (!cart) return;
    try {
      await api(`${API_BASE_URL}/cash-cart/item/${itemId}`, {
        method: "DELETE",
      });
      await openCart(cart.id);
    } catch (err: any) {
      toast({
        title: "Delete failed",
        description: err.message,
        variant: "destructive",
      });
    }
  };

  const changeQty = async (item: CartItem, delta: number) => {
    if (!cart) return;
    if (item.mode === "cart" && item.availability === "out_of_stock") {
      toast({
        title: "Out of stock",
        description: "Cannot change quantity — convert to request first",
        variant: "destructive",
      });
      return;
    }
    try {
      await api(`${API_BASE_URL}/cash-cart/add`, {
        method: "POST",
        body: JSON.stringify({
          customer_nic: cart.customer_nic,
          created_by: cart.created_by || "cashier",
          doc_fee: docFee,
          items: [
            {
              product_id: item.product_id,
              quantity: Math.abs(delta),
              mode: item.mode,
            },
          ],
        }),
      });
      await openCart(cart.id);
    } catch (err: any) {
      toast({
        title: "Update failed",
        description: err.message,
        variant: "destructive",
      });
    }
  };

  const handleConfirmSubmit = async () => {
    if (!cart || !canSubmit) return;
    setSubmitting(true);
    try {
      const data = await api<{
        loan_code: string;
        message: string;
        courier_charge: number;
      }>(`${API_BASE_URL}/cash-cart/submit`, {
        method: "POST",
        body: JSON.stringify({ cart_id: cart.id, created_by: cart.created_by }),
      });
      toast({
        title: "Submitted",
        description: `${data.message} — Loan ${data.loan_code}`,
      });
      setConfirmOpen(false);
      await openCart(cart.id);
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

  // ── RENDER: LIST VIEW ─────────────────────────────────────
  if (view === "list") {
    return (
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <ShoppingCart className="w-6 h-6" />
            <h1 className="text-2xl font-semibold">Cash Carts</h1>
            {currentUser.name && (
              <Badge variant="outline" className="ml-2">
                <User className="w-3 h-3 mr-1" />
                {currentUser.name}
              </Badge>
            )}
          </div>
          <Button variant="outline" onClick={loadList} disabled={listLoading}>
            {listLoading ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <RefreshCw className="w-4 h-4 mr-2" />
            )}
            Refresh
          </Button>
        </div>

        {/* filter bar */}
        <Card>
          <CardContent className="pt-6 flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="w-4 h-4 absolute left-2 top-2.5 text-muted-foreground" />
              <Input
                placeholder="Search by NIC, name, customer code, cart #"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8"
              />
            </div>
            <select
              className="border rounded-md px-3 text-sm bg-background"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All statuses</option>
              <option value="draft">Draft</option>
              <option value="requested">Requested</option>
              <option value="paid">Paid</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </CardContent>
        </Card>

        {/* grouped list */}
        {listLoading && list.length === 0 ? (
          <div className="flex justify-center py-10">
            <Loader2 className="w-6 h-6 animate-spin" />
          </div>
        ) : grouped.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-muted-foreground">
              No carts found
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {grouped.map((g) => {
              const isOpen = !!openGroups[g.nic];
              return (
                <Card key={g.nic}>
                  {/* group header */}
                  <button
                    type="button"
                    onClick={() => toggleGroup(g.nic)}
                    className="w-full text-left"
                  >
                    <CardHeader className="cursor-pointer hover:bg-muted/50 transition-colors">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          {isOpen ? (
                            <ChevronDown className="w-4 h-4" />
                          ) : (
                            <ChevronRight className="w-4 h-4" />
                          )}
                          <div>
                            <div className="font-medium">
                              {g.customer?.cname ||
                                g.carts[0]?.customer_name ||
                                "Unknown customer"}
                            </div>
                            <div className="text-xs text-muted-foreground font-mono flex items-center gap-3">
                              <span>{g.nic}</span>
                              {g.customer?.customer_code && (
                                <span className="flex items-center gap-1">
                                  <User className="w-3 h-3" />
                                  {g.customer.customer_code}
                                </span>
                              )}
                              {g.customer?.bname && (
                                <span className="flex items-center gap-1">
                                  <MapPin className="w-3 h-3" />
                                  {g.customer.bname} /{" "}
                                  {g.customer.center || "-"}
                                </span>
                              )}
                              {g.customer?.phone1 && (
                                <span className="flex items-center gap-1">
                                  <Phone className="w-3 h-3" />
                                  {g.customer.phone1}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <Badge variant="outline">
                          {g.carts.length} cart{g.carts.length !== 1 ? "s" : ""}
                        </Badge>
                      </div>
                    </CardHeader>
                  </button>

                  {/* group body */}
                  {isOpen && (
                    <CardContent className="pt-0">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Cart</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="text-center">Items</TableHead>
                            <TableHead className="text-center">
                              Pending req.
                            </TableHead>
                            <TableHead className="text-right">Total</TableHead>
                            <TableHead>Created</TableHead>
                            <TableHead />
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {g.carts.map((c) => {
                            const pending = Number(
                              c.pending_request_count || 0,
                            );
                            return (
                              <TableRow key={c.id}>
                                <TableCell className="font-mono text-sm">
                                  #{c.id}
                                </TableCell>
                                <TableCell>
                                  <Badge
                                    className={
                                      c.status === "completed"
                                        ? "bg-green-100 text-green-800"
                                        : c.status === "draft"
                                          ? "bg-amber-100 text-amber-800"
                                          : ""
                                    }
                                  >
                                    {c.status}
                                  </Badge>
                                </TableCell>
                                <TableCell className="text-center text-sm">
                                  {c.item_count ?? 0}
                                </TableCell>
                                <TableCell className="text-center text-sm">
                                  {pending > 0 ? (
                                    <Badge
                                      variant="destructive"
                                      className="text-[10px]"
                                    >
                                      {pending}
                                    </Badge>
                                  ) : (
                                    <span className="text-muted-foreground">
                                      0
                                    </span>
                                  )}
                                </TableCell>
                                <TableCell className="text-right font-medium text-sm">
                                  Rs. {money(c.total)}
                                </TableCell>
                                <TableCell className="text-xs text-muted-foreground">
                                  {new Date(c.created_at).toLocaleString()}
                                </TableCell>
                                <TableCell>
                                  <Button
                                    size="sm"
                                    onClick={() => openCart(c.id)}
                                  >
                                    Open
                                  </Button>
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </CardContent>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // ── RENDER: DETAIL VIEW ───────────────────────────────────
  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="outline" size="sm" onClick={backToList}>
          <ArrowLeft className="w-4 h-4 mr-1" />
          All Carts
        </Button>
        <ShoppingCart className="w-5 h-5" />
        <h1 className="text-xl font-semibold">
          {cart ? `Cart #${cart.id}` : "Cart"}
        </h1>
      </div>

      {detailLoading && !cart && (
        <div className="flex justify-center py-10">
          <Loader2 className="w-6 h-6 animate-spin" />
        </div>
      )}

      {cart && (
        <>
          {/* customer card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>Customer</span>
                <Badge
                  className={
                    cart.status === "completed"
                      ? "bg-green-100 text-green-800"
                      : cart.status === "draft"
                        ? "bg-amber-100 text-amber-800"
                        : ""
                  }
                >
                  {cart.status}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <div className="text-xs text-muted-foreground">Name</div>
                <div className="font-medium">
                  {customer?.cname || cart.customer_name || "-"}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">NIC</div>
                <div className="font-mono text-sm">{cart.customer_nic}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">
                  Customer Code
                </div>
                <div className="font-mono text-sm">
                  {customer?.customer_code || "-"}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">
                  Branch / Center
                </div>
                <div className="font-medium">
                  {customer?.bname || cart.branch || "-"} /{" "}
                  {customer?.center || cart.center || "-"}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">CCode</div>
                <div className="text-sm">
                  {customer?.ccode || cart.ccode || "-"}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Phone</div>
                <div className="text-sm">
                  {customer?.phone1 || "-"}
                  {customer?.phone2 ? ` / ${customer.phone2}` : ""}
                </div>
              </div>
              <div className="md:col-span-2">
                <div className="text-xs text-muted-foreground">Address</div>
                <div className="text-sm">{customer?.address || "-"}</div>
              </div>
            </CardContent>
          </Card>

          {/* pending requests warning */}
          {pendingRequests.length > 0 && (
            <div className="p-3 rounded-md bg-amber-50 border border-amber-200 text-amber-900 text-sm flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <div>
                <strong>Cannot submit yet.</strong> The following requested
                products are not yet fulfilled:
                <ul className="list-disc list-inside mt-1">
                  {pendingRequests.map((r) => (
                    <li key={r.id}>
                      {r.product_name} ({r.product_code}) — qty {r.quantity} —{" "}
                      {r.status}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* items + summary */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <Card className="xl:col-span-2">
              <CardHeader>
                <CardTitle>Items</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Product</TableHead>
                      <TableHead>Mode</TableHead>
                      {/* <TableHead className="w-28">Qty</TableHead> */}
                      <TableHead className="text-right">Unit</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead className="w-8" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.map((it) => {
                      const img = parseImage(it.product_image);
                      const out = it.availability === "out_of_stock";
                      return (
                        <TableRow key={it.id}>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <div className="w-10 h-10 bg-muted rounded overflow-hidden flex items-center justify-center flex-shrink-0">
                                {img ? (
                                  <img
                                    src={img}
                                    alt={it.product_name}
                                    className="w-full h-full object-cover"
                                    onError={(e) => {
                                      (
                                        e.currentTarget as HTMLImageElement
                                      ).style.display = "none";
                                    }}
                                  />
                                ) : (
                                  <ShoppingCart className="w-4 h-4 text-muted-foreground" />
                                )}
                              </div>
                              <div>
                                <div className="font-medium text-sm">
                                  {it.product_name}
                                </div>
                                <div className="text-xs text-muted-foreground font-mono">
                                  {it.product_code}
                                </div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            {it.mode === "request" ? (
                              <Badge
                                variant="destructive"
                                className="text-[10px]"
                              >
                                <FileText className="w-3 h-3 mr-1" />
                                Request
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="text-[10px]">
                                Cart
                              </Badge>
                            )}
                            {/* {out && (
                              <Badge className="ml-1 text-[10px] bg-red-100 text-red-800">
                                Out of stock
                              </Badge>
                            )} */}
                          </TableCell>
                          {/* <TableCell>
                            <div className="flex items-center gap-1">
                              <Button
                                size="icon"
                                variant="outline"
                                className="h-6 w-6"
                                disabled={it.mode === "request" || out}
                                onClick={() => changeQty(it, -1)}
                              >
                                <Minus className="w-3 h-3" />
                              </Button>
                              <span className="text-sm w-6 text-center">
                                {it.quantity}
                              </span>
                              <Button
                                size="icon"
                                variant="outline"
                                className="h-6 w-6"
                                disabled={it.mode === "request" || out}
                                onClick={() => changeQty(it, 1)}
                              >
                                <Plus className="w-3 h-3" />
                              </Button>
                            </div>
                          </TableCell> */}
                          <TableCell className="text-right text-sm">
                            Rs. {money(it.unit_price)}
                            {Number(it.care_fee) > 0 && (
                              <div className="text-[10px] text-muted-foreground">
                                + courier Rs. {money(it.care_fee)}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="text-right text-sm font-medium">
                            Rs. {money(it.total)}
                          </TableCell>
                          {/* <TableCell>
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => removeItem(it.id)}
                              disabled={cart.status !== "draft"}
                            >
                              <Trash2 className="w-4 h-4 text-red-500" />
                            </Button>
                          </TableCell> */}
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-1 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Cart items</span>
                    <span>{cartItems.length}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Request items</span>
                    <span>{requestItems.length}</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t">
                    <span className="text-muted-foreground">Cart subtotal</span>
                    <span>Rs. {money(subtotal)}</span>
                  </div>
                  {requestTotal > 0 && (
                    <div className="flex justify-between text-amber-700">
                      <span>Request total (not charged now)</span>
                      <span>Rs. {money(requestTotal)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Document fee</span>
                    <span>Rs. {money(docFee)}</span>
                  </div>
                  <div className="flex justify-between font-semibold text-base pt-2 border-t">
                    <span>Total</span>
                    <span>Rs. {money(grandTotal)}</span>
                  </div>
                </div>

                {cart.status === "completed" && (
                  <div className="text-sm text-green-700 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" /> Already submitted
                  </div>
                )}

                {pendingRequests.length > 0 && cart.status === "draft" && (
                  <div className="text-sm text-amber-700 flex items-center gap-2">
                    <Ban className="w-4 h-4" /> Blocked — pending requests
                  </div>
                )}

                <div className="flex flex-col gap-2 pt-2">
                  <Button
                    className="w-full"
                    disabled={!canSubmit || submitting}
                    onClick={() => setConfirmOpen(true)}
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Submitting…
                      </>
                    ) : (
                      <>Submit Order</>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      )}

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm order</DialogTitle>
          </DialogHeader>
          <div className="space-y-2 text-sm">
            <p>
              Submit cash cart <strong>#{cart?.id}</strong> for{" "}
              <strong>
                {customer?.cname || cart?.customer_name || cart?.customer_nic}
              </strong>
              ?
            </p>
            <p className="text-muted-foreground">
              Total: <strong>Rs. {money(grandTotal)}</strong>
            </p>
            <p className="text-xs text-muted-foreground">
              This will create a product_loan and product_orders, and mark the
              cart as completed.
            </p>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setConfirmOpen(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button onClick={handleConfirmSubmit} disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Submitting…
                </>
              ) : (
                "Confirm"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
