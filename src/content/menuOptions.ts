export interface MenuItem {
  id: string
  label: string
  group: 'listings' | 'reports' | 'alerts'
}

export const menuItems: MenuItem[] = [
  { id: 'create', label: 'Create Listing', group: 'listings' },
  { id: 'edit', label: 'Edit Listing', group: 'listings' },
  { id: 'generate-item-description', label: 'Generate Item Description', group: 'listings' },
  { id: 'insights', label: 'Item Insights', group: 'listings' },
  { id: 'export', label: 'Export Listings', group: 'listings' },
  { id: 'sales-report', label: 'Sales Report', group: 'reports' },
  { id: 'purchase-history', label: 'Purchase History', group: 'reports' },
  { id: 'sale-alerts', label: 'Sale Alerts', group: 'alerts' },
  { id: 'favorites-followup', label: 'Favorites Follow-up', group: 'alerts' },
]

export const groupLabels: Record<MenuItem['group'], string> = {
  listings: 'Listings',
  reports: 'Reports',
  alerts: 'Alerts',
}