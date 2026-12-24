
import { useCallback, useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { tablesApi } from '../services/api'
import './TablesManagementPage.css'

// IMPORTANT: Use your laptop's Wi-Fi IP, not localhost.
const host = window.location.hostname
const FRONTEND_URL = host === 'localhost'
    ? 'http://192.168.1.39:5173'   // fallback
    : `http://${host}:5173`

function getTables(response) {
    const data = response?.data
    if (Array.isArray(data)) return data
    if (Array.isArray(data?.tables)) return data.tables
    return []
}

function getError(error) {
    return error?.response?.data?.message ||
        error?.response?.data?.title ||
        error?.message ||
        'Something went wrong.'
}

export default function TablesManagementPage() {
    const [tables, setTables] = useState([])
    const [tableNumber, setTableNumber] = useState('')
    const [loading, setLoading] = useState(true)
    const [creating, setCreating] = useState(false)
    const [error, setError] = useState('')
    const [message, setMessage] = useState('')
    const [qrImages, setQrImages] = useState({})
    const [busyTable, setBusyTable] = useState(null)

    const loadTables = useCallback(async () => {
        try {
            setLoading(true)
            setError('')

            const response = await tablesApi.getAll()
            const data = getTables(response)

            setTables(data)
        } catch (err) {
            setError(getError(err))
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => {
        loadTables()
    }, [loadTables])

    function customerUrl(table) {
        return `${FRONTEND_URL}/?table=${encodeURIComponent(table.qrToken)}`
    }

    async function generateQr(table) {
        if (!table?.qrToken) {
            setError(`QR token missing for ${table?.tableNumber || 'this table'}.`)
            return
        }

        try {
            const url = customerUrl(table)

            const image = await QRCode.toDataURL(url, {
                width: 400,
                margin: 2,
                errorCorrectionLevel: 'H'
            })

            setQrImages(previous => ({
                ...previous,
                [table.id]: image
            }))

            setError('')
        } catch (err) {
            setError('Unable to generate QR code: ' + getError(err))
        }
    }

    async function handleCreate(event) {
        event.preventDefault()

        const number = tableNumber.trim()

        if (!number) {
            setError('Enter a table number.')
            return
        }

        try {
            setCreating(true)
            setError('')
            setMessage('')

            await tablesApi.create({
                tableNumber: number
            })

            setTableNumber('')
            setMessage('Table created successfully.')
            await loadTables()
        } catch (err) {
            setError(getError(err))
        } finally {
            setCreating(false)
        }
    }

    async function handleToggle(table) {
        try {
            setBusyTable(table.id)
            setError('')
            setMessage('')

            await tablesApi.setActive(table.id, !table.isActive)

            setMessage(
                `${table.tableNumber} ${table.isActive ? 'deactivated' : 'activated'}.`
            )

            await loadTables()
        } catch (err) {
            setError(getError(err))
        } finally {
            setBusyTable(null)
        }
    }

    async function handleRotateToken(table) {
        const confirmed = window.confirm(
            `Regenerate the QR code for ${table.tableNumber}?\n\n` +
            'The previous QR code will stop working.'
        )

        if (!confirmed) return

        try {
            setBusyTable(table.id)
            setError('')
            setMessage('')

            await tablesApi.rotateToken(table.id)

            setQrImages(previous => {
                const updated = { ...previous }
                delete updated[table.id]
                return updated
            })

            setMessage('QR token regenerated successfully.')
            await loadTables()
        } catch (err) {
            setError(getError(err))
        } finally {
            setBusyTable(null)
        }
    }

    async function handleDownload(table) {
        try {
            let image = qrImages[table.id]

            if (!image) {
                image = await QRCode.toDataURL(customerUrl(table), {
                    width: 600,
                    margin: 2,
                    errorCorrectionLevel: 'H'
                })
            }

            const link = document.createElement('a')
            link.href = image
            link.download = `CafeQR-${table.tableNumber}.png`
            document.body.appendChild(link)
            link.click()
            link.remove()
        } catch (err) {
            setError('Unable to download QR code: ' + getError(err))
        }
    }

    async function handlePrint(table) {
        try {
            const image = qrImages[table.id] ||
                await QRCode.toDataURL(customerUrl(table), {
                    width: 500,
                    margin: 2,
                    errorCorrectionLevel: 'H'
                })

            const printWindow = window.open('', '_blank')

            if (!printWindow) {
                setError('Allow pop-ups in your browser to print QR codes.')
                return
            }

            const safeName = String(table.tableNumber).replace(/[&<>"']/g, '')
            const safeUrl = customerUrl(table)

            printWindow.document.write(`
                <!DOCTYPE html>
                <html>
                <head>
                    <title>CafeQR - ${safeName}</title>
                    <style>
                        body {
                            font-family: Arial, sans-serif;
                            text-align: center;
                            padding: 30px;
                        }
                        img {
                            width: 280px;
                            height: 280px;
                        }
                        h1 { margin-bottom: 5px; }
                        p { overflow-wrap: anywhere; }
                    </style>
                </head>
                <body>
                    <h1>CafeQR</h1>
                    <h2>${safeName}</h2>
                    <img src="${image}" alt="Table QR Code" />
                    <h3>Scan. Choose. Enjoy.</h3>
                    <p>Scan this QR code to view our menu and order.</p>
                    <p>${safeUrl}</p>
                    <script>
                        window.onload = function() {
                            window.print();
                        };
                    </script>
                </body>
                </html>
            `)

            printWindow.document.close()
        } catch (err) {
            setError('Unable to print QR code: ' + getError(err))
        }
    }

    return (
        <div className="tables-page">
            <div className="tables-header">
                <div>
                    <h1>Table Management</h1>
                    <p>Create tables and manage their permanent QR codes.</p>
                </div>

                <button
                    className="tables-refresh"
                    onClick={loadTables}
                    disabled={loading}
                >
                    Refresh
                </button>
            </div>

            {error && (
                <div className="tables-alert error">
                    {error}
                </div>
            )}

            {message && (
                <div className="tables-alert success">
                    {message}
                </div>
            )}

            <form className="table-create-form" onSubmit={handleCreate}>
                <div>
                    <label htmlFor="tableNumber">New table number</label>
                    <input
                        id="tableNumber"
                        type="text"
                        placeholder="Example: Table 5"
                        value={tableNumber}
                        onChange={event => setTableNumber(event.target.value)}
                        maxLength={50}
                    />
                </div>

                <button type="submit" disabled={creating}>
                    {creating ? 'Creating...' : 'Add Table'}
                </button>
            </form>

            <div className="tables-summary">
                <div className="table-summary-card">
                    <span>Total Tables</span>
                    <strong>{tables.length}</strong>
                </div>

                <div className="table-summary-card">
                    <span>Active Tables</span>
                    <strong>{tables.filter(t => t.isActive).length}</strong>
                </div>

                <div className="table-summary-card">
                    <span>Inactive Tables</span>
                    <strong>{tables.filter(t => !t.isActive).length}</strong>
                </div>
            </div>

            <div className="tables-section-heading">
                <h2>Your Tables</h2>
                <span>{tables.length} tables</span>
            </div>

            {loading ? (
                <p className="tables-empty">Loading tables...</p>
            ) : tables.length === 0 ? (
                <p className="tables-empty">
                    No tables found. Create your first table above.
                </p>
            ) : (
                <div className="tables-grid">
                    {tables.map(table => (
                        <div className="table-card" key={table.id}>
                            <div className="table-card-header">
                                <div>
                                    <h3>{table.tableNumber}</h3>
                                    <span className={
                                        table.isActive
                                            ? 'table-status active'
                                            : 'table-status inactive'
                                    }>
                                        {table.isActive ? 'Active' : 'Inactive'}
                                    </span>
                                </div>
                            </div>

                            <div className="table-qr-area">
                                {qrImages[table.id] ? (
                                    <img
                                        src={qrImages[table.id]}
                                        alt={`QR code for ${table.tableNumber}`}
                                    />
                                ) : (
                                    <div className="qr-placeholder">
                                        <span>QR code</span>
                                        <button
                                            type="button"
                                            onClick={() => generateQr(table)}
                                        >
                                            Generate QR
                                        </button>
                                    </div>
                                )}
                            </div>

                            <p className="table-qr-url">
                                {customerUrl(table)}
                            </p>

                            <div className="table-actions">
                                <button
                                    type="button"
                                    onClick={() => generateQr(table)}
                                >
                                    Show QR
                                </button>

                                <button
                                    type="button"
                                    onClick={() => handleDownload(table)}
                                >
                                    Download
                                </button>

                                <button
                                    type="button"
                                    onClick={() => handlePrint(table)}
                                >
                                    Print
                                </button>

                                <button
                                    type="button"
                                    className={table.isActive ? 'danger' : 'success-button'}
                                    disabled={busyTable === table.id}
                                    onClick={() => handleToggle(table)}
                                >
                                    {table.isActive ? 'Deactivate' : 'Activate'}
                                </button>

                                <button
                                    type="button"
                                    className="regenerate-button"
                                    disabled={busyTable === table.id}
                                    onClick={() => handleRotateToken(table)}
                                >
                                    Regenerate QR
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    )
}
