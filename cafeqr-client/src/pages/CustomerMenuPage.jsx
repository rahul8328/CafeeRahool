import { useEffect, useMemo, useState } from 'react'
import api, { waiterCallsApi } from '../services/api'
import './CustomerMenuPage.css'

function formatMoney(value) {
    return `₹${Number(value || 0).toFixed(2)}`
}

export default function CustomerMenuPage() {
    const [menu, setMenu] = useState([])
    const [cart, setCart] = useState([])
    const [selectedCategory, setSelectedCategory] = useState('All')
    const [search, setSearch] = useState('')
    const [cartOpen, setCartOpen] = useState(false)

    const [tableToken] = useState(
        () => new URLSearchParams(window.location.search).get('table') || ''
    )

    const [tableInfo, setTableInfo] = useState(null)
    const [tableStatus, setTableStatus] = useState('checking')
    const [message, setMessage] = useState('')
    const [messageType, setMessageType] = useState('info') // 'info' | 'success' | 'error'

    const [menuLoading, setMenuLoading] = useState(true)
    const [menuError, setMenuError] = useState(false)
    const [placingOrder, setPlacingOrder] = useState(false)

    const [callingWaiter, setCallingWaiter] = useState(false)
    const [waiterCalledAt, setWaiterCalledAt] = useState(0)

    const cartCount = useMemo(
        () => cart.reduce((sum, item) => sum + item.quantity, 0),
        [cart]
    )

    const total = useMemo(
        () => cart.reduce((sum, item) => sum + Number(item.price || 0) * item.quantity, 0),
        [cart]
    )

    const categories = useMemo(() => {
        const set = new Set(menu.map(item => item.category).filter(Boolean))
        return ['All', ...Array.from(set)]
    }, [menu])

    const filteredMenu = useMemo(() => {
        const q = search.trim().toLowerCase()
        return menu.filter(item => {
            const matchCat = selectedCategory === 'All' || item.category === selectedCategory
            const matchSearch =
                !q ||
                String(item.name || '').toLowerCase().includes(q) ||
                String(item.description || '').toLowerCase().includes(q) ||
                String(item.category || '').toLowerCase().includes(q)
            return matchCat && matchSearch
        })
    }, [menu, selectedCategory, search])

    useEffect(() => {
        let active = true
        setMenuLoading(true)
        setMenuError(false)

        api.get('/menu')
            .then(response => {
                if (!active) return
                setMenu(Array.isArray(response.data) ? response.data : [])
            })
            .catch(error => {
                if (!active) return
                console.error('Menu error:', error)
                setMenuError(true)
            })
            .finally(() => {
                if (active) setMenuLoading(false)
            })

        return () => {
            active = false
        }
    }, [])

    useEffect(() => {
        if (!tableToken) {
            setTableStatus('missing')
            return
        }

        let active = true
        setTableStatus('checking')

        api.get(`/tables/validate/${encodeURIComponent(tableToken)}`)
            .then(response => {
                if (!active) return
                setTableInfo(response.data)
                setTableStatus('valid')
            })
            .catch(error => {
                if (!active) return
                console.error('QR validation error:', error)
                setTableInfo(null)
                setTableStatus('invalid')
            })

        return () => {
            active = false
        }
    }, [tableToken])

    function showAlert(type, text) {
        setMessageType(type)
        setMessage(text)
    }

    function add(item) {
        if (tableStatus !== 'valid') {
            showAlert('info', 'Please scan a valid table QR code before ordering.')
            return
        }

        if (item.isAvailable === false) {
            showAlert('error', 'This item is currently unavailable.')
            return
        }

        setCart(old => {
            const found = old.find(x => x.id === item.id)
            if (found) {
                return old.map(x =>
                    x.id === item.id ? { ...x, quantity: x.quantity + 1 } : x
                )
            }
            return [
                ...old,
                {
                    id: item.id,
                    name: item.name,
                    price: Number(item.price || 0),
                    quantity: 1
                }
            ]
        })

        setMessage('')
    }

    function changeQuantity(id, amount) {
        setCart(old =>
            old
                .map(item =>
                    item.id === id ? { ...item, quantity: item.quantity + amount } : item
                )
                .filter(item => item.quantity > 0)
        )
    }

    async function handleCallWaiter() {
        if (tableStatus !== 'valid' || !tableToken) {
            showAlert('info', 'Please scan a valid table QR code to call a waiter.')
            return
        }

        if (Date.now() - waiterCalledAt < 30_000) {
            showAlert('info', 'Waiter has already been notified for your table.')
            return
        }

        try {
            setCallingWaiter(true)
            await waiterCallsApi.call(tableToken)
            setWaiterCalledAt(Date.now())
            showAlert('success', `Waiter called for ${tableInfo?.tableNumber || 'your table'}.`)
        } catch (err) {
            showAlert('error', err.response?.data?.message || 'Could not call waiter.')
        } finally {
            setCallingWaiter(false)
        }
    }

    async function placeOrder() {
        if (tableStatus !== 'valid' || !tableToken) {
            showAlert('error', 'Please scan a valid table QR code first.')
            return
        }

        if (cart.length === 0) {
            showAlert('error', 'Please add at least one item to your cart.')
            return
        }

        try {
            setPlacingOrder(true)
            setMessage('')

            const response = await api.post('/orders', {
                tableToken,
                items: cart.map(item => ({
                    menuItemId: item.id,
                    quantity: item.quantity
                }))
            })

            showAlert(
                'success',
                `Order placed! Order #${response.data.orderNumber} · Total ${formatMoney(response.data.totalAmount)}. Please pay cash at the counter.`
            )

            setCart([])
            setCartOpen(false)
        } catch (error) {
            console.error('Order error:', error)
            showAlert(
                'error',
                error.response?.data?.message || 'Could not place order. Please try again.'
            )
        } finally {
            setPlacingOrder(false)
        }
    }

    const canOrder = tableStatus === 'valid'

    return (
        <main className="cm-page">
            <header className="cm-hero">
                <div>
                    <p className="cm-eyebrow">FRESH · LOCAL · DELICIOUS</p>
                    <h1>CafeQR</h1>
                    <p className="cm-tagline">Scan. Choose. Enjoy.</p>
                </div>

                <div className="cm-hero-actions">
                    <div className={`cm-table-pill ${canOrder ? 'is-valid' : ''}`}>
                        <span className="cm-dot" aria-hidden="true" />
                        {canOrder ? tableInfo?.tableNumber || 'Table Connected' : 'Cafe Menu'}
                    </div>

                    {canOrder && (
                        <button
                            type="button"
                            className="cm-waiter-btn"
                            onClick={handleCallWaiter}
                            disabled={callingWaiter}
                        >
                            {callingWaiter ? 'Calling…' : '🔔 Call Waiter'}
                        </button>
                    )}
                </div>
            </header>

            <section className={`cm-banner is-${tableStatus}`} aria-live="polite">
                <span>
                    {tableStatus === 'checking' && 'Checking table QR code…'}
                    {tableStatus === 'valid' &&
                        `Connected to ${tableInfo?.tableNumber || 'your table'} · Cash at counter · No app required`}
                    {tableStatus === 'missing' &&
                        'Scan your table QR code to add food and place an order. Browse freely below.'}
                    {tableStatus === 'invalid' &&
                        'Invalid or inactive QR code. Please ask staff for a valid table QR code.'}
                </span>
            </section>

            {message && (
                <div className={`cm-alert is-${messageType}`} role="alert">
                    <span>{message}</span>
                    <button
                        type="button"
                        className="cm-alert-close"
                        onClick={() => setMessage('')}
                        aria-label="Close message"
                    >
                        ×
                    </button>
                </div>
            )}

            <div className={canOrder ? 'cm-shell has-cart' : 'cm-shell'}>
                <section className="cm-catalog" aria-label="Menu">
                    <div className="cm-catalog-head">
                        <h2>Our Menu</h2>
                        <span className="cm-count">{filteredMenu.length} items</span>
                    </div>

                    <div className="cm-controls">
                        <input
                            type="search"
                            className="cm-search"
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            placeholder="Search coffee, snacks, bowls…"
                            aria-label="Search menu"
                        />

                        <div className="cm-cats" role="tablist" aria-label="Categories">
                            {categories.map(cat => (
                                <button
                                    key={cat}
                                    type="button"
                                    role="tab"
                                    aria-selected={selectedCategory === cat}
                                    className={`cm-cat ${selectedCategory === cat ? 'is-active' : ''}`}
                                    onClick={() => setSelectedCategory(cat)}
                                >
                                    {cat}
                                </button>
                            ))}
                        </div>
                    </div>

                    {menuLoading && (
                        <div className="cm-grid" aria-busy="true">
                            {[1, 2, 3, 4].map(n => (
                                <div key={n} className="cm-card cm-skeleton" />
                            ))}
                        </div>
                    )}

                    {menuError && (
                        <div className="cm-empty-box">
                            <p>Could not load menu. Check your API connection.</p>
                        </div>
                    )}

                    {!menuLoading && !menuError && filteredMenu.length === 0 && (
                        <div className="cm-empty-box">
                            <p>No menu items match your filter.</p>
                        </div>
                    )}

                    {!menuLoading && !menuError && filteredMenu.length > 0 && (
                        <div className="cm-grid">
                            {filteredMenu.map(item => {
                                const unavailable = item.isAvailable === false
                                const inCart = cart.find(x => x.id === item.id)

                                return (
                                    <article
                                        className={`cm-card ${unavailable ? 'is-off' : ''}`}
                                        key={item.id}
                                    >
                                        <div className="cm-card-top">
                                            {item.imageUrl ? (
                                                <img
                                                    src={item.imageUrl}
                                                    alt={item.name}
                                                    className="cm-img"
                                                />
                                            ) : (
                                                <div className="cm-img cm-img-emoji" aria-hidden="true">
                                                    ☕
                                                </div>
                                            )}

                                            <div className="cm-card-meta">
                                                <span className="cm-tag">{item.category || 'Cafe'}</span>
                                                <h3>{item.name}</h3>
                                            </div>
                                        </div>

                                        {item.description && (
                                            <p className="cm-desc">{item.description}</p>
                                        )}

                                        <div className="cm-card-foot">
                                            <strong className="cm-price">{formatMoney(item.price)}</strong>

                                            {!canOrder ? (
                                                <button type="button" className="cm-btn cm-btn-disabled" disabled>
                                                    Scan QR to order
                                                </button>
                                            ) : unavailable ? (
                                                <button type="button" className="cm-btn cm-btn-disabled" disabled>
                                                    Unavailable
                                                </button>
                                            ) : inCart ? (
                                                <div className="cm-qty">
                                                    <button
                                                        type="button"
                                                        onClick={() => changeQuantity(item.id, -1)}
                                                        aria-label={`Remove one ${item.name}`}
                                                    >
                                                        −
                                                    </button>
                                                    <span>{inCart.quantity}</span>
                                                    <button
                                                        type="button"
                                                        onClick={() => changeQuantity(item.id, 1)}
                                                        aria-label={`Add one ${item.name}`}
                                                    >
                                                        +
                                                    </button>
                                                </div>
                                            ) : (
                                                <button
                                                    type="button"
                                                    className="cm-btn cm-btn-add"
                                                    onClick={() => add(item)}
                                                >
                                                    Add +
                                                </button>
                                            )}
                                        </div>
                                    </article>
                                )
                            })}
                        </div>
                    )}
                </section>

                {canOrder && (
                    <aside
                        className={`cm-cart ${cartOpen ? 'is-open' : ''}`}
                        aria-label="Your Cart"
                    >
                        <div className="cm-cart-head">
                            <h2>Your Cart ({cartCount})</h2>
                            <button
                                type="button"
                                className="cm-cart-close"
                                onClick={() => setCartOpen(false)}
                                aria-label="Close cart"
                            >
                                ×
                            </button>
                        </div>

                        {cart.length === 0 ? (
                            <p className="cm-cart-empty">
                                Your cart is empty. Add some delicious food!
                            </p>
                        ) : (
                            <div className="cm-cart-list">
                                {cart.map(item => (
                                    <div className="cm-cart-item" key={item.id}>
                                        <div className="cm-cart-name">
                                            <strong>{item.name}</strong>
                                            <span>{formatMoney(item.price)} each</span>
                                        </div>

                                        <div className="cm-qty cm-qty-sm">
                                            <button
                                                type="button"
                                                onClick={() => changeQuantity(item.id, -1)}
                                                aria-label={`Decrease ${item.name}`}
                                            >
                                                −
                                            </button>
                                            <span>{item.quantity}</span>
                                            <button
                                                type="button"
                                                onClick={() => changeQuantity(item.id, 1)}
                                                aria-label={`Increase ${item.name}`}
                                            >
                                                +
                                            </button>
                                        </div>

                                        <strong className="cm-cart-sub">
                                            {formatMoney(item.price * item.quantity)}
                                        </strong>
                                    </div>
                                ))}
                            </div>
                        )}

                        <div className="cm-cart-foot">
                            <div className="cm-total">
                                <span>Total</span>
                                <strong>{formatMoney(total)}</strong>
                            </div>

                            <button
                                type="button"
                                className="cm-btn cm-btn-order"
                                onClick={placeOrder}
                                disabled={cart.length === 0 || placingOrder}
                            >
                                {placingOrder ? 'Placing Order...' : 'Place Order · Cash at Counter'}
                            </button>
                        </div>
                    </aside>
                )}
            </div>

            {canOrder && cartCount > 0 && (
                <button
                    type="button"
                    className="cm-sticky-bar"
                    onClick={() => setCartOpen(true)}
                >
                    <span>View Cart ({cartCount})</span>
                    <strong>{formatMoney(total)}</strong>
                </button>
            )}

            <footer className="cm-footer">Powered by CafeQR</footer>
        </main>
    )
}