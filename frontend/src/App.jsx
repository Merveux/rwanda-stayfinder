import { Navigate, Route, Routes } from "react-router-dom";
import {
  Bell, BookOpen, Building2, CalendarCheck, CalendarRange, Heart, Inbox, LayoutDashboard, MessageSquare,
  Settings2, Star, User, Users,
} from "lucide-react";
import MainLayout from "./layouts/MainLayout";
import DashboardLayout from "./layouts/DashboardLayout";
import ProtectedRoute from "./routes/ProtectedRoute";

import Home from "./pages/Home";
import Browse from "./pages/Browse";
import PropertyDetail from "./pages/PropertyDetail";
import Destinations from "./pages/Destinations";
import About from "./pages/About";
import Contact from "./pages/Contact";
import FAQ from "./pages/FAQ";
import Login from "./pages/auth/Login";
import Register from "./pages/auth/Register";
import ListYourProperty from "./pages/auth/ListYourProperty";
import ForgotPassword from "./pages/auth/ForgotPassword";
import ResetPassword from "./pages/auth/ResetPassword";
import Checkout from "./pages/Checkout";
import Confirmation from "./pages/Confirmation";
import { Privacy, Terms } from "./pages/Legal";
import NotFound from "./pages/NotFound";

import CustomerOverview from "./pages/dashboard/CustomerOverview";
import MyBookings from "./pages/dashboard/MyBookings";
import BookingDetail from "./pages/dashboard/BookingDetail";
import SavedProperties from "./pages/dashboard/SavedProperties";
import Profile from "./pages/dashboard/Profile";
import Notifications from "./pages/dashboard/Notifications";

import OwnerOverview from "./pages/owner/OwnerOverview";
import OwnerProperties from "./pages/owner/OwnerProperties";
import PropertyEditor from "./pages/owner/PropertyEditor";
import OwnerInventory from "./pages/owner/OwnerInventory";
import OwnerBookings from "./pages/owner/OwnerBookings";

import AdminOverview from "./pages/admin/AdminOverview";
import AdminProperties from "./pages/admin/AdminProperties";
import AdminBookings from "./pages/admin/AdminBookings";
import AdminUsers from "./pages/admin/AdminUsers";
import AdminReviews from "./pages/admin/AdminReviews";
import AdminEnquiries from "./pages/admin/AdminEnquiries";
import AdminCatalog from "./pages/admin/AdminCatalog";

const customerNav = [
  { to: "/dashboard", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/dashboard/bookings", label: "My bookings", icon: CalendarCheck },
  { to: "/dashboard/saved", label: "Saved properties", icon: Heart },
  { to: "/dashboard/notifications", label: "Notifications", icon: Bell },
  { to: "/dashboard/profile", label: "Profile & password", icon: User },
];
const ownerNav = [
  { to: "/owner", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/owner/properties", label: "My properties", icon: Building2 },
  { to: "/owner/bookings", label: "Bookings", icon: CalendarCheck },
  { to: "/owner/inventory", label: "Availability", icon: CalendarRange },
  { to: "/owner/notifications", label: "Notifications", icon: Bell },
  { to: "/owner/profile", label: "Profile & contact", icon: User },
];
const adminNav = [
  { to: "/admin", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/admin/properties", label: "Properties", icon: Building2 },
  { to: "/admin/bookings", label: "Bookings", icon: BookOpen },
  { to: "/admin/users", label: "Users", icon: Users },
  { to: "/admin/reviews", label: "Reviews", icon: Star },
  { to: "/admin/enquiries", label: "Enquiries", icon: Inbox },
  { to: "/admin/catalog", label: "Catalogue & content", icon: Settings2 },
  { to: "/admin/notifications", label: "Notifications", icon: MessageSquare },
];

const TYPE_ROUTES = [
  ["hotels", "hotel"], ["lodges", "lodge"], ["apartments", "apartment"], ["resorts", "resort"],
  ["guesthouses", "guesthouse"], ["holiday-homes", "holiday_home"],
];

export default function App() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route index element={<Home />} />
        <Route path="search" element={<Browse />} />
        <Route path="stays" element={<Browse />} />
        {TYPE_ROUTES.map(([path, type]) => (
          <Route key={path} path={path}>
            <Route index element={<Browse fixedType={type} />} />
            <Route path=":slug" element={<PropertyDetail />} />
          </Route>
        ))}
        <Route path="stays/:slug" element={<PropertyDetail />} />
        <Route path="destinations" element={<Destinations />} />
        <Route path="about" element={<About />} />
        <Route path="contact" element={<Contact />} />
        <Route path="faq" element={<FAQ />} />
        <Route path="terms" element={<Terms />} />
        <Route path="privacy" element={<Privacy />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route path="list-your-property" element={<ListYourProperty />} />
        <Route path="forgot-password" element={<ForgotPassword />} />
        <Route path="reset-password/:uid/:token" element={<ResetPassword />} />

        <Route element={<ProtectedRoute />}>
          <Route path="checkout" element={<Checkout />} />
          <Route path="booking/confirmation/:id" element={<Confirmation />} />
          <Route path="dashboard" element={<DashboardLayout title="My account" items={customerNav} />}>
            <Route index element={<CustomerOverview />} />
            <Route path="bookings" element={<MyBookings />} />
            <Route path="bookings/:id" element={<BookingDetail />} />
            <Route path="saved" element={<SavedProperties />} />
            <Route path="notifications" element={<Notifications />} />
            <Route path="profile" element={<Profile />} />
          </Route>
        </Route>

        <Route element={<ProtectedRoute role="owner" />}>
          <Route path="owner" element={<DashboardLayout title="Property owner" items={ownerNav} />}>
            <Route index element={<OwnerOverview />} />
            <Route path="properties" element={<OwnerProperties />} />
            <Route path="properties/new" element={<PropertyEditor />} />
            <Route path="properties/:id" element={<PropertyEditor />} />
            <Route path="bookings" element={<OwnerBookings />} />
            <Route path="inventory" element={<OwnerInventory />} />
            <Route path="notifications" element={<Notifications />} />
            <Route path="profile" element={<Profile owner />} />
          </Route>
        </Route>

        <Route element={<ProtectedRoute role="admin" />}>
          <Route path="admin" element={<DashboardLayout title="Administration" items={adminNav} />}>
            <Route index element={<AdminOverview />} />
            <Route path="properties" element={<AdminProperties />} />
            <Route path="properties/:id" element={<PropertyEditor admin />} />
            <Route path="bookings" element={<AdminBookings />} />
            <Route path="users" element={<AdminUsers />} />
            <Route path="reviews" element={<AdminReviews />} />
            <Route path="enquiries" element={<AdminEnquiries />} />
            <Route path="catalog" element={<AdminCatalog />} />
            <Route path="notifications" element={<Notifications />} />
          </Route>
        </Route>

        <Route path="home" element={<Navigate to="/" replace />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
