// src/pages/StaffProductLoanPayments.tsx
import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Search,
  Loader2,
  AlertCircle,
  CheckCircle2,
  CreditCard,
  RefreshCw,
  X,
  Plus,
} from "lucide-react";
import { API_BASE_URL } from "@/apiConfig";

type Executive = {
  executive_id: number;
  executive_name: string;
  bname: string;
  loan_count: number;
  total_balance: number;
};

type Loan = {
  id: number;
  loan_code: string;
  customer_nic: string;
  customer_name: string;
  customer_address: string;
  customer_phone: string;
  total_amount: number;
  full_loan: number;
  week_payment: number;
  period_weeks: number;
  payment: number;
  loan_balance: number;
  due_amount: number;
  loan_date: string;
  due_date: string;
  bname: string;
  product_id: string;
  total_dues_count: number;
  last_payment_date: string | null;
  order_status: string | null;
};

const fmt = (n: number | string | null | undefined) =>
  `Rs. ${Number(n || 0).toLocaleString("en-LK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const fmtDate = (d: string | null) =>
  d
    ? new Date(d).toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "—";

const StaffProductLoanPayments = () => {
  const { user } = useAuth();

  const [executives, setExecutives] = useState<Executive[]>([]);
  const [execLoading, setExecLoading] = useState(false);
  const [selectedExec, setSelectedExec] = useState<number | null>(null);

  const [loans, setLoans] = useState<Loan[]>([]);
  const [loansLoading, setLoansLoading] = useState(false);
  const [search, setSearch] = useState("");

  // payment modal state
  const [payTarget, setPayTarget] = useState<Loan | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payDate, setPayDate] = useState(() =>
    new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Colombo" }),
  );
  const [paySubmitting, setPaySubmitting] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);

  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // ── Load executives on mount ──
  useEffect(() => {
    const loadExecutives = async () => {
      setExecLoading(true);
      try {
        const params = new URLSearchParams();
        if (user?.bname) params.set("bname", user.bname);
        if (user?.status) params.set("role", user.status);

        const res = await fetch(
          `${API_BASE_URL}/staff/product_loan/pending?${params.toString()}`,
        );
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || "Failed to load executives");
        }
        setExecutives(data.data || []);
      } catch (err: any) {
        setErrorMsg(err.message);
      } finally {
        setExecLoading(false);
      }
    };
    loadExecutives();
  }, [user?.bname, user?.status]);

  // ── Load loans when executive selected ──
  useEffect(() => {
    if (!selectedExec) {
      setLoans([]);
      return;
    }
    const loadLoans = async () => {
      setLoansLoading(true);
      try {
        const params = new URLSearchParams({
          executive_id: String(selectedExec),
        });
        if (search.trim()) params.set("search", search.trim());

        const res = await fetch(
          `${API_BASE_URL}/staff/product_loan/by_executive?${params.toString()}`,
        );
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || "Failed to load loans");
        }
        setLoans(data.data || []);
      } catch (err: any) {
        setErrorMsg(err.message);
      } finally {
        setLoansLoading(false);
      }
    };
    loadLoans();
  }, [selectedExec, search]);

  const openPayment = (loan: Loan) => {
    setPayTarget(loan);
    setPayAmount(String(loan.week_payment || ""));
    setPayDate(
      new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Colombo" }),
    );
    setPayError(null);
  };

  const closePayment = () => {
    if (paySubmitting) return;
    setPayTarget(null);
    setPayAmount("");
    setPayError(null);
  };

  const submitPayment = async () => {
    if (!payTarget) return;
    const amount = Number(payAmount);
    if (!amount || amount <= 0) {
      setPayError("Enter a positive amount");
      return;
    }
    if (amount > Number(payTarget.loan_balance)) {
      setPayError(
        `Cannot exceed outstanding balance (${fmt(payTarget.loan_balance)})`,
      );
      return;
    }

    setPaySubmitting(true);
    setPayError(null);
    try {
      const res = await fetch(
        `${API_BASE_URL}/staff/product_loan/add_payment`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            loan_code: payTarget.loan_code,
            payment: amount,
            payment_date: payDate,
            created_by: payTarget.created_by ?? user?.id,
          }),
        },
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to record payment");
      }

      setSuccessMsg(
        `Payment of ${fmt(amount)} recorded on ${payTarget.loan_code}. ` +
          `New balance: ${fmt(data.data.new_balance)}`,
      );
      setTimeout(() => setSuccessMsg(null), 6000);
      closePayment();

      // Refresh loan list so balance + payment update live
      if (selectedExec) {
        const params = new URLSearchParams({
          executive_id: String(selectedExec),
        });
        if (search.trim()) params.set("search", search.trim());
        const r = await fetch(
          `${API_BASE_URL}/staff/product_loan/by_executive?${params.toString()}`,
        );
        const j = await r.json();
        if (j.success) setLoans(j.data || []);
      }
    } catch (err: any) {
      setPayError(err.message);
    } finally {
      setPaySubmitting(false);
    }
  };

  const selectedExecObj = executives.find(
    (e) => e.executive_id === selectedExec,
  );

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="w-full px-3 sm:px-4 py-4 sm:py-6 space-y-5">
        {/* Header */}
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-800 flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-primary" />
            Staff Product Loan Payments
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Record manual payments for staff product loans
          </p>
        </div>

        {/* Banners */}
        {successMsg && (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-green-50 border border-green-200 text-sm text-green-800">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {successMsg}
            <button
              onClick={() => setSuccessMsg(null)}
              className="ml-auto text-green-600"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        {errorMsg && (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {errorMsg}
            <button
              onClick={() => setErrorMsg(null)}
              className="ml-auto text-red-500"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Executive picker */}
        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-gray-700">
              Select Executive
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4">
            {execLoading ? (
              <div className="flex items-center gap-2 text-sm text-gray-500">
                <Loader2 className="w-4 h-4 animate-spin" /> Loading executives…
              </div>
            ) : executives.length === 0 ? (
              <p className="text-sm text-gray-500">
                No executives with active staff product loans.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                {executives.map((e) => {
                  const active = selectedExec === e.executive_id;
                  return (
                    <button
                      key={`${e.executive_id}-${e.bname}`}
                      type="button"
                      onClick={() => setSelectedExec(e.executive_id)}
                      className={`text-left p-3 rounded-lg border transition ${
                        active
                          ? "border-primary bg-primary/5 ring-2 ring-primary/30"
                          : "border-gray-200 bg-white hover:bg-gray-50"
                      }`}
                    >
                      <p className="text-sm font-semibold text-gray-900">
                        {e.executive_name}
                      </p>
                      <p className="text-xs text-gray-500">{e.bname}</p>
                      <p className="text-xs text-gray-600 mt-1">
                        {e.loan_count} active · {fmt(e.total_balance)}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Loans for selected exec */}
        {selectedExec && (
          <Card className="border-0 shadow-sm">
            <CardHeader className="pb-2 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-sm font-semibold text-gray-700">
                  {selectedExecObj?.executive_name}'s Active Loans
                </CardTitle>
                <p className="text-xs text-gray-500 mt-0.5">
                  {loans.length} loan(s)
                </p>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search loan/customer/NIC"
                    className="pl-8 h-9 w-56"
                  />
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSearch("")}
                  disabled={!search}
                >
                  <RefreshCw className="w-4 h-4" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {loansLoading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="w-6 h-6 animate-spin text-primary" />
                </div>
              ) : loans.length === 0 ? (
                <div className="text-center py-10 text-sm text-gray-500">
                  No active loans found for this executive.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-gray-50">
                        <TableHead className="text-xs">Loan Code</TableHead>
                        <TableHead className="text-xs">Customer</TableHead>
                        <TableHead className="text-xs">NIC</TableHead>
                        <TableHead className="text-xs text-right">
                          Total
                        </TableHead>
                        <TableHead className="text-xs text-right">
                          Paid
                        </TableHead>
                        <TableHead className="text-xs text-right">
                          Balance
                        </TableHead>
                        <TableHead className="text-xs text-right">
                          Weekly
                        </TableHead>
                        <TableHead className="text-xs">Last Paid</TableHead>
                        <TableHead className="text-xs text-center">
                          Action
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {loans.map((l) => (
                        <TableRow key={l.id}>
                          <TableCell className="text-xs font-mono">
                            {l.loan_code}
                          </TableCell>
                          <TableCell className="text-xs">
                            {l.customer_name}
                          </TableCell>
                          <TableCell className="text-xs font-mono">
                            {l.customer_nic}
                          </TableCell>
                          <TableCell className="text-xs text-right">
                            {fmt(l.total_amount)}
                          </TableCell>
                          <TableCell className="text-xs text-right text-green-700">
                            {fmt(l.payment)}
                          </TableCell>
                          <TableCell className="text-xs text-right text-amber-700 font-semibold">
                            {fmt(l.loan_balance)}
                          </TableCell>
                          <TableCell className="text-xs text-right">
                            {fmt(l.week_payment)}
                          </TableCell>
                          <TableCell className="text-xs">
                            {fmtDate(l.last_payment_date)}
                          </TableCell>
                          <TableCell className="text-xs text-center">
                            <Button
                              size="sm"
                              onClick={() => openPayment(l)}
                              disabled={Number(l.loan_balance) <= 0}
                              className="gap-1"
                            >
                              <Plus className="w-3 h-3" /> Pay
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {/* Payment modal */}
      {payTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={closePayment}
          />
          <Card className="relative w-full max-w-md shadow-2xl">
            <CardContent className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-gray-900">
                  Record Payment
                </h2>
                <button
                  onClick={closePayment}
                  disabled={paySubmitting}
                  className="p-1 rounded hover:bg-gray-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="bg-gray-50 rounded-lg p-3 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-gray-500">Loan</span>
                  <span className="font-mono">{payTarget.loan_code}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Customer</span>
                  <span className="font-medium">{payTarget.customer_name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Weekly</span>
                  <span>{fmt(payTarget.week_payment)}</span>
                </div>
                <div className="flex justify-between font-semibold text-amber-700 border-t pt-1 mt-1">
                  <span>Outstanding</span>
                  <span>{fmt(payTarget.loan_balance)}</span>
                </div>
              </div>

              <div>
                <Label className="text-sm font-medium text-gray-700">
                  Payment Amount (Rs.)
                </Label>
                <Input
                  type="number"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  min="0.01"
                  step="0.01"
                  disabled={paySubmitting}
                  className="mt-1"
                />
              </div>

              <div>
                <Label className="text-sm font-medium text-gray-700">
                  Payment Date
                </Label>
                <Input
                  type="date"
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  disabled={paySubmitting}
                  className="mt-1"
                />
              </div>

              {payError && (
                <div className="flex items-start gap-2 p-2 rounded bg-red-50 border border-red-200 text-xs text-red-700">
                  <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                  {payError}
                </div>
              )}

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={closePayment}
                  disabled={paySubmitting}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button
                  onClick={submitPayment}
                  disabled={paySubmitting}
                  className="flex-1 gap-2"
                >
                  {paySubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" /> Saving…
                    </>
                  ) : (
                    <>Confirm Payment</>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};

export default StaffProductLoanPayments;
