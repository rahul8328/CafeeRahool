
import { useCallback, useEffect, useState } from 'react';
import { reportsApi } from '../services/api';
import './ReportsPage.css';

const today = () => {
    const d = new Date();
    return [
        d.getFullYear(),
        String(d.getMonth() + 1).padStart(2, '0'),
        String(d.getDate()).padStart(2, '0')
    ].join('-');
};

const daysAgo = days => {
    const d = new Date();
    d.setDate(d.getDate() - days);

    return [
        d.getFullYear(),
        String(d.getMonth() + 1).padStart(2, '0'),
        String(d.getDate()).padStart(2, '0')
    ].join('-');
};

const money = value =>
    `₹${Number(value || 0).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    })}`;

const formatDate = value =>
    value ? new Date(value).toLocaleString('en-IN') : '-';

export default function ReportsPage() {
    const [from, setFrom] = useState(today());
    const [to, setTo] = useState(today());
    const [summary, setSummary] = useState(null);
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const loadReports = useCallback(async () => {
        if (!from || !to) {
            setError('Please select both dates.');
            return;
        }

        if (from > to) {
            setError('Start date cannot be after end date.');
            return;
        }

        setLoading(true);
        setError('');

        try {
            const [summaryResult, ordersResult] = await Promise.all([
                reportsApi.getSummary(from, to),
                reportsApi.getOrders(from, to)
            ]);

            setSummary(summaryResult.data);
            setOrders(ordersResult.data || []);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                'Unable to load reports. Check your API and owner login.'
            );
        } finally {
            setLoading(false);
        }
    }, [from, to]);

    useEffect(() => {
        loadReports();
    }, [loadReports]);

    const changePeriod = period => {
        const end = today();
        let start = end;

        if (period === 'week') start = daysAgo(6);
        if (period === 'month') start = daysAgo(29);
        if (period === 'year') start = daysAgo(364);

        setFrom(start);
        setTo(end);
    };

    const exportCsv = () => {
        if (!orders.length) {
            alert('No orders available for export.');
            return;
        }

        const escapeCsv = value =>
            `"${String(value ?? '').replaceAll('"', '""')}"`;

        const headers = [
            'Invoice Number',
            'Order Number',
            'Date',
            'Order Type',
            'Table',
            'Status',
            'Payment Method',
            'Payment Status',
            'Total',
            'Items'
        ];

        const rows = orders.map(order => [
            order.invoiceNumber || '',
            order.orderNumber,
            formatDate(order.createdAt),
            order.orderType,
            order.table,
            order.status,
            order.paymentMethod,
            order.paymentStatus,
            order.totalAmount,
            (order.items || []).map(item =>
                `${item.itemName} x ${item.quantity}`
            ).join('; ')
        ]);

        const csv = [
            headers.map(escapeCsv).join(','),
            ...rows.map(row => row.map(escapeCsv).join(','))
        ].join('\r\n');

        const blob = new Blob(['\uFEFF', csv], {
            type: 'text/csv;charset=utf-8;'
        });

        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');

        link.href = url;
        link.download = `CafeQR-Orders-${from}-to-${to}.csv`;

        document.body.appendChild(link);
        link.click();
        link.remove();

        URL.revokeObjectURL(url);
    };

    const printReport = () => {
        if (!summary) return;
        window.print();
    };

    const maxRevenue = Math.max(
        1,
        ...(summary?.dailySales || []).map(day =>
            Number(day.revenue || 0)
        )
    );

    return (
        <div className="reports-page">
            <header className="reports-header">
                <div>
                    <h1>Sales Reports</h1>
                    <p>Monitor your cafe's sales and performance.</p>
                    <div className="report-print-date">
                        Report period: {from} to {to}
                    </div>
                </div>

                <div className="report-header-actions">
                    <button
                        className="report-export-btn"
                        onClick={exportCsv}
                        disabled={loading || orders.length === 0}
                    >
                        Export CSV
                    </button>

                    <button
                        className="report-print-btn"
                        onClick={printReport}
                        disabled={loading || !summary}
                    >
                        Print / Save PDF
                    </button>
                </div>
            </header>

            <section className="report-filter no-print">
                <div className="report-period-buttons">
                    <button onClick={() => changePeriod('today')}>
                        Today
                    </button>
                    <button onClick={() => changePeriod('week')}>
                        Last 7 Days
                    </button>
                    <button onClick={() => changePeriod('month')}>
                        Last 30 Days
                    </button>
                    <button onClick={() => changePeriod('year')}>
                        Last 365 Days
                    </button>
                </div>

                <div className="report-date-fields">
                    <label>
                        From Date
                        <input
                            type="date"
                            value={from}
                            max={to || today()}
                            onChange={e => setFrom(e.target.value)}
                        />
                    </label>

                    <label>
                        To Date
                        <input
                            type="date"
                            value={to}
                            min={from}
                            max={today()}
                            onChange={e => setTo(e.target.value)}
                        />
                    </label>

                    <button
                        className="report-apply-btn"
                        onClick={loadReports}
                        disabled={loading}
                    >
                        {loading ? 'Loading...' : 'Refresh Report'}
                    </button>
                </div>
            </section>

            {error && (
                <div className="report-error no-print">
                    {error}
                </div>
            )}

            {loading && (
                <div className="report-loading no-print">
                    Loading reports...
                </div>
            )}

            {!loading && summary && (
                <div className="report-content">
                    <section className="report-summary-grid">
                        <div className="report-card">
                            <span>Total Revenue</span>
                            <strong>{money(summary.grossSales)}</strong>
                        </div>

                        <div className="report-card">
                            <span>Total Orders</span>
                            <strong>{summary.totalOrders}</strong>
                        </div>

                        <div className="report-card">
                            <span>Paid Amount</span>
                            <strong>{money(summary.paidAmount)}</strong>
                        </div>

                        <div className="report-card">
                            <span>Unpaid Amount</span>
                            <strong>{money(summary.unpaidAmount)}</strong>
                        </div>

                        <div className="report-card">
                            <span>Completed Orders</span>
                            <strong>{summary.completedOrders}</strong>
                        </div>

                        <div className="report-card">
                            <span>Cancelled Orders</span>
                            <strong>{summary.cancelledOrders}</strong>
                        </div>
                    </section>

                    <section className="report-two-columns">
                        <div className="report-panel">
                            <h2>Order Breakdown</h2>

                            <div className="report-breakdown-row">
                                <span>Customer QR Orders</span>
                                <strong>{summary.customerOrders}</strong>
                            </div>

                            <div className="report-breakdown-row">
                                <span>Counter Orders</span>
                                <strong>{summary.counterOrders}</strong>
                            </div>

                            <div className="report-breakdown-row">
                                <span>Paid Orders</span>
                                <strong>{summary.paidOrders}</strong>
                            </div>

                            <div className="report-breakdown-row">
                                <span>Unpaid Orders</span>
                                <strong>{summary.unpaidOrders}</strong>
                            </div>
                        </div>

                        <div className="report-panel">
                            <h2>Best-Selling Items</h2>

                            {summary.bestSellingItems?.length ? (
                                <div className="report-table-wrapper">
                                    <table className="report-table">
                                        <thead>
                                            <tr>
                                                <th>Item</th>
                                                <th>Quantity</th>
                                                <th>Sales</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {summary.bestSellingItems.map((item, index) => (
                                                <tr key={`${item.itemName}-${index}`}>
                                                    <td>{item.itemName}</td>
                                                    <td>{item.quantitySold}</td>
                                                    <td>{money(item.salesAmount)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            ) : (
                                <p className="report-empty">
                                    No item sales found.
                                </p>
                            )}
                        </div>
                    </section>

                    <section className="report-panel">
                        <h2>Daily Revenue</h2>

                        {summary.dailySales?.length ? (
                            <div className="daily-chart">
                                {summary.dailySales.map(day => (
                                    <div className="daily-chart-row" key={day.date}>
                                        <span>{day.date}</span>

                                        <div className="daily-chart-track">
                                            <div
                                                className="daily-chart-bar"
                                                style={{
                                                    width: `${Math.max(
                                                        2,
                                                        Number(day.revenue || 0) /
                                                        maxRevenue * 100
                                                    )}%`
                                                }}
                                            />
                                        </div>

                                        <strong>{money(day.revenue)}</strong>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="report-empty">
                                No sales found for this period.
                            </p>
                        )}
                    </section>

                    <section className="report-panel">
                        <h2>Order Details</h2>

                        {orders.length ? (
                            <div className="report-table-wrapper">
                                <table className="report-table">
                                    <thead>
                                        <tr>
                                            <th>Invoice</th>
                                            <th>Order Number</th>
                                            <th>Date</th>
                                            <th>Type</th>
                                            <th>Table</th>
                                            <th>Status</th>
                                            <th>Payment</th>
                                            <th>Total</th>
                                        </tr>
                                    </thead>

                                    <tbody>
                                        {orders.map(order => (
                                            <tr key={order.id}>
                                                <td>{order.invoiceNumber || '-'}</td>
                                                <td>{order.orderNumber}</td>
                                                <td>{formatDate(order.createdAt)}</td>
                                                <td>{order.orderType}</td>
                                                <td>{order.table}</td>
                                                <td>{order.status}</td>
                                                <td>{order.paymentStatus}</td>
                                                <td>{money(order.totalAmount)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <p className="report-empty">
                                No orders found.
                            </p>
                        )}
                    </section>

                    <footer className="report-footer">
                        CafeQR Sales Report | Generated on {new Date().toLocaleString('en-IN')}
                    </footer>
                </div>
            )}
        </div>
    );
}
