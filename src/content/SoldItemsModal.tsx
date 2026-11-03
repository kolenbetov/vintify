import { useEffect, useState } from 'react'

export type SoldItem = {
  title?: string
  photo_url?: string
  date?: string
  transaction_user_status?: string
  price?: {
    amount?: string | number
    currency_code?: string
  }
}

type SoldItemsModalProps = {
  isOpen: boolean
  isLoading: boolean
  orders: SoldItem[]
  onClose: () => void
}

export function SoldItemsModal({
  isOpen,
  isLoading,
  orders,
  onClose,
}: SoldItemsModalProps) {
  if (!isOpen) return null

  const completedOrders = orders.filter((order) => order.transaction_user_status === 'completed')
  const years = Array.from(
    new Set(
      completedOrders
        .map((order) => order.date ? new Date(order.date).getFullYear() : null)
        .filter((year): year is number => Number.isFinite(year)),
    ),
  ).sort((a, b) => b - a)

  const defaultYear = years[0]?.toString() ?? new Date().getFullYear().toString()
  const monthOptions = [
    { value: 'all', label: 'All months' },
    { value: '1', label: 'January' },
    { value: '2', label: 'February' },
    { value: '3', label: 'March' },
    { value: '4', label: 'April' },
    { value: '5', label: 'May' },
    { value: '6', label: 'June' },
    { value: '7', label: 'July' },
    { value: '8', label: 'August' },
    { value: '9', label: 'September' },
    { value: '10', label: 'October' },
    { value: '11', label: 'November' },
    { value: '12', label: 'December' },
  ]

  const yearOptions = years.length > 0 ? years.map((year) => year.toString()) : [defaultYear]

  const [selectedYear, setSelectedYear] = useState(defaultYear)
  const [selectedMonth, setSelectedMonth] = useState('all')

  useEffect(() => {
    if (!yearOptions.includes(selectedYear)) {
      setSelectedYear(defaultYear)
    }
  }, [defaultYear, selectedYear, yearOptions])

  const filteredOrders = completedOrders.filter((order) => {
    if (!order.date) return false

    const saleDate = new Date(order.date)
    const isSameYear = saleDate.getFullYear().toString() === selectedYear
    const monthIndex = saleDate.getMonth() + 1
    const isSameMonth = selectedMonth === 'all' || monthIndex.toString() === selectedMonth

    return isSameYear && isSameMonth
  })

  const currencyCode = filteredOrders[0]?.price?.currency_code ?? completedOrders[0]?.price?.currency_code ?? 'PLN'
  const totalEarned = filteredOrders.reduce<number>((sum, order) => {
    const rawAmount = order.price?.amount
    const amount = typeof rawAmount === 'string' ? Number(rawAmount) : Number(rawAmount ?? 0)
    return sum + (Number.isFinite(amount) ? amount : 0)
  }, 0)

  const formattedTotal = new Intl.NumberFormat('pl-PL', {
    style: 'currency',
    currency: currencyCode,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(totalEarned)

  return (
    <div className="relist-modal-backdrop" onClick={onClose}>
      <div className="relist-modal orders-modal" onClick={(event) => event.stopPropagation()}>
        <div className="relist-modal-header">My orders - Sold</div>

        <div className="relist-modal-body orders-modal-body">
          {isLoading ? (
            <div className="orders-loading-state">
              <div className="spinner" />
              <span>Loading orders...</span>
            </div>
          ) : completedOrders.length === 0 ? (
            <p className="confirmation-text">No completed sold orders found.</p>
          ) : (
            <>
              <div className="orders-filters">
                <label>
                  <span>Year</span>
                  <select value={selectedYear} onChange={(event) => setSelectedYear(event.target.value)}>
                    {yearOptions.map((year) => (
                      <option key={year} value={year}>
                        {year}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  <span>Month</span>
                  <select value={selectedMonth} onChange={(event) => setSelectedMonth(event.target.value)}>
                    {monthOptions.map((month) => (
                      <option key={month.value} value={month.value}>
                        {month.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="summary-cards">
                <div className="earnings-summary">
                  <span>Total earned</span>
                  <strong>{formattedTotal}</strong>
                </div>

                <div className="earnings-summary">
                  <span>Sold items</span>
                  <strong>{filteredOrders.length}</strong>
                </div>
              </div>

              <div className="orders-list">
                {filteredOrders.length === 0 ? (
                  <p className="confirmation-text">No completed sold orders found for this period.</p>
                ) : (
                  filteredOrders.map((order, index) => {
                    const amount = Number(order.price?.amount ?? 0)
                    const orderDate = order.date ? new Date(order.date).toLocaleDateString('pl-PL') : '—'

                    return (
                      <div key={`${order.title ?? 'order'}-${index}`} className="order-item">
                        {order.photo_url ? (
                          <img
                            className="order-image"
                            src={order.photo_url}
                            alt={order.title ?? 'Order item'}
                          />
                        ) : (
                          <div className="order-image-placeholder" aria-label="No image available">
                            <span>📦</span>
                          </div>
                        )}

                        <div className="order-content">
                          <div className="order-title">{order.title ?? 'Untitled order'}</div>
                          <div className="order-date">{orderDate}</div>
                          <div className="order-price">
                            {new Intl.NumberFormat('pl-PL', {
                              style: 'currency',
                              currency: order.price?.currency_code || currencyCode || 'PLN',
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            }).format(amount)}
                          </div>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </>
          )}
        </div>

        <div className="relist-modal-actions">
          <button className="secondary-button" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
