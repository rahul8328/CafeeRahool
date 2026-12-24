import { useCallback, useEffect, useState } from 'react';
import { ordersApi } from '../services/api';

const FILTERS = ['All', 'Pending', 'Accepted', 'Preparing', 'Completed', 'Cancelled'];

function money(value) {
    return `₹${Number(value || 0).toFixed(2)}`;
}

export default function AdminDashboardPage() {
    const [orders, setOrders] = useState([]);
    const [filter, setFilter] = useState('All');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [busyId, setBusyId] = useState(null);

    const loadOrders = useCallback(async () => {
        try {
            setError('');
            const response = await ordersApi.getLive(filter);
            setOrders(Array.isArray(response.data) ? response.data : []);
        } catch (err) {
            setError(err.response?.data?.message || 'Could not load orders. Check that the API is running and your Owner login is valid.');
        } finally {
            setLoading(false);
        }
    }, [filter]);

    useEffect(() => {
        loadOrders();
        const timer = window.setInterval(loadOrders, 15000);
        return () => window.clearInterval(timer);
    }, [loadOrders]);

    async function changeStatus(order, status, markPaid = false) {
        setBusyId(order.id);
        setError('');
        try {
            await ordersApi.updateStatus(order.id, status, markPaid);
            await loadOrders();
        } catch (err) {
            setError(err.response?.data?.message || 'Could not update this order.');
        } finally {
            setBusyId(null);
        }
    }

    function nextAction(order) {
        const status = String(order.status || '').toLowerCase();
        if (status === 'pending') return { label: 'Accept order', status: 'Accepted' };
        if (status === 'accepted') return { label: 'Start preparing', status: 'Preparing' };
        if (status === 'preparing') return { label: 'Complete order', status: 'Completed' };
        return null;
    }

    return (
        <main className="admin-container">
            <div className="admin-page-heading">
                <div><p className="eyebrow">OWNER WORKSPACE</p><h1>Live orders</h1><p>Orders refresh automatically every 15 seconds.</p></div>
                <button type="button" className="secondary" onClick={loadOrders}>Refresh now</button>
            </div>
            <div className="status-tabs">
                {FILTERS.map(item => <button key={item} className={filter === item ? 'active' : ''} onClick={() => { setLoading(true); setFilter(item); }}>{item}</button>)}
            </div>
            {error && <p className="message error-msg">{error}</p>}
            {loading ? <p>Loading orders...</p> : orders.length === 0 ? <section className="empty-state"><h2>No {filter === 'All' ? '' : filter.toLowerCase()} orders</h2><p>New customer orders will appear here.</p></section> : (
                <section className="orders-grid">
                    {orders.map(order => {
                        const action = nextAction(order);
                        const items = order.items || order.orderItems || [];
                        return <article className={`order-card status-${String(order.status || '').toLowerCase()}`} key={order.id}>
                            <div className="order-top"><strong>Order #{order.orderNumber ?? order.id}</strong><span className="badge">{order.status}</span></div>
                            <div className="order-meta"><span>{order.tableNumber || order.cafeTable?.tableNumber || 'Table'}</span><span>{order.createdAt ? new Date(order.createdAt).toLocaleString() : ''}</span></div>
                            <ul className="order-items">{items.map((item, index) => <li key={item.id || item.menuItemId || index}><span>{item.menuItemName || item.name || item.menuItem?.name || 'Item'} × {item.quantity}</span><strong>{money(item.lineTotal ?? (item.price || item.unitPrice || item.menuItem?.price || 0) * (item.quantity || 1))}</strong></li>)}</ul>
                            <div className="order-total"><span>Total</span><strong>{money(order.totalAmount)}</strong></div>
                            <div className="order-actions">
                                {action && <button disabled={busyId === order.id} onClick={() => changeStatus(order, action.status)}>{busyId === order.id ? 'Updating...' : action.label}</button>}
                                {order.status !== 'Completed' && order.status !== 'Cancelled' && <button className="danger" disabled={busyId === order.id} onClick={() => changeStatus(order, 'Cancelled')}>Cancel</button>}
                                {order.status === 'Completed' && !order.isPaid && <button disabled={busyId === order.id} onClick={() => changeStatus(order, 'Completed', true)}>Mark cash paid</button>}
                                {order.isPaid && <span className="badge badge-ok">Paid</span>}
                            </div>
                        </article>;
                    })}
                </section>
            )}
        </main>
    );
}
