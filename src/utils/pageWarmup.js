// Starts loading a page's data when the pointer or finger reaches the link that opens it, just before the click.
// main.jsx keeps the answer for a few seconds and hands it to the page's own first request.
const FIRST_REQUESTS_BY_ROLE = {
  admin: {
    '/dashboard': ['/api/dashboard/admin?arrivalsFilter=today'],
    '/shipments': ['/api/shipments/summary?page=1&limit=10'],
    '/receiving': ['/api/receiving/queue?page=1&limit=25&status=all'],
    '/awaiting-fba-labels': ['/api/fba-labels/awaiting?page=1&limit=50'],
    '/products': ['/api/products?page=1&limit=25&status=all'],
    '/clients': ['/api/clients?page=1&limit=10&status=all'],
    '/dispatch': ['/api/dispatch/queue?page=1&limit=10&status=all'],
    '/billing': ['/api/invoices?page=1&limit=20&category=dispatch&search=&status=all'],
  },
  staff: {
    '/tasks': ['/api/shipments?page=1&limit=3&view=light', '/api/dashboard/staff'],
    '/shipments': ['/api/shipments/summary?page=1&limit=10'],
    '/receiving': ['/api/receiving/queue?page=1&limit=25&status=all'],
    '/dispatch': ['/api/dispatch/queue?page=1&limit=10&status=ready'],
  },
  client: {
    '/dashboard': ['/api/dashboard/client'],
    '/shipments': ['/api/shipments/summary?page=1&limit=10'],
    '/products': ['/api/products?page=1&limit=25&status=all'],
    '/invoices': ['/api/invoices?page=1&limit=20&category=dispatch'],
  },
};

// Long enough to ignore a pointer that is only passing over the menu.
const HOVER_DELAY_MS = 60;

// Put this on a button that opens a shipment.
export const warmShipmentProps = (shipmentId, view = 'detail-view') =>
  shipmentId ? { 'data-warm-request': `/api/shipments/${encodeURIComponent(shipmentId)}/${view}` } : {};

const getWarmTarget = (event) => event.target?.closest?.('[data-warm-request], a[href]') || null;

const getRequestsForTarget = (target, role) => {
  if (target.dataset.warmRequest) return [target.dataset.warmRequest];
  const path = target.getAttribute('href');
  if (path === window.location.pathname) return [];
  return FIRST_REQUESTS_BY_ROLE[role]?.[path] || [];
};

export const installPageWarmup = ({ getRole, warmRequest }) => {
  let hoverTimer = 0;
  let hoverTarget = null;

  const start = (target) => getRequestsForTarget(target, getRole()).forEach(warmRequest);

  const handlePointerOver = (event) => {
    const target = getWarmTarget(event);
    if (target === hoverTarget) return;

    window.clearTimeout(hoverTimer);
    hoverTarget = target;
    if (target) hoverTimer = window.setTimeout(() => start(target), HOVER_DELAY_MS);
  };

  const handlePress = (event) => {
    const target = getWarmTarget(event);
    if (!target) return;

    window.clearTimeout(hoverTimer);
    start(target);
  };

  document.addEventListener('pointerover', handlePointerOver, { passive: true });
  document.addEventListener('pointerdown', handlePress, { passive: true });
};
