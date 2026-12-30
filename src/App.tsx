import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import Login from "./pages/Login";
import DashboardLayout from "./components/layout/DashboardLayout";
import Dashboard from "./pages/Dashboard";
import NewLoan from "./pages/loans/NewLoan";
import RenewLoan from "./pages/loans/RenewLoan";

import ManageProducts from "./pages/products/ManageProducts";
import ManageStocks from "./pages/products/ManageStocks";
import ForgotPassword from "./pages/ForgotPassword";
import ProductDashboard from "./pages/ProductDashbaord/ProductDashboard";
import NotFound from "./pages/NotFound";
import SingleProduct from "./pages/ProductDashbaord/SingleProduct";
import ProductCart from "./pages/ProductDashbaord/ProductCart";
import ManageOrders from "./pages/products/ManageOrders";
import ProductPayments from "./pages/Payments/ProductPayments";
import SinglePayments from "./pages/Payments/SinglePayment";
import Repayment from "./pages/Reports/Repayment";
import PrintLoanAgreementDoc from "./pages/DocPrint/PrintLoanAgreementDoc";
import PrintProducts from "./pages/DocPrint/PrintProducts";
import RequestedProducts from "./pages/products/RequestedProducts";
import ProductPurchases from "./pages/Reports/DailyProductPurchases";
import CenterPayments from "./pages/Reports/CenterPayments";
import ProductTracking from "./pages/ProductDashbaord/ProductTracking";
import ProductReports from "@/components/ProductReports";
import StaffProductDashboard from "./pages/Staff/StaffProductDashboard";
import StaffSingleProduct from "./pages/Staff/StaffSingleProduct";
import BuyForMySelf from "./pages/Staff/BuyForMyself";
import StaffRequests from "./pages/Staff/StaffRequestOrder";
import MyOrders from "./pages/Staff/MyOrders";
import ManageStaffOrders from "./pages/Staff/ManageOrders";
import StaffLoanApprovals from "./pages/Staff/StaffLoanApprovals";
import StaffLoanAgreementDoc from "./pages/Staff/StaffLoanAgreementDoc";
import StaffPayments from "./pages/Staff/StaffProductLoanPayments";
import StaffPaymentViewer from "./pages/Staff/StaffPaymentViewer";
import Productforcash from "./pages/ProductCash/Productforcash";
import Cashcart from "./pages/ProductCash/Cashcart";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <AuthProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Login />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/dashboard" element={<DashboardLayout />}>
              <Route index element={<Dashboard />} />
              <Route path="products/manage" element={<ManageProducts />} />
              <Route path="products/stocks" element={<ManageStocks />} />
              <Route path="products" element={<ProductDashboard />} />
              <Route path="product/:id" element={<SingleProduct />} />
              <Route path="product-cart" element={<ProductCart />} />
              <Route path="orders" element={<ManageOrders />} />
              <Route path="product-tracking" element={<ProductTracking />} />
              <Route path="product-payments" element={<ProductPayments />} />
              <Route path="single-payments" element={<SinglePayments />} />
              <Route path="product-repayments" element={<Repayment />} />
              <Route path="print-docs" element={<PrintLoanAgreementDoc />} />
              <Route path="print-products" element={<PrintProducts />} />
              <Route path="daily-report" element={<ProductPurchases />} />
              <Route path="center-payments" element={<CenterPayments />} />
              <Route path="product-reports" element={<ProductReports />} />
              <Route
                path="requested-products"
                element={<RequestedProducts />}
              />
              <Route path="staff-store" element={<StaffProductDashboard />} />
              <Route path="buy" element={<BuyForMySelf />} />
              <Route path="approved-loans" element={<StaffLoanApprovals />} />
              <Route
                path="staff-product/:id"
                element={<StaffSingleProduct />}
              />
              <Route path="staff-requests" element={<StaffRequests />} />
              <Route
                path="staff-agreement"
                element={<StaffLoanAgreementDoc />}
              />
              <Route path="staff-payments" element={<StaffPayments />} />
              <Route
                path="view-staff-payments"
                element={<StaffPaymentViewer />}
              />
              <Route path="my-orders" element={<MyOrders />} />
              <Route path="manage-orders" element={<ManageStaffOrders />} />
              <Route path="product-for-cash" element={<Productforcash />} />
              <Route path="cash-cart" element={<Cashcart />} />
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
