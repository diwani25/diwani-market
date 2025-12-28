# UI/UX & Translation Audit Implementation Plan

## Objective
Comprehensive audit and fix of all user interfaces to ensure consistency, proper RTL support, and complete Arabic translation across all user roles (Customer, Supplier, Driver, Admin).

## 1. Global & System-Wide Fixes
- [ ] **Toast Notifications**: Fix `frontend/src/components/ui/toast.js` to properly support RTL (currently hardcoded LTR).
- [ ] **Design System**: Review `frontend/src/styles/design-system.css` for any LTR-biased styles.
- [ ] **Typography**: Ensure consistent font usage for Arabic text.
- [ ] **Direction**: Verify `dir="rtl"` propagation and handling of special cases (phone numbers, codes) where LTR is needed.

## 2. Customer Interface Audit
- [ ] **Navigation**: Review `frontend/src/components/layout/Navigation.js` for icon spacing (`space-x-reverse`) and translation accuracy.
- [ ] **Auth Pages**:
    - Login (`frontend/src/components/auth/LoginPage.js`)
    - Register (`frontend/src/components/auth/RegisterPage.js`)
    - Forgot Password (`frontend/src/components/auth/ForgotPasswordPage.js`)
    - Fix input alignment and error message direction.
- [ ] **Home Page**: Review `frontend/src/components/HomePage.js`.
- [ ] **Dashboard**: `frontend/src/components/customer/CustomerDashboard.js`.
- [ ] **Tenders**: `frontend/src/components/tenders/*` (Create, My Tenders, Details).
- [ ] **Cart & Checkout**: `frontend/src/components/cart/CartPage.js`, `frontend/src/components/checkout/CheckoutPage.js`.

## 3. Supplier/Vendor Interface Audit
- [ ] **Dashboard**: `frontend/src/components/supplier/SupplierDashboard.js` & `frontend/src/components/dashboards/vendor/VendorDashboard.js`.
- [ ] **Opportunities**: `frontend/src/components/tenders/OpportunitiesPage.js`.
- [ ] **Proposals**: `frontend/src/components/tenders/MyProposalsPage.js`, `SubmitProposalModal.js`.
- [ ] **Orders**: `frontend/src/components/orders/OrdersPage.js`.

## 4. Driver Interface Audit
- [ ] **Dashboard**: `frontend/src/components/driver/DriverDashboard.js`.
- [ ] **History**: Check consistent styling for lists/tables.

## 5. Admin Interface Audit
- [ ] **Dashboard**: `frontend/src/components/admin/AdminDashboard.js`.
- [ ] **Management Pages**: Users, Vendors, Orders pages.
- [ ] **Tables**: Ensure `SmartTable` or standard tables support RTL columns correctly.

## 6. General Components
- [ ] **Shared Components**: Review `frontend/src/components/ui/*` (Buttons, Inputs, Modals) for RTL compatibility.
- [ ] **Charts**: Ensure `RevenueChart` and others render labels correctly in Arabic/RTL.

## Execution Strategy
Iterative approach starting with global fixes, then moving role by role.
