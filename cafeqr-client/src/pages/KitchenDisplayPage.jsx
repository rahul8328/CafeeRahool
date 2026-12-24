import { useCallback, useEffect, useRef, useState } from 'react';
import { ordersApi } from '../services/api';
import './KitchenDisplayPage.css';

const ACTIVE_STATUSES = ['Pending', 'Accepted', 'Preparing'];

function money(value) {
    return `₹${Number(value || 0).toFixed(2)}`;
}

function getItemName(item) {
    return (
        item.itemName ||
        item.menuItemName ||
        item.name ||
        item.menuItem?.name ||
        'Menu item'
    );
}

function getItemTotal(item) {
    return Number(
        item.subtotal ??
        item.lineTotal ??
        (item.unitPrice || item.price || item.menuItem?.price || 0) *
        (item.quantity || 1)
    );
}

function getElapsedMinutes(createdAt, now = Date.now()) {
    if (!createdAt) return 0;

    const elapsed = now - new Date(createdAt).getTime();

    return Math.max(0, Math.floor(elapsed / 60000));
}

function formatElapsed(createdAt, now = Date.now()) {
    const minutes = getElapsedMinutes(createdAt, now);
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;

    return hours > 0
        ? `${hours}h ${remainingMinutes}m`
        : `${minutes}m`;
}

function getPriority(order, now = Date.now()) {
    if (String(order.status).toLowerCase() !== 'pending') {
        return 'normal';
    }

    const minutes = getElapsedMinutes(order.createdAt, now);

    if (minutes >= 20) return 'urgent';
    if (minutes >= 10) return 'delayed';

    return 'normal';
}

function slugify(value) {
    return String(value || '').toLowerCase().replace(/[^a-z0-9_-]/g, '');
}

