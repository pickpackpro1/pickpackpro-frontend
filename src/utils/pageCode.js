// Downloads every page's code for a role, so opening a page never waits for it.
const PAGE_CODE_BY_ROLE = {
  admin: [
    () => import("../components/admin/Dashboard"),
    () => import("../components/admin/Shipments"),
    () => import("../components/admin/ShipmentDetail"),
    () => import("../components/admin/AwaitingFbaLabels"),
    () => import("../components/admin/Billing"),
    () => import("../components/admin/Products"),
    () => import("../components/admin/Dispatch"),
    () => import("../components/admin/Receiving"),
    () => import("../components/admin/Clients"),
  ],
  client: [
    () => import("../components/clientspannel/ClientDashboard"),
    () => import("../components/clientspannel/ClientShipments"),
    () => import("../components/clientspannel/InvoicesClient"),
    () => import("../components/clientspannel/ProductsClient"),
    () => import("../components/clientspannel/Account"),
  ],
  staff: [
    () => import("../components/staff/MyTasks"),
    () => import("../components/staff/ShipmentsStaff"),
    () => import("../components/staff/DispatchStaff"),
    () => import("../components/staff/ReceivingStaff"),
    () => import("../components/admin/ShipmentDetail"),
  ],
};

export const loadPageCode = (role) =>
  Promise.allSettled((PAGE_CODE_BY_ROLE[role] || []).map((loadPage) => loadPage()));
