// src/pages/StaffPaymentViewer.tsx
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import SearchableSelect, { SelectOption } from "@/components/SearchableSelect";
import {
  Search,
  Loader2,
  AlertCircle,
  CreditCard,
  ChevronDown,
  ChevronRight,
  User,
  Calendar,
  CheckCircle2,
  X,
} from "lucide-react";
import { API_BASE_URL } from "@/apiConfig";

type StaffOption = {
  staff_user_id: number;
  staff_name: string;
  nic: string;
  phone: string;
  loan_count: number;
  total_balance: number;
};

type Payment = {
  id: number;
  amount: number;
  week_payment: number;
  payment_date: string;
  created_by: number;
  created_at: string;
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
  status: string;
  order_status: string | null;
  bname: string;
  product_id: string;
  payment: number;
  loan_balance: number;
  due_amount: number;
  loan_date: string;
  due_date: string;
  loan_day: string;
  last_payment_date: string | null;
  total_dues_count: number;
  guarantor_1_name: string | null;
  guarantor_2_name: string | null;
  staff_user_id: number;
  staff_name: string;
  payments: Payment[];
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

const StaffPaymentViewer = () => {
  const { user } = useAuth();

  // Staff search
  const [staffOptions, setStaffOptions] = useState<StaffOption[]>([]);
  const [staffLoading, setStaffLoading] = useState(false);
  const [selectedStaff, setSelectedStaff] = useState<string>("");

  // Loan search (when no staff selected, or as a filter on top)
  const [loanSearch, setLoanSearch] = useState("");

  // Loans
  const [loans, setLoans] = useState<Loan[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Expanded state per loan id
  const [expanded, setExpanded] = useState<Set<number>>(new Set());

  // ── Fetch staff list once on mount ──
  useEffect(() => {
    const loadStaff = async () => {
      setStaffLoading(true);
      try {
        const params = new URLSearchParams();
        if (user?.bname) params.set("bname", user.bname);
        if (user?.status) params.set("role", user.status);

        const res = await fetch(
          `${API_BASE_URL}/staff/product_loan/search_staff?${params.toString()}`,
        );
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || "Failed to load staff");
        }
        setStaffOptions(data.data || []);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setStaffLoading(false);
      }
    };
    loadStaff();
  }, [user?.bname, user?.status]);

  // ── Fetch loans whenever the selection / search changes ──
  useEffect(() => {
    const loadLoans = async () => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        // Only send a valid numeric staff id
        const sid = Number(selectedStaff);
        if (selectedStaff && !Number.isNaN(sid) && sid > 0) {
          params.set("staff_user_id", String(sid));
        }
        if (loanSearch.trim()) params.set("search", loanSearch.trim());
        if (user?.bname) params.set("bname", user.bname);
        if (user?.status) params.set("role", user.status);

        const res = await fetch(
          `${API_BASE_URL}/staff/product_loan/staff_overview?${params.toString()}`,
        );
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || "Failed to load loans");
        }
        setLoans(data.data || []);
        // Collapse everything when the list changes
        setExpanded(new Set());
      } catch (err: any) {
        setError(err.message);
        setLoans([]);
      } finally {
        setLoading(false);
      }
    };
    loadLoans();
  }, [selectedStaff, loanSearch, user?.bname, user?.status]);

  // Dropdown options
  const staffSelectOptions: SelectOption[] = useMemo(
    () =>
      staffOptions.map((s) => ({
        label: s.staff_name,
        value: String(s.staff_user_id),
        sub: `${s.nic || "—"} · ${s.loan_count} loan${s.loan_count !== 1 ? "s" : ""}`,
      })),
    [staffOptions],
  );

  const toggleExpand = (id: number) => {
    setExpanded((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  };

  const selectedStaffObj = staffOptions.find(
    (s) => String(s.staff_user_id) === selectedStaff,
  );

  // Aggregates for the summary strip
  const totals = useMemo(() => {
    return loans.reduce(
      (acc, l) => ({
        count: acc.count + 1,
        total: acc.total + l.total_amount,
        paid: acc.paid + l.payment,
        balance: acc.balance + l.loan_balance,
      }),
      { count: 0, total: 0, paid: 0, balance: 0 },
    );
  }, [loans]);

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
            Search a staff member or view all active staff loans and their
            payment history
          </p>
        </div>

        {/* Filters */}
        <Card className="border-0 shadow-sm">
          <CardContent className="p-4 grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1 block">
                Staff Member
              </Label>
              <SearchableSelect
                options={staffSelectOptions}
                value={selectedStaff}
                onChange={(val) => setSelectedStaff(val ?? "")}
                placeholder={
                  staffLoading
                    ? "Loading staff…"
                    : "Search by NIC or name (leave empty for all)"
                }
                disabled={staffLoading}
              />
            </div>
            <div>
              <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1 block">
                Search Loans
              </Label>
              <div className="relative">
                <Search className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                <Input
                  value={loanSearch}
                  onChange={(e) => setLoanSearch(e.target.value)}
                  placeholder="Loan code / customer / NIC"
                  className="pl-8 h-10"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Selected staff banner */}
        {selectedStaffObj && (
          <div className="flex items-center gap-3 p-3 rounded-xl bg-primary/5 border border-primary/20">
            <User className="w-5 h-5 text-primary" />
            <div className="flex-1">
              <p className="text-sm font-semibold text-gray-900">
                {selectedStaffObj.staff_name}
              </p>
              <p className="text-xs text-gray-500">
                NIC: {selectedStaffObj.nic || "—"} ·{" "}
                {selectedStaffObj.loan_count} active loan
                {selectedStaffObj.loan_count !== 1 ? "s" : ""} ·{" "}
                {fmt(selectedStaffObj.total_balance)} outstanding
              </p>
            </div>
            <button
              onClick={() => setSelectedStaff("")}
              className="text-xs text-gray-500 hover:text-gray-700 flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" /> Clear
            </button>
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
            <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
            {error}
          </div>
        )}

        {/* Summary strip */}
        {loans.length > 0 && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: "Active Loans", value: String(totals.count) },
              { label: "Total Loan Value", value: fmt(totals.total) },
              { label: "Total Paid", value: fmt(totals.paid) },
              { label: "Outstanding", value: fmt(totals.balance) },
            ].map((s) => (
              <Card key={s.label} className="border-0 shadow-sm">
                <CardContent className="p-3">
                  <p className="text-xs text-gray-500">{s.label}</p>
                  <p className="text-lg font-bold text-gray-900">{s.value}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Loading */}
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
          </div>
        ) : loans.length === 0 ? (
          <Card className="border-0 shadow-sm">
            <CardContent className="text-center py-16 text-sm text-gray-500">
              <CreditCard className="w-10 h-10 text-gray-300 mx-auto mb-3" />
              No active staff product loans found
              {selectedStaffObj ? ` for ${selectedStaffObj.staff_name}` : ""}.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {loans.map((loan) => {
              const isOpen = expanded.has(loan.id);
              const progress =
                loan.total_amount > 0
                  ? Math.min(
                      100,
                      Math.round((loan.payment / loan.total_amount) * 100),
                    )
                  : 0;

              return (
                <Card key={loan.id} className="border-0 shadow-sm">
                  {/* Header row — always visible */}
                  <button
                    type="button"
                    onClick={() => toggleExpand(loan.id)}
                    className="w-full text-left p-4 hover:bg-gray-50 transition-colors"
                  >
                    <div className="flex flex-col md:flex-row md:items-center gap-3">
                      {/* Left: loan + customer */}
                      <div className="flex items-start gap-3 flex-1 min-w-0">
                        <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                          <CreditCard className="w-4 h-4 text-primary" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-mono font-semibold text-gray-900">
                              {loan.loan_code}
                            </span>
                            {loan.order_status && (
                              <Badge className="bg-gray-100 text-gray-600 text-[10px]">
                                {loan.order_status}
                              </Badge>
                            )}
                          </div>
                          <p className="text-sm text-gray-700 truncate">
                            {loan.customer_name}
                          </p>
                          <div className="flex items-center gap-3 text-xs text-gray-500 mt-0.5">
                            <span className="font-mono">
                              {loan.customer_nic}
                            </span>
                            <span className="flex items-center gap-1">
                              <User className="w-3 h-3" />
                              {loan.staff_name}
                            </span>
                            <span className="hidden sm:inline">
                              {loan.bname}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Middle: amounts */}
                      <div className="grid grid-cols-3 md:flex md:flex-col gap-3 text-xs md:min-w-[180px]">
                        <div>
                          <p className="text-gray-500">Total</p>
                          <p className="font-semibold text-gray-900">
                            {fmt(loan.total_amount)}
                          </p>
                        </div>
                        <div>
                          <p className="text-gray-500">Paid</p>
                          <p className="font-semibold text-green-700">
                            {fmt(loan.payment)}
                          </p>
                        </div>
                        <div>
                          <p className="text-gray-500">Balance</p>
                          <p className="font-semibold text-amber-700">
                            {fmt(loan.loan_balance)}
                          </p>
                        </div>
                      </div>

                      {/* Right: progress + chevron */}
                      <div className="flex items-center gap-3 md:min-w-[160px]">
                        <div className="flex-1">
                          <div className="flex justify-between text-[10px] text-gray-500 mb-1">
                            <span>Progress</span>
                            <span>{progress}%</span>
                          </div>
                          <div className="w-full h-1.5 bg-gray-200 rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full bg-primary transition-all"
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                        </div>
                        {isOpen ? (
                          <ChevronDown className="w-5 h-5 text-gray-400 flex-shrink-0" />
                        ) : (
                          <ChevronRight className="w-5 h-5 text-gray-400 flex-shrink-0" />
                        )}
                      </div>
                    </div>
                  </button>

                  {/* Expanded detail */}
                  {isOpen && (
                    <div className="border-t border-gray-100 p-4 space-y-4 bg-gray-50/50">
                      {/* Loan facts grid */}
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 text-sm">
                        {[
                          { label: "Full Loan", value: fmt(loan.full_loan) },
                          {
                            label: loan.period_weeks + " weeks · Weekly",
                            value: fmt(loan.week_payment),
                          },
                          {
                            label: "Due Date",
                            value: fmtDate(loan.due_date),
                          },
                          {
                            label: "Last Paid",
                            value: fmtDate(loan.last_payment_date),
                          },
                          {
                            label: "Dues Remaining",
                            value: String(loan.total_dues_count),
                          },
                          { label: "Product", value: loan.product_id },
                          {
                            label: "Document Fee",
                            value: fmt(loan.document_fee),
                          },
                          {
                            label: "Courier",
                            value: fmt(loan.courier_charge),
                          },
                          {
                            label: "Guarantor 1",
                            value: loan.guarantor_1_name || "—",
                          },
                          {
                            label: "Guarantor 2",
                            value: loan.guarantor_2_name || "—",
                          },
                          {
                            label: "Loan Date",
                            value: fmtDate(loan.loan_date),
                          },
                          {
                            label: "Collection Day",
                            value: loan.loan_day || "—",
                          },
                        ].map((f) => (
                          <div key={f.label}>
                            <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-500">
                              {f.label}
                            </p>
                            <p className="text-sm text-gray-800">{f.value}</p>
                          </div>
                        ))}
                      </div>

                      {/* Payment history */}
                      <div className="border-t border-gray-200 pt-3">
                        <div className="flex items-center justify-between mb-2">
                          <h4 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                            <Calendar className="w-4 h-4 text-primary" />
                            Payment History ({loan.payments.length})
                          </h4>
                          {loan.payments.length > 0 && (
                            <span className="text-xs text-gray-500">
                              Total paid:{" "}
                              <strong className="text-green-700">
                                {fmt(
                                  loan.payments.reduce(
                                    (s, p) => s + p.amount,
                                    0,
                                  ),
                                )}
                              </strong>
                            </span>
                          )}
                        </div>

                        {loan.payments.length === 0 ? (
                          <p className="text-sm text-gray-400 italic py-3 text-center">
                            No payments recorded yet
                          </p>
                        ) : (
                          <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
                            <table className="w-full text-xs">
                              <thead className="bg-gray-50 text-gray-600">
                                <tr>
                                  <th className="text-left px-3 py-2 font-semibold">
                                    #
                                  </th>
                                  <th className="text-left px-3 py-2 font-semibold">
                                    Payment Date
                                  </th>
                                  <th className="text-right px-3 py-2 font-semibold">
                                    Amount
                                  </th>
                                  <th className="text-right px-3 py-2 font-semibold">
                                    Weekly
                                  </th>
                                  <th className="text-left px-3 py-2 font-semibold">
                                    Created
                                  </th>
                                </tr>
                              </thead>
                              <tbody>
                                {loan.payments.map((p, i) => (
                                  <tr
                                    key={p.id}
                                    className="border-t border-gray-100"
                                  >
                                    <td className="px-3 py-2 text-gray-400">
                                      {loan.payments.length - i}
                                    </td>
                                    <td className="px-3 py-2">
                                      {fmtDate(p.payment_date)}
                                    </td>
                                    <td className="px-3 py-2 text-right font-semibold text-green-700">
                                      {fmt(p.amount)}
                                    </td>
                                    <td className="px-3 py-2 text-right text-gray-500">
                                      {fmt(p.week_payment)}
                                    </td>
                                    <td className="px-3 py-2 text-gray-400">
                                      {fmtDate(p.created_at)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default StaffPaymentViewer;
