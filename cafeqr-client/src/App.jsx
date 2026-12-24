import { Component, useEffect, useState } from 'react';
import {
    BrowserRouter,
    NavLink,
    Route,
    Routes,
    Navigate,
    useLocation,
    useNavigate
} from 'react-router-dom';

import CustomerMenuPage from './pages/CustomerMenuPage';
import LiveOrdersPage from './pages/LiveOrdersPage';
import AdminLoginPage from './pages/AdminLoginPage';
import MenuManagementPage from './pages/MenuManagementPage';
import TablesManagementPage from './pages/TablesManagementPage';
import CounterBillingPage from './pages/CounterBillingPage';
import KitchenDisplayPage from './pages/KitchenDisplayPage';
import ReportsPage from './pages/ReportsPage';
import SettingsPage from './pages/SettingsPage';
import WaiterCallTopup from './components/WaiterCallTopup';

const NAV_ITEMS = [
    { to: '/admin', label: 'Live Orders', end: true },
    { to: '/admin/kitchen', label: 'Kitchen Display' },
    { to: '/admin/menu', label: 'Menu Management' },
    { to: '/admin/tables', label: 'Tables & QR' },
    { to: '/admin/billing', label: 'Counter Billing' },
    { to: '/admin/reports', label: 'Sales Reports' },
    { to: '/admin/settings', label: 'Settings' }
];

class RouteErrorBoundary extends Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false };
    }

    static getDerivedStateFromError() {
        return { hasError: true };
    }

    render() {
        if (this.state.hasError) {
            return (
                <div className="container">
                    <div className="notice error-msg">
                        <h2>Something interrupted this view</h2>
                        <p>Reload the page or return to the café menu to continue.</p>
                        <button
                            type="button"
                            onClick={() => window.location.assign('/')}
                        >
                            Back to Menu
                        </button>
                    </div>
                </div>
            );
        }

        return this.props.children;
    }
}

function OwnerGuard({ children }) {
    const token = localStorage.getItem('cafeqr_owner_token');

    if (!token) {
        return <Navigate to="/admin/login" replace />;
    }

    return children;
}

function OwnerLayout({ children }) {
    const navigate = useNavigate();
    const location = useLocation();
    const [drawerOpen, setDrawerOpen] = useState(false);
    const email = localStorage.getItem('cafeqr_owner_email') || 'Owner';

    useEffect(() => {
        setDrawerOpen(false);
    }, [location.pathname]);

    function logout() {
        localStorage.removeItem('cafeqr_owner_token');
        localStorage.removeItem('cafeqr_owner_email');
        navigate('/admin/login');
    }

    return (
        <div className="owner-shell">
            <WaiterCallTopup />

            <nav className="top-nav" aria-label="Owner Navigation">
                <div className="nav-brand">
                    <span className="nav-brand-dot" aria-hidden="true" />
                    <div>
                        <strong>CafeQR</strong>
                        <small>Console</small>
                    </div>
                </div>

                <button
                    type="button"
                    className="nav-toggle secondary"
                    aria-expanded={drawerOpen}
                    aria-label="Toggle navigation menu"
                    onClick={() => setDrawerOpen((prev) => !prev)}
                >
                    {drawerOpen ? 'Close' : 'Menu'}
                </button>

                <div className={`nav-links ${drawerOpen ? 'is-open' : ''}`}>
                    {NAV_ITEMS.map((item) => (
                        <NavLink
                            key={item.to}
                            to={item.to}
                            end={item.end}
                            className={({ isActive }) =>
                                isActive ? 'nav-link is-active' : 'nav-link'
                            }
                        >
                            {item.label}
                        </NavLink>
                    ))}
                </div>

                <div className={`nav-account ${drawerOpen ? 'is-open' : ''}`}>
                    <span className="nav-email" title={email}>
                        {email}
                    </span>
                    <button
                        type="button"
                        className="logout-btn"
                        onClick={logout}
                    >
                        Logout
                    </button>
                </div>
            </nav>

            <main className="owner-main">
                <RouteErrorBoundary>{children}</RouteErrorBoundary>
            </main>
        </div>
    );
}

export default function App() {
    return (
        <BrowserRouter>
            <RouteErrorBoundary>
                <Routes>
                    <Route path="/" element={<CustomerMenuPage />} />
                    <Route path="/admin/login" element={<AdminLoginPage />} />

                    <Route
                        path="/admin"
                        element={
                            <OwnerGuard>
                                <OwnerLayout>
                                    <LiveOrdersPage />
                                </OwnerLayout>
                            </OwnerGuard>
                        }
                    />
                    <Route
                        path="/admin/kitchen"
                        element={
                            <OwnerGuard>
                                <OwnerLayout>
                                    <KitchenDisplayPage />
                                </OwnerLayout>
                            </OwnerGuard>
                        }
                    />
                    <Route
                        path="/admin/menu"
                        element={
                            <OwnerGuard>
                                <OwnerLayout>
                                    <MenuManagementPage />
                                </OwnerLayout>
                            </OwnerGuard>
                        }
                    />
                    <Route
                        path="/admin/tables"
                        element={
                            <OwnerGuard>
                                <OwnerLayout>
                                    <TablesManagementPage />
                                </OwnerLayout>
                            </OwnerGuard>
                        }
                    />
                    <Route
                        path="/admin/billing"
                        element={
                            <OwnerGuard>
                                <OwnerLayout>
                                    <CounterBillingPage />
                                </OwnerLayout>
                            </OwnerGuard>
                        }
                    />
                    <Route
                        path="/admin/reports"
                        element={
                            <OwnerGuard>
                                <OwnerLayout>
                                    <ReportsPage />
                                </OwnerLayout>
                            </OwnerGuard>
                        }
                    />
                    <Route
                        path="/admin/settings"
                        element={
                            <OwnerGuard>
                                <OwnerLayout>
                                    <SettingsPage />
                                </OwnerLayout>
                            </OwnerGuard>
                        }
                    />

                    <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
            </RouteErrorBoundary>
        </BrowserRouter>
    );
}