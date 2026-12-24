import { useEffect, useState } from 'react'
import { menuApi, ordersApi, settingsApi } from '../services/api'
import './CounterBillingPage.css'

function money(value) {
    return `₹${Number(value || 0).toFixed(2)}`
}

function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    })[character])
}

export default function CounterBillingPage() {
    const [menu, setMenu] = useState([])
    const [quantities, setQuantities] = useState({})
    const [paymentStatus, setPaymentStatus] = useState('Paid')
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState('')
    const [message, setMessage] = useState('')
    const [receipt, setReceipt] = useState(null)

    const [cafeSettings, setCafeSettings] = useState({
        cafeName: 'My Cafe',
        phoneNumber: '',
        email: '',
        address: '',
        gstNumber: '',
        invoicePrefix: 'INV',
        receiptFooter: 'Thank you. Visit again!'
    })

    async function loadMenu() {
        try {
            setError('')
            const response = await menuApi.getAllAdmin()
            const items = Array.isArray(response?.data) ? response.data : []
            setMenu(items.filter(item => item.isAvailable !== false))
        } catch (err) {
            setError(err?.response?.data?.message || err?.message || 'Could not load menu.')
        } finally {
            setLoading(false)
        }
    }

    async function loadCafeSettings() {
        try {
            const response = await settingsApi.get()
            if (response?.data && typeof response.data === 'object') {
                setCafeSettings(previous => ({
                    ...previous,
                    ...response.data
                }))
            }
        } catch (err) {
            console.warn('Settings load failed:', err)
        }
    }

    async function refreshAll() {
        setLoading(true)
        await Promise.all([loadMenu(), loadCafeSettings()])
    }

    useEffect(() => {
        refreshAll()
    }, [])

    function setQuantity(itemId, rawValue) {
        const parsed = Number(rawValue)
        const clamped = Number.isFinite(parsed)
            ? Math.max(0, Math.min(20, Math.trunc(parsed)))
            : 0

        setQuantities(previous => ({
            ...previous,
            [itemId]: clamped
        }))
    }

    function stepQuantity(itemId, delta) {
        setQuantities(previous => {
            const current = Number(previous[itemId] || 0)
            return {
                ...previous,
                [itemId]: Math.max(0, Math.min(20, current + delta))
            }
        })
    }

    const cart = menu
        .filter(item => Number(quantities[item.id] || 0) > 0)
        .map(item => {
            const quantity = Number(quantities[item.id])
            const unitPrice = Number(item.price || 0)
            return {
                ...item,
                quantity,
                subtotal: unitPrice * quantity
            }
        })

    const total = cart.reduce((sum, item) => sum + item.subtotal, 0)

    async function createBill() {
        if (cart.length === 0) {
            setError('Please add at least one menu item.')
            return
        }

        try {
            setSaving(true)
            setError('')
            setMessage('')
            setReceipt(null)

            const response = await ordersApi.createCounter({
                paymentStatus,
                items: cart.map(item => ({
                    menuItemId: item.id,
                    quantity: item.quantity
                }))
            })

            setReceipt(response.data)
            setQuantities({})
            setMessage('Counter bill created successfully.')
        } catch (err) {
            setError(err?.response?.data?.message || 'Could not create counter bill.')
        } finally {
            setSaving(false)
        }
    }

    async function changeReceiptPayment(status) {
        if (!receipt?.id) return

        try {
            setError('')
            const response = await ordersApi.updatePayment(receipt.id, status)
            const nextStatus = response?.data?.paymentStatus ?? status

            setReceipt(previous => ({
                ...previous,
                paymentStatus: nextStatus
            }))

            setMessage(`Payment marked ${nextStatus}.`)
        } catch (err) {
            setError(err?.response?.data?.message || 'Could not update payment.')
        }
    }

    function printReceipt(order) {
        if (!order) return

        const rows = (order.items || []).map(item => `
            <tr>
                <td>${escapeHtml(item.itemName)}</td>
                <td>${escapeHtml(item.quantity)}</td>
                <td>${money(item.unitPrice)}</td>
                <td>${money(item.subtotal)}</td>
            </tr>
        `).join('')

        const date = order.createdAt
            ? new Date(order.createdAt).toLocaleString()
            : new Date().toLocaleString()

        const invoiceNumber = order.invoiceNumber || order.orderNumber || order.id
        const printWindow = window.open('', '_blank', 'width=460,height=720')

        if (!printWindow) {
            setError('Allow pop-ups in your browser to print receipts.')
            return
        }

        printWindow.document.open()
        printWindow.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Receipt ${escapeHtml(invoiceNumber)}</title>
                <style>
                    body { font-family: Arial, sans-serif; max-width: 420px; margin: 25px auto; padding: 15px; color: #222; }
                    h2, .center { text-align: center; }
                    .cafe-details { text-align: center; font-size: 13px; line-height: 1.5; }
                    table { width: 100%; border-collapse: collapse; margin-top: 20px; }
                    th, td { padding: 8px 4px; border-bottom: 1px solid #ddd; text-align: left; font-size: 12px; }
                    .total { text-align: right; font-size: 20px; font-weight: bold; margin-top: 20px; }
                    .footer { text-align: center; margin-top: 30px; font-size: 13px; }
                    @media print { body { margin: 0 auto; padding: 8px; } }
                </style>
            </head>
            <body>
                <h2>${escapeHtml(cafeSettings.cafeName)}</h2>
                <div class="cafe-details">
                    ${cafeSettings.address ? `<div>${escapeHtml(cafeSettings.address)}</div>` : ''}
                    ${cafeSettings.phoneNumber ? `<div>Phone: ${escapeHtml(cafeSettings.phoneNumber)}</div>` : ''}
                    ${cafeSettings.email ? `<div>Email: ${escapeHtml(cafeSettings.email)}</div>` : ''}
                    ${cafeSettings.gstNumber ? `<div>GSTIN: ${escapeHtml(cafeSettings.gstNumber)}</div>` : ''}
                </div>
                <hr>
                <p class="center"><strong>COUNTER RECEIPT</strong></p>
                <p>Invoice: ${escapeHtml(invoiceNumber)}</p>
                <p>Order: ${escapeHtml(order.orderNumber)}</p>
                <p>Date: ${escapeHtml(date)}</p>
                <p>Payment: Cash - ${escapeHtml(order.paymentStatus)}</p>
                <p>Status: ${escapeHtml(order.status)}</p>
                <table>
                    <thead>
                        <tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr>
                    </thead>
                    <tbody>${rows}</tbody>
                </table>
                <p class="total">Total: ${money(order.totalAmount)}</p>
                <hr>
                <p class="footer">${escapeHtml(cafeSettings.receiptFooter)}</p>
            </body>
            </html>
        `)
        printWindow.document.close()
        printWindow.focus()
        setTimeout(() => {
            printWindow.print()
        }, 150)
    }

    return (
        <main className="counter-page">
            <header className="counter-header">
                <div>
                    <p className="eyebrow">CAFEQR OWNER PANEL</p>
                    <h1>Counter Billing</h1>
                    <p>Create cash bills for walk-in customers.</p>
                </div>

                <button type="button" className="counter-refresh-btn" onClick={refreshAll}>
                    Refresh Menu
                </button>
            </header>

            {error && <div className="message error-msg">{error}</div>}
            {message && <div className="message success-msg">{message}</div>}

            {loading ? (
                <div className="counter-loading">Loading menu...</div>
            ) : (
                <div className="billing-layout">
                    <section className="billing-menu">
                        <div className="billing-section-head">
                            <h2>Available Menu Items</h2>
                            <span>{menu.length} items</span>
                        </div>

                        {menu.length === 0 ? (
                            <p className="billing-empty">No available menu items.</p>
                        ) : (
                            <div className="billing-menu-grid">
                                {menu.map(item => {
                                    const qty = Number(quantities[item.id] || 0)

                                    return (
                                        <article
                                            className={`billing-item ${qty > 0 ? 'is-selected' : ''}`}
                                            key={item.id}
                                        >
                                            <div className="billing-item-info">
                                                <h3>{item.name}</h3>
                                                <p>{money(item.price)}</p>
                                            </div>

                                            <div className="qty-stepper" aria-label={`Quantity for ${item.name}`}>
                                                <button
                                                    type="button"
                                                    onClick={() => stepQuantity(item.id, -1)}
                                                    disabled={qty <= 0}
                                                    aria-label={`Decrease ${item.name}`}
                                                >
                                                    −
                                                </button>
                                                <input
                                                    type="text"
                                                    inputMode="numeric"
                                                    pattern="[0-9]*"
                                                    value={qty === 0 ? '' : qty}
                                                    placeholder="0"
                                                    aria-label={`${item.name} quantity`}
                                                    onChange={e => {
                                                        const digits = e.target.value.replace(/\D+/g, '')
                                                        setQuantity(item.id, digits)
                                                    }}
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => stepQuantity(item.id, 1)}
                                                    disabled={qty >= 20}
                                                    aria-label={`Increase ${item.name}`}
                                                >
                                                    +
                                                </button>
                                            </div>
                                        </article>
                                    )
                                })}
                            </div>
                        )}
                    </section>

                    <aside className="billing-cart">
                        <div className="billing-section-head">
                            <h2>Current Bill</h2>
                            <span>{cart.reduce((sum, item) => sum + item.quantity, 0)} qty</span>
                        </div>

                        {cart.length === 0 ? (
                            <p className="billing-empty">No items selected.</p>
                        ) : (
                            <div className="billing-cart-items">
                                {cart.map(item => (
                                    <div className="billing-cart-row" key={item.id}>
                                        <div>
                                            <strong>{item.name}</strong>
                                            <p>{item.quantity} × {money(item.price)}</p>
                                        </div>
                                        <strong>{money(item.subtotal)}</strong>
                                    </div>
                                ))}
                            </div>
                        )}

                        <hr className="billing-divider" />

                        <div className="billing-total">
                            <span>Total</span>
                            <strong>{money(total)}</strong>
                        </div>

                        <label className="billing-label" htmlFor="counter-payment-status">
                            Cash payment status
                        </label>

                        <select
                            id="counter-payment-status"
                            value={paymentStatus}
                            onChange={e => setPaymentStatus(e.target.value)}
                        >
                            <option value="Paid">Paid</option>
                            <option value="Unpaid">Unpaid</option>
                        </select>

                        <button
                            type="button"
                            className="create-bill-button"
                            onClick={createBill}
                            disabled={saving || cart.length === 0}
                        >
                            {saving ? 'Creating Bill...' : 'Create Bill'}
                        </button>
                    </aside>
                </div>
            )}

            {receipt && (
                <section className="created-receipt">
                    <div className="receipt-head">
                        <h2>Bill Created Successfully</h2>
                        <span className="receipt-badge">{receipt.paymentStatus}</span>
                    </div>

                    <div className="receipt-meta">
                        <p>Invoice Number: <strong>{receipt.invoiceNumber || receipt.orderNumber}</strong></p>
                        <p>Order Number: <strong>{receipt.orderNumber}</strong></p>
                        <p>Total: <strong>{money(receipt.totalAmount)}</strong></p>
                        <p>Payment: <strong>{receipt.paymentStatus}</strong></p>
                        <p>Status: <strong>{receipt.status}</strong></p>
                    </div>

                    <div className="receipt-actions">
                        <button type="button" className="btn-print" onClick={() => printReceipt(receipt)}>
                            Print Receipt
                        </button>

                        {receipt.paymentStatus === 'Unpaid' && (
                            <button type="button" className="btn-paid" onClick={() => changeReceiptPayment('Paid')}>
                                Mark as Paid
                            </button>
                        )}

                        {receipt.paymentStatus === 'Paid' && (
                            <button type="button" className="btn-unpaid" onClick={() => changeReceiptPayment('Unpaid')}>
                                Mark as Unpaid
                            </button>
                        )}
                    </div>
                </section>
            )}
        </main>
    )
}