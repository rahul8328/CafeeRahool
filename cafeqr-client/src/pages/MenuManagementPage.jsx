import { useCallback, useEffect, useState } from 'react'
import { Plus, Pencil, Trash2, Eye, EyeOff, X, Search, UtensilsCrossed } from 'lucide-react'
import { menuApi } from '../services/api'
import './MenuManagementPage.css'

const EMPTY_FORM = {
    name: '',
    description: '',
    price: '',
    imageUrl: '',
    categoryId: '',
    isAvailable: true
}

const errorText = (err, fallback) =>
    `${err.response?.data?.message || fallback} (${err.response?.status ?? err.message})`

export default function MenuManagementPage() {
    const [items, setItems] = useState([])
    const [categories, setCategories] = useState([])
    const [form, setForm] = useState(EMPTY_FORM)
    const [editingId, setEditingId] = useState(null)
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [busyId, setBusyId] = useState(null)
    const [message, setMessage] = useState('')
    const [error, setError] = useState('')
    const [query, setQuery] = useState('')
    const [status, setStatus] = useState('all')

    const loadData = useCallback(async () => {
        try {
            const [itemsRes, catRes] = await Promise.all([
                menuApi.getAllAdmin(),
                menuApi.getCategories()
            ])
            setItems(itemsRes.data)
            setCategories(catRes.data)
            setForm(prev => ({
                ...prev,
                categoryId: prev.categoryId || (catRes.data[0]?.id ?? '')
            }))
        } catch (err) {
            setError(errorText(err, 'Failed to load menu data.'))
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => {
        loadData()
    }, [loadData])

    const soldOut = items.filter(i => !i.isAvailable).length
    const visibleItems = items.filter(i =>
        `${i.name} ${i.category}`.toLowerCase().includes(query.trim().toLowerCase()) &&
        (status === 'all' || i.isAvailable === (status === 'available'))
    )

    const field = key => e => setForm(prev => ({ ...prev, [key]: e.target.value }))
    const scrollUp = () => window.scrollTo({ top: 0, behavior: 'smooth' })
    const categoryIdOf = item =>
        item.categoryId ?? categories.find(c => c.name === item.category)?.id

    function clearAlerts() {
        setMessage('')
        setError('')
    }

    function startEdit(item) {
        clearAlerts()
        setEditingId(item.id)
        setForm({
            name: item.name,
            description: item.description || '',
            price: String(item.price),
            imageUrl: item.imageUrl || '',
            categoryId: categoryIdOf(item) ?? '',
            isAvailable: item.isAvailable
        })
        scrollUp()
    }

    function cancelEdit() {
        setEditingId(null)
        setForm({ ...EMPTY_FORM, categoryId: categories[0]?.id ?? '' })
    }

    async function handleSubmit(e) {
        e.preventDefault()
        clearAlerts()
        const price = Number(form.price)
        if (!form.name.trim() || !form.categoryId || !(price > 0)) {
            setError('Enter a valid name, category, and price greater than 0.')
            return
        }
        const payload = {
            name: form.name.trim(),
            description: form.description.trim(),
            price,
            imageUrl: form.imageUrl.trim() || null,
            categoryId: Number(form.categoryId),
            isAvailable: Boolean(form.isAvailable)
        }
        try {
            setSaving(true)
            if (editingId) await menuApi.update(editingId, payload)
            else await menuApi.create(payload)
            setMessage(editingId ? 'Menu item updated.' : 'Menu item added.')
            cancelEdit()
            await loadData()
        } catch (err) {
            setError(errorText(err, 'Failed to save menu item.'))
        } finally {
            setSaving(false)
        }
    }

    async function handleToggleAvailability(item) {
        clearAlerts()
        setBusyId(item.id)
        const isAvailable = !item.isAvailable
        try {
            try {
                await menuApi.setAvailability(item.id, isAvailable)
            } catch (err) {
                const code = err.response?.status
                if (code && code !== 404 && code !== 405) throw err
                console.warn('setAvailability failed, using update instead', err)
                await menuApi.update(item.id, {
                    name: item.name,
                    description: item.description || '',
                    price: Number(item.price),
                    imageUrl: item.imageUrl || null,
                    categoryId: Number(categoryIdOf(item)),
                    isAvailable
                })
            }
            setItems(prev => prev.map(x => (x.id === item.id ? { ...x, isAvailable } : x)))
            if (editingId === item.id) setForm(prev => ({ ...prev, isAvailable }))
            setMessage(`"${item.name}" is now ${isAvailable ? 'available' : 'unavailable'}.`)
        } catch (err) {
            console.error(err.response ?? err)
            setError(errorText(err, 'Could not update availability.'))
            scrollUp()
        } finally {
            setBusyId(null)
        }
    }

    async function handleDelete(item) {
        if (!window.confirm(`Delete "${item.name}"?`)) return
        clearAlerts()
        try {
            await menuApi.remove(item.id)
            if (editingId === item.id) cancelEdit()
            setItems(prev => prev.filter(x => x.id !== item.id))
            setMessage(`Deleted "${item.name}".`)
        } catch (err) {
            setError(errorText(err, 'Could not delete menu item.'))
            scrollUp()
        }
    }

    return (
        <main className="mm-page">
            <header className="mm-header">
                <div className="mm-title-group">
                    <div className="mm-icon-badge"><UtensilsCrossed size={26} /></div>
                    <div>
                        <h1>Menu Management</h1>
                        <p>Add dishes, update prices and mark what&apos;s sold out.</p>
                    </div>
                </div>
                <div className="mm-stats">
                    {[
                        ['Total', items.length, ''],
                        ['Available', items.length - soldOut, 'mm-stat-ok'],
                        ['Sold out', soldOut, 'mm-stat-off']
                    ].map(([label, value, tone]) => (
                        <div key={label} className={`mm-stat-card ${tone}`}>
                            <span className="mm-stat-value">{value}</span>
                            <span className="mm-stat-label">{label}</span>
                        </div>
                    ))}
                </div>
            </header>

            {[
                [message, 'mm-alert-success', setMessage],
                [error, 'mm-alert-error', setError]
            ].map(([text, tone, clear]) =>
                text && (
                    <div key={tone} className={`mm-alert ${tone}`} role="alert">
                        {text}
                        <button type="button" aria-label="Dismiss" onClick={() => clear('')}>
                            <X size={16} />
                        </button>
                    </div>
                )
            )}

            <div className="mm-layout">
                <form className="mm-card mm-form" onSubmit={handleSubmit}>
                    <div className="mm-card-head">
                        <h2>{editingId ? 'Edit item' : 'Add new item'}</h2>
                        {editingId && <span className="mm-pill">#{editingId}</span>}
                    </div>
                    <div className="mm-field">
                        <label htmlFor="name">Item name</label>
                        <input id="name" value={form.name} onChange={field('name')} required />
                    </div>
                    <div className="mm-row-2">
                        <div className="mm-field">
                            <label htmlFor="category">Category</label>
                            <select
                                id="category"
                                value={form.categoryId}
                                onChange={field('categoryId')}
                                required
                            >
                                <option value="">Select</option>
                                {categories.map(c => (
                                    <option key={c.id} value={c.id}>{c.name}</option>
                                ))}
                            </select>
                        </div>
                        <div className="mm-field">
                            <label htmlFor="price">Price (₹)</label>
                            <input
                                id="price"
                                type="text"
                                inputMode="decimal"
                                autoComplete="off"
                                placeholder="0.00"
                                value={form.price}
                                onWheel={e => e.currentTarget.blur()}
                                onChange={e => {
                                    const cleaned = e.target.value
                                        .replace(/[^0-9.]/g, '')
                                        .replace(/(\..*)\./g, '$1')
                                    setForm(prev => ({ ...prev, price: cleaned }))
                                }}
                                required
                            />
                        </div>
                    </div>
                    <div className="mm-field">
                        <label htmlFor="image">Image URL (optional)</label>
                        <input id="image" value={form.imageUrl} onChange={field('imageUrl')} />
                    </div>
                    <div className="mm-field">
                        <label htmlFor="desc">Description</label>
                        <textarea
                            id="desc"
                            rows={3}
                            value={form.description}
                            onChange={field('description')}
                        />
                    </div>
                    <label className="mm-switch">
                        <input
                            type="checkbox"
                            checked={form.isAvailable}
                            onChange={e => setForm(prev => ({ ...prev, isAvailable: e.target.checked }))}
                        />
                        <span className="mm-switch-slider" />
                        Available for customers
                    </label>
                    <div className="mm-form-actions">
                        <button type="submit" className="mm-btn mm-btn-primary" disabled={saving}>
                            <Plus size={16} />
                            {saving ? 'Saving...' : editingId ? 'Save changes' : 'Add item'}
                        </button>
                        {editingId && (
                            <button type="button" className="mm-btn mm-btn-ghost" onClick={cancelEdit}>
                                <X size={16} /> Cancel
                            </button>
                        )}
                    </div>
                </form>

                <section className="mm-card">
                    <div className="mm-toolbar">
                        <div className="mm-search-box">
                            <Search size={18} />
                            <input
                                type="search"
                                aria-label="Search menu"
                                placeholder="Search by dish or category"
                                value={query}
                                onChange={e => setQuery(e.target.value)}
                            />
                        </div>
                        <select
                            className="mm-filter-select"
                            aria-label="Filter by status"
                            value={status}
                            onChange={e => setStatus(e.target.value)}
                        >
                            <option value="all">All items</option>
                            <option value="available">Available</option>
                            <option value="unavailable">Unavailable</option>
                        </select>
                    </div>

                    {loading ? (
                        <div className="mm-skeleton-list">
                            {[1, 2, 3].map(n => (
                                <div key={n} className="mm-skeleton-row" />
                            ))}
                        </div>
                    ) : visibleItems.length === 0 ? (
                        <p className="mm-empty">
                            {items.length
                                ? 'No dishes match your search or filter.'
                                : 'Your menu is empty. Add your first dish.'}
                        </p>
                    ) : (
                        <div className="mm-table-wrap">
                            <table className="mm-table">
                                <thead>
                                    <tr>
                                        <th>Item</th>
                                        <th>Category</th>
                                        <th>Price</th>
                                        <th>Status</th>
                                        <th className="mm-th-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {visibleItems.map(item => (
                                        <tr key={item.id} className={item.isAvailable ? '' : 'mm-row-off'}>
                                            <td>
                                                <div className="mm-dish">
                                                    {item.imageUrl ? (
                                                        <img className="mm-thumb" src={item.imageUrl} alt="" />
                                                    ) : (
                                                        <span className="mm-thumb mm-thumb-placeholder">
                                                            <UtensilsCrossed size={20} />
                                                        </span>
                                                    )}
                                                    <div>
                                                        <div className="mm-dish-name">{item.name}</div>
                                                        {item.description && (
                                                            <div className="mm-dish-desc">{item.description}</div>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>
                                            <td><span className="mm-cat-chip">{item.category}</span></td>
                                            <td className="mm-price">₹{Number(item.price).toFixed(2)}</td>
                                            <td>
                                                <span
                                                    className={`mm-status ${
                                                        item.isAvailable ? 'mm-status-ok' : 'mm-status-off'
                                                    }`}
                                                >
                                                    {item.isAvailable ? 'Available' : 'Unavailable'}
                                                </span>
                                            </td>
                                            <td>
                                                <div className="mm-actions">
                                                    <button
                                                        type="button"
                                                        className="mm-btn mm-btn-soft"
                                                        disabled={busyId === item.id}
                                                        onClick={() => handleToggleAvailability(item)}
                                                    >
                                                        {item.isAvailable ? <EyeOff size={15} /> : <Eye size={15} />}
                                                        {item.isAvailable ? 'Mark unavailable' : 'Mark available'}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="mm-btn mm-btn-ghost"
                                                        onClick={() => startEdit(item)}
                                                    >
                                                        <Pencil size={15} /> Edit
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="mm-btn mm-btn-danger"
                                                        onClick={() => handleDelete(item)}
                                                    >
                                                        <Trash2 size={15} /> Delete
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            </div>
        </main>
    )
}