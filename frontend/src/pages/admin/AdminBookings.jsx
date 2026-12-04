import { PageTitle } from "../../layouts/DashboardLayout";
import { BookingsManager } from "../owner/OwnerBookings";

export default function AdminBookings() {
  return (
    <>
      <PageTitle title="All bookings" subtitle="Administrators can confirm, decline, cancel or complete any booking." />
      <BookingsManager admin />
    </>
  );
}