export default function KitchenDisplayPage() {
    const [orders, setOrders] = useState([]);
    const [statusFilter, setStatusFilter] = useState('All');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [busyId, setBusyId] = useState(null);
    const [soundEnabled, setSoundEnabled] = useState(false);
    const [lastUpdated, setLastUpdated] = useState(null);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [currentTime, setCurrentTime] = useState(() => Date.now());

    const audioContextRef = useRef(null);
    const knownOrderIdsRef = useRef(new Set());
    const firstLoadRef = useRef(true);
    const soundEnabledRef = useRef(false);

    const playAlert = useCallback(() => {
        const context = audioContextRef.current;

        if (!context || context.state !== 'running') return;

        const oscillator = context.createOscillator();
        const gain = context.createGain();

        oscillator.type = 'triangle';
        oscillator.frequency.setValueAtTime(880, context.currentTime);
        oscillator.frequency.setValueAtTime(1174.66, context.currentTime + 0.14);

        gain.gain.setValueAtTime(0.0001, context.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.24, context.currentTime + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.55);

        oscillator.connect(gain);
        gain.connect(context.destination);

        oscillator.start();
        oscillator.stop(context.currentTime + 0.55);
    }, []);

    async function toggleSound() {
        if (soundEnabled) {
            soundEnabledRef.current = false;
            setSoundEnabled(false);
            return;
        }

        try {
            const AudioContextClass =
                window.AudioContext || window.webkitAudioContext;

            if (!AudioContextClass) {
                setError('Your browser does not support audio alerts.');
                return;
            }

            if (!audioContextRef.current) {
                audioContextRef.current = new AudioContextClass();
            }

            await audioContextRef.current.resume();

            soundEnabledRef.current = true;
            setSoundEnabled(true);

            playAlert();
            setError('');
        } catch {
            setError('Could not enable sound. Check browser permissions.');
        }
    }

    const loadOrders = useCallback(async () => {
        try {
            setError('');

            const response = await ordersApi.getLive('All');

            const allOrders = Array.isArray(response.data)
                ? response.data
                : [];

            const activeOrders = allOrders
                .filter(order =>
                    ACTIVE_STATUSES.some(
                        status =>
                            status.toLowerCase() ===
                            String(order.status || '').toLowerCase()
                    )
                )
                .sort(
                    (a, b) =>
                        new Date(a.createdAt || 0) -
                        new Date(b.createdAt || 0)
                );

            const currentIds = new Set(activeOrders.map(order => order.id));

            if (firstLoadRef.current) {
                knownOrderIdsRef.current = currentIds;
                firstLoadRef.current = false;
            } else {
                const newOrders = activeOrders.filter(
                    order => !knownOrderIdsRef.current.has(order.id)
                );

                if (newOrders.length > 0 && soundEnabledRef.current) {
                    playAlert();
                }

                currentIds.forEach(id =>
                    knownOrderIdsRef.current.add(id)
                );
            }

            setOrders(activeOrders);
            setLastUpdated(new Date());
        } catch (err) {
            setError(
                err.response?.data?.message ||
                'Could not load kitchen orders. Check API and Owner login.'
            );
        } finally {
            setLoading(false);
        }
    }, [playAlert]);

    useEffect(() => {
        loadOrders();

        const timer = window.setInterval(loadOrders, 5000);

        return () => window.clearInterval(timer);
    }, [loadOrders]);

    useEffect(() => {
        const timer = window.setInterval(() => {
            setCurrentTime(Date.now());
        }, 30000);

        return () => window.clearInterval(timer);
    }, []);

    useEffect(() => {
        function handleFullscreenChange() {
            setIsFullscreen(Boolean(document.fullscreenElement));
        }

        document.addEventListener('fullscreenchange', handleFullscreenChange);

        return () => {
            document.removeEventListener('fullscreenchange', handleFullscreenChange);
        };
    }, []);

    useEffect(() => {
        return () => {
            audioContextRef.current?.close();
        };
    }, []);

    async function toggleFullscreen() {
        try {
            if (!document.fullscreenElement) {
                await document.documentElement.requestFullscreen();
            } else {
                await document.exitFullscreen();
            }
        } catch {
            setError('Could not enable full-screen mode.');
        }
    }

    async function changeStatus(order, newStatus) {
        try {
            setBusyId(order.id);
            setError('');

            await ordersApi.updateStatus(order.id, newStatus, false);

            await loadOrders();
        } catch (err) {
            setError(
                err.response?.data?.message ||
                `Could not update order to ${newStatus}.`
            );
        } finally {
            setBusyId(null);
        }
    }

    function getNextAction(status) {
        switch (String(status || '').toLowerCase()) {
            case 'pending':
                return {
                    label: 'Accept Order',
                    status: 'Accepted'
                };

            case 'accepted':
                return {
                    label: 'Start Preparing',
                    status: 'Preparing'
                };

            case 'preparing':
                return {
                    label: 'Complete Order',
                    status: 'Completed'
                };

            default:
                return null;
        }
    }

    const counts = {
        Pending: orders.filter(
            order => String(order.status).toLowerCase() === 'pending'
        ).length,
        Accepted: orders.filter(
            order => String(order.status).toLowerCase() === 'accepted'
        ).length,
        Preparing: orders.filter(
            order => String(order.status).toLowerCase() === 'preparing'
        ).length
    };

    const visibleOrders =
        statusFilter === 'All'
            ? orders
            : orders.filter(
                  order =>
                      String(order.status).toLowerCase() ===
                      statusFilter.toLowerCase()
              );

    return (
        <main className="admin-container kitchen-page">
            <header className="admin-page-heading kitchen-heading">
                <div>
                    <div className="kitchen-eyebrow-row">
                        <span className="eyebrow">KITCHEN WORKSPACE</span>
                        <span className="kds-live-pill">
                            <span className="kds-pulse" aria-hidden="true" />
                            5s Live Sync
                        </span>
                    </div>
                    <h1>Kitchen Display System</h1>
                    <p className="kitchen-subtitle">
                        Oldest active QR and counter tickets are prioritized first.
                    </p>
                    {lastUpdated && (
                        <small className="kitchen-updated">
                            Last updated: {lastUpdated.toLocaleTimeString()}
                        </small>
                    )}
                </div>

                <div className="kitchen-header-actions">
                    <button
                        type="button"
                        className={`kds-btn ${soundEnabled ? 'is-sound-on' : 'secondary'}`}
                        onClick={toggleSound}
                    >
                        {soundEnabled ? '🔊 Sound On' : '🔇 Enable Sound'}
                    </button>

                    <button
                        type="button"
                        className="kds-btn secondary"
                        onClick={() => {
                            setLoading(true);
                            loadOrders();
                        }}
                    >
                        ↻ Refresh Now
                    </button>

                    <button
                        type="button"
                        className="kds-btn secondary"
                        onClick={toggleFullscreen}
                    >
                        {isFullscreen ? '⤢ Exit Full Screen' : '⛶ Full Screen'}
                    </button>
                </div>
            </header>

            <section className="kitchen-summary" aria-label="Kitchen queue counts">
                {['Pending', 'Accepted', 'Preparing'].map(status => {
                    const isSelected = statusFilter === status;
                    return (
                        <button
                            key={status}
                            type="button"
                            className={`kitchen-count ${slugify(status)}-count ${isSelected ? 'is-selected' : ''}`}
                            onClick={() =>
                                setStatusFilter(prev => (prev === status ? 'All' : status))
                            }
                        >
                            <span>{status} Orders</span>
                            <strong>{counts[status]}</strong>
                        </button>
                    );
                })}
            </section>

            <div className="kitchen-filter-bar" role="tablist" aria-label="Filter kitchen queue">
                {['All', ...ACTIVE_STATUSES].map(stage => (
                    <button
                        key={stage}
                        type="button"
                        role="tab"
                        aria-selected={statusFilter === stage}
                        className={`kitchen-filter-btn ${statusFilter === stage ? 'is-active' : ''}`}
                        onClick={() => setStatusFilter(stage)}
                    >
                        {stage}
                    </button>
                ))}
            </div>

            {error && (
                <div className="message error-msg kds-error" role="alert">
                    <span>!</span>
                    <p>{error}</p>
                </div>
            )}

            {loading ? (
                <section className="kitchen-orders" aria-busy="true">
                    {[1, 2, 3].map(n => (
                        <div key={n} className="kitchen-order-card kds-skeleton">
                            <div className="kds-skel-line w-50" />
                            <div className="kds-skel-block" />
                            <div className="kds-skel-line w-80" />
                        </div>
                    ))}
                </section>
            ) : visibleOrders.length === 0 ? (
                <section className="empty-state kds-empty">
                    <div className="kds-empty-icon" aria-hidden="true">🍳</div>
                    <h2>No {statusFilter === 'All' ? 'active' : statusFilter.toLowerCase()} orders</h2>
                    <p>
                        New customer QR and counter tickets will slide into the queue automatically.
                    </p>
                    {statusFilter !== 'All' && (
                        <button
                            type="button"
                            className="kds-btn"
                            onClick={() => setStatusFilter('All')}
                        >
                            Show All Active Orders
                        </button>
                    )}
                </section>
            ) : (
                <section className="kitchen-orders">
                    {visibleOrders.map(order => {
                        const action = getNextAction(order.status);
                        const items = order.items || order.orderItems || [];
                        const status = slugify(order.status);

                        const table =
                            order.table ||
                            order.tableNumber ||
                            order.cafeTable?.tableNumber ||
                            (order.cafeTableId
                                ? `Table ${order.cafeTableId}`
                                : 'Counter');

                        const isCounter = String(table).toLowerCase() === 'counter';
                        const priority = getPriority(order, currentTime);
                        const elapsed = formatElapsed(order.createdAt, currentTime);
                        const isPaid = String(order.paymentStatus).toLowerCase() === 'paid';
                        const isBusy = busyId === order.id;

                        return (
                            <article
                                className={`kitchen-order-card status-${status} priority-${priority}`}
                                key={order.id}
                            >
                                <div className="kitchen-order-header">
                                    <div>
                                        <div className="kds-order-title-row">
                                            <h2>#{order.orderNumber || order.id}</h2>
                                            <span className={`kds-station-badge ${isCounter ? 'is-counter' : 'is-table'}`}>
                                                {isCounter ? '🧾 Counter' : `🍽️ ${table}`}
                                            </span>
                                        </div>
                                        {order.invoiceNumber && (
                                            <p className="kds-invoice">
                                                INV: {order.invoiceNumber}
                                            </p>
                                        )}
                                    </div>

                                    <span className={`kitchen-status status-label-${status}`}>
                                        {order.status}
                                    </span>
                                </div>

                                <div className={`order-waiting-time ${priority}`}>
                                    <span className="wait-metric">
                                        ⏱ Wait: <strong>{elapsed}</strong>
                                    </span>

                                    {priority === 'urgent' && (
                                        <span className="wait-flag urgent">URGENT 20m+</span>
                                    )}

                                    {priority === 'delayed' && (
                                        <span className="wait-flag delayed">DELAYED 10m+</span>
                                    )}
                                </div>

                                <p className="kitchen-time">
                                    {order.createdAt
                                        ? new Date(order.createdAt).toLocaleTimeString([], {
                                              hour: '2-digit',
                                              minute: '2-digit'
                                          })
                                        : 'Just now'}
                                </p>

                                <div className="kitchen-item-list">
                                    {items.length === 0 ? (
                                        <p className="kds-no-items">No order items found.</p>
                                    ) : (
                                        items.map((item, index) => (
                                            <div
                                                className="kitchen-item"
                                                key={item.id || index}
                                            >
                                                <div className="kds-item-main">
                                                    <span className="kds-qty-chip">
                                                        {item.quantity || 1}×
                                                    </span>
                                                    <div>
                                                        <strong>{getItemName(item)}</strong>
                                                        {item.notes && (
                                                            <small className="kds-item-note">
                                                                Note: {item.notes}
                                                            </small>
                                                        )}
                                                    </div>
                                                </div>

                                                <strong className="kds-item-price">
                                                    {money(getItemTotal(item))}
                                                </strong>
                                            </div>
                                        ))
                                    )}
                                </div>

                                <div className="kitchen-order-footer-meta">
                                    <div className="kitchen-order-total">
                                        <span>Total</span>
                                        <strong>{money(order.totalAmount)}</strong>
                                    </div>

                                    <div className="kds-payment-row">
                                        <span>{order.paymentMethod || 'Cash'}</span>
                                        <span className={`kds-pay-badge ${isPaid ? 'is-paid' : 'is-unpaid'}`}>
                                            {order.paymentStatus || 'Unpaid'}
                                        </span>
                                    </div>
                                </div>

                                <div className="kitchen-actions">
                                    {action && (
                                        <button
                                            type="button"
                                            className={`kds-btn kds-btn-primary action-${slugify(action.status)}`}
                                            disabled={isBusy}
                                            onClick={() => changeStatus(order, action.status)}
                                        >
                                            {isBusy ? 'Updating...' : action.label}
                                        </button>
                                    )}

                                    <button
                                        type="button"
                                        className="kds-btn danger"
                                        disabled={isBusy}
                                        onClick={() => changeStatus(order, 'Cancelled')}
                                    >
                                        Cancel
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