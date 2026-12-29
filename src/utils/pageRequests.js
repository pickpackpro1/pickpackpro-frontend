// The requests each page makes when it opens. They must match the page's own requests exactly, or loading them early is wasted.
const FIRST_REQUESTS_BY_ROLE = {
  admin: {
    '/dashboard': ['/api/dashboard/admin?arrivalsFilter=today'],
    '/shipments': ['/api/shipments/summary?page=1&limit=10'],
    '/receiving': ['/api/receiving/queue?page=1&limit=25&status=all'],
    '/awaiting-fba-labels': ['/api/fba-labels/awaiting?page=1&limit=50'],
    '/dispatch': ['/api/dispatch/queue?page=1&limit=10&status=all'],
    '/products': ['/api/products?page=1&limit=25&status=all'],
    '/clients': ['/api/clients?page=1&limit=10&status=all'],
    '/billing': ['/api/invoices?page=1&limit=20&category=dispatch&search=&status=all'],
    '/audit-log': ['/api/audit-logs?page=1&limit=50'],
  },
  staff: {
    '/tasks': ['/api/shipments?page=1&limit=3&view=light&services=1', '/api/dashboard/staff', '/api/time/status', '/api/time/entries?limit=25'],
    '/shipments': ['/api/shipments/summary?page=1&limit=10'],
    '/receiving': ['/api/receiving/queue?page=1&limit=25&status=all'],
    '/dispatch': ['/api/dispatch/queue?page=1&limit=10&status=ready'],
  },
  client: {
    '/dashboard': ['/api/dashboard/client', '/api/shipments?view=light', '/api/invoices'],
    '/shipments': ['/api/shipments/summary?page=1&limit=10'],
    '/awaiting-fba-labels': ['/api/fba-labels/awaiting?page=1&limit=50'],
    '/products': ['/api/products?page=1&limit=25&status=all'],
    '/invoices': ['/api/invoices?page=1&limit=20&category=dispatch'],
  },
};

const SHIPMENT_PAGE = /^\/shipments\/([^/]+)$/;

export const getFirstRequests = (role, path) => {
  const shipmentId = role === 'client' ? '' : SHIPMENT_PAGE.exec(path || '')?.[1];
  if (shipmentId) return [`/api/shipments/${shipmentId}/detail-view`];
  return FIRST_REQUESTS_BY_ROLE[role]?.[path] || [];
};

export const getPagesForRole = (role) => Object.keys(FIRST_REQUESTS_BY_ROLE[role] || {});
