import { useEffect, useState } from 'react';
import { ordersApi, settingsApi } from '../services/api';
import './LiveOrdersPage.css';

function money(value) {
    return `₹${Number(value || 0).toFixed(2)}`;
}

function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    })[character]);
}

function isCounterOrder(order) {
    return (
        order.table === 'Counter' ||
        order.table == null ||
        order.cafeTableId == null
    );
}

const statuses = [
    'All',
    'Pending',
    'Accepted',
    'Preparing',
    'Completed',
    'Cancelled'
];

const nextStatus = {
    Pending: ['Accepted', 'Cancelled'],
    Accepted: ['Preparing', 'Cancelled'],
    Preparing: ['Completed', 'Cancelled'],
    Completed: [],
    Cancelled: []
};

function slugify(value) {
    return String(value || '').toLowerCase().replace(/[^a-z0-9_-]/g, '');
}

export default function LiveOrdersPage() {
    const [orders, setOrders] = useState([]);
    const [filter, setFilter] = useState('All');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [updatingId, setUpdatingId] = useState(null);
    const [printingId, setPrintingId] = useState(null);

    async function loadOrders() {
        try {
            setError('');

            const response = await ordersApi.getLive(filter);
            setOrders(response.data || []);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                'Could not load orders.'
            );
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        loadOrders();

        const timer = setInterval(loadOrders, 10000);

        return () => clearInterval(timer);
    }, [filter]);

    async function updateStatus(order, status) {
        try {
            setUpdatingId(order.id);
            setError('');

            await ordersApi.updateStatus(order.id, status);
            await loadOrders();
        } catch (err) {
            setError(
                err.response?.data?.message ||
                'Could not update order status.'
            );
        } finally {
            setUpdatingId(null);
        }
    }

    async function updatePayment(order, paymentStatus) {
        try {
            setUpdatingId(order.id);
            setError('');

            await ordersApi.updatePayment(order.id, paymentStatus);
            await loadOrders();
        } catch (err) {
            setError(
                err.response?.data?.message ||
                'Could not update payment.'
            );
        } finally {
            setUpdatingId(null);
        }
    }

    async function reprintReceipt(order) {
        const printWindow = window.open(
            '',
            '_blank',
            'width=450,height=750'
        );

        if (!printWindow) {
            setError('Please allow pop-ups to print the receipt.');
            return;
        }

        try {
            setPrintingId(order.id);
            setError('');

            printWindow.document.write(
                '<html><body style="font-family:Inter,Arial,sans-serif;padding:24px;color:#3f2e21">Loading receipt...</body></html>'
            );

            const [orderResponse, settingsResponse] = await Promise.all([
                ordersApi.getById(order.id),
                settingsApi.get()
            ]);

            const details = orderResponse.data;
            const settings = settingsResponse.data || {};
            const items = details.items || [];

            const itemRows = items.map(item => `
                <tr>
                    <td style="padding:7px 2px">
                        ${escapeHtml(item.itemName || item.menuItemName || item.name)}
                        <br>
                        <small style="color:#6f5d4f">
                            ${money(item.unitPrice)} × ${Number(item.quantity || 0)}
                        </small>
                    </td>
                    <td style="padding:7px 2px;text-align:right;vertical-align:top">
                        ${money(item.subtotal)}
                    </td>
                </tr>
            `).join('');

            const date = details.createdAt
                ? new Date(details.createdAt).toLocaleString()
                : new Date().toLocaleString();

            const invoiceNumber =
                details.invoiceNumber ||
                details.orderNumber ||
                order.orderNumber;

            const receiptHtml = `
                <!DOCTYPE html>
                <html>
                <head>
                    <title>Receipt - ${escapeHtml(invoiceNumber)}</title>
                    <style>
                        body {
                            font-family: 'Inter', Arial, sans-serif;
                            width: 300px;
                            margin: 20px auto;
                            color: #1c1612;
                            font-size: 13px;
                        }

                        .center {
                            text-align: center;
                        }

                        .muted {
                            color: #6b5e53;
                            font-size: 11px;
                        }

                        hr {
                            border: none;
                            border-top: 1px dashed #9c8e82;
                            margin: 12px 0;
                        }

                        table {
                            width: 100%;
                            border-collapse: collapse;
                        }

                        .total {
                            font-size: 19px;
                            font-weight: 700;
                            display: flex;
                            justify-content: space-between;
                        }

                        .meta p {
                            margin: 4px 0;
                        }

                        .footer {
                            margin-top: 20px;
                            text-align: center;
                        }

                        @media print {
                            body {
                                margin: 0 auto;
                            }
                        }
                    </style>
                </head>
                <body>
                    <div class="center">
                        <h2 style="margin:0 0 6px">${escapeHtml(settings.cafeName || 'My Cafe')}</h2>

                        ${settings.address
                            ? `<p class="muted">${escapeHtml(settings.address)}</p>`
                            : ''}

                        ${settings.phoneNumber
                            ? `<p class="muted">Phone: ${escapeHtml(settings.phoneNumber)}</p>`
                            : ''}

                        ${settings.email
                            ? `<p class="muted">${escapeHtml(settings.email)}</p>`
                            : ''}

                        ${settings.gstNumber
                            ? `<p class="muted">GSTIN: ${escapeHtml(settings.gstNumber)}</p>`
                            : ''}
                    </div>

                    <hr>

                    <div class="meta">
                        <p><strong>Invoice:</strong> ${escapeHtml(invoiceNumber)}</p>
                        <p><strong>Order:</strong> ${escapeHtml(details.orderNumber)}</p>
                        <p><strong>Date:</strong> ${escapeHtml(date)}</p>
                        <p><strong>Order Type:</strong> ${isCounterOrder(details) ? 'Counter' : 'Table Order'}</p>
                        <p><strong>Payment:</strong> ${escapeHtml(details.paymentMethod || 'Cash')}</p>
                        <p><strong>Payment Status:</strong> ${escapeHtml(details.paymentStatus || 'Unpaid')}</p>
                        <p><strong>Order Status:</strong> ${escapeHtml(details.status || '')}</p>
                    </div>

                    <hr>

                    <table>
                        <thead>
                            <tr>
                                <th style="text-align:left;padding-bottom:6px">Item</th>
                                <th style="text-align:right;padding-bottom:6px">Amount</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${itemRows}
                        </tbody>
                    </table>

                    <hr>

                    <div class="total">
                        <span>Total</span>
                        <span>${money(details.totalAmount)}</span>
                    </div>

                    <hr>

                    <div class="footer">
                        <p>${escapeHtml(settings.receiptFooter || 'Thank you. Visit again!')}</p>
                        <p class="muted">Powered by CafeQR</p>
                    </div>
                </body>
                </html>
            `;

            printWindow.document.open();
            printWindow.document.write(receiptHtml);
            printWindow.document.close();

            printWindow.onload = () => {
                printWindow.focus();
                printWindow.print();
            };
        } catch (err) {
            printWindow.close();

            setError(
                err.response?.data?.message ||
                'Could not load receipt details.'
            );
        } finally {
            setPrintingId(null);
        }
    }

    const counts = {
        Pending: orders.filter(x => x.status === 'Pending').length,
        Accepted: orders.filter(x => x.status === 'Accepted').length,
        Preparing: orders.filter(x => x.status === 'Preparing').length,
        Completed: orders.filter(x => x.status === 'Completed').length
    };

    return (
        <main className="live-orders-page">
            <header className="live-orders-header">
                <div className="live-orders-title-group">
                    <div className="live-orders-eyebrow">
                        <span className="live-dot" aria-hidden="true" />
                        Auto-refreshing every 10s
                    </div>
                    <h1>Live Orders</h1>
                    <p>Manage customer QR orders and counter tickets in real time.</p>
                </div>

                <button
                    type="button"
                    className="btn btn-refresh"
                    onClick={loadOrders}
                    disabled={loading}
                >
                    <span className="btn-icon" aria-hidden="true">↻</span>
                    Refresh Orders
                </button>
            </header>

            {error && (
                <div className="orders-alert" role="alert">
                    <span className="orders-alert-icon" aria-hidden="true">!</span>
                    <span>{error}</span>
                </div>
            )}

            <section className="orders-kpi-grid" aria-label="Order summary">
                {Object.entries(counts).map(([status, count]) => (
                    <button
                        key={status}
                        type="button"
                        className={`kpi-card kpi-${slugify(status)} ${filter === status ? 'is-selected' : ''}`}
                        onClick={() => setFilter(prev => (prev === status ? 'All' : status))}
                    >
                        <span className="kpi-label">{status}</span>
                        <span className="kpi-value">{count}</span>
                    </button>
                ))}
            </section>

            <nav className="orders-filter-bar" aria-label="Filter orders by status">
                {statuses.map(status => (
                    <button
                        key={status}
                        type="button"
                        className={`filter-pill ${filter === status ? 'is-active' : ''}`}
                        onClick={() => setFilter(status)}
                    >
                        <span>{status}</span>
                        {status !== 'All' && counts[status] !== undefined && (
                            <span className="filter-count">{counts[status]}</span>
                        )}
                    </button>
                ))}
            </nav>

            {loading ? (
                <section className="orders-grid" aria-busy="true">
                    {[1, 2, 3].map(skeleton => (
                        <div key={skeleton} className="order-card order-card--skeleton">
                            <div className="skeleton-line skeleton-title" />
                            <div className="skeleton-line skeleton-sub" />
                            <div className="skeleton-block" />
                            <div className="skeleton-line skeleton-short" />
                        </div>
                    ))}
                </section>
            ) : orders.length === 0 ? (
                <div className="orders-empty-state">
                    <div className="empty-icon" aria-hidden="true">☕</div>
                    <h2>No orders found</h2>
                    <p>
                        {filter === 'All'
                            ? 'New QR and counter orders will appear here automatically.'
                            : `There are currently no ${filter.toLowerCase()} orders.`}
                    </p>
                    {filter !== 'All' && (
                        <button
                            type="button"
                            className="btn btn-secondary"
                            onClick={() => setFilter('All')}
                        >
                            Show All Orders
                        </button>
                    )}
                </div>
            ) : (
                <section className="orders-grid">
                    {orders.map(order => {
                        const counter = isCounterOrder(order);
                        const isPaid = order.paymentStatus === 'Paid';
                        const isBusy = updatingId === order.id;
                        const actions = nextStatus[order.status] || [];

                        return (
                            <article
                                key={order.id}
                                className={`order-card status-accent-${slugify(order.status)}`}
                            >
                                <div className="order-card-top">
                                    <div>
                                        <div className="order-number-row">
                                            <h3>Order #{order.orderNumber}</h3>
                                            <span className={`order-type-badge ${counter ? 'is-counter' : 'is-table'}`}>
                                                {counter ? 'Counter' : `Table ${order.table}`}
                                            </span>
                                        </div>
                                        <p className="order-invoice">
                                            {order.invoiceNumber || 'No invoice number'}
                                        </p>
                                    </div>

                                    <span className={`status-badge status-${slugify(order.status)}`}>
                                        {order.status}
                                    </span>
                                </div>

                                <div className="order-meta">
                                    <span>
                                        {order.createdAt
                                            ? new Date(order.createdAt).toLocaleString()
                                            : 'Just now'}
                                    </span>
                                    <span className={`payment-pill ${isPaid ? 'is-paid' : 'is-unpaid'}`}>
                                        {order.paymentStatus || 'Unpaid'} · {order.paymentMethod || 'Cash'}
                                    </span>
                                </div>

                                <div className="order-items">
                                    {order.items?.map((item, index) => (
                                        <div key={item.id ?? index} className="order-item-row">
                                            <div className="order-item-left">
                                                <span className="order-item-qty">{item.quantity}×</span>
                                                <span className="order-item-name">
                                                    {item.itemName || item.menuItemName || item.name}
                                                </span>
                                            </div>
                                            <strong className="order-item-subtotal">
                                                {money(item.subtotal)}
                                            </strong>
                                        </div>
                                    ))}
                                </div>

                                <div className="order-total-row">
                                    <span>Total</span>
                                    <strong className="order-total-amount">
                                        {money(order.totalAmount)}
                                    </strong>
                                </div>

                                <div className="order-actions">
                                    {counter && (
                                        <button
                                            type="button"
                                            className="btn btn-receipt"
                                            disabled={printingId === order.id}
                                            onClick={() => reprintReceipt(order)}
                                        >
                                            {printingId === order.id
                                                ? 'Loading Receipt...'
                                                : '🖨 Reprint Receipt'}
                                        </button>
                                    )}

                                    {actions.length > 0 && (
                                        <div className="status-action-group">
                                            <span className="action-label">Update status</span>
                                            <div className="status-action-buttons">
                                                {actions.map(status => (
                                                    <button
                                                        key={status}
                                                        type="button"
                                                        className={`btn btn-status action-${slugify(status)}`}
                                                        disabled={isBusy}
                                                        onClick={() => updateStatus(order, status)}
                                                    >
                                                        {status === 'Cancelled' ? 'Cancel Order' : status}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    <button
                                        type="button"
                                        className={`btn btn-payment ${isPaid ? 'is-paid' : 'is-unpaid'}`}
                                        disabled={isBusy}
                                        onClick={() =>
                                            updatePayment(order, isPaid ? 'Unpaid' : 'Paid')
                                        }
                                    >
                                        Mark as {isPaid ? 'Unpaid' : 'Paid'}
                                    </button>
                                </div>
                            </article>
                        );
                    })}
                </section>
            )}
        </main>
    );
}