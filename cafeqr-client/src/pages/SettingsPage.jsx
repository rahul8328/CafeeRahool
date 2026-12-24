
import { useEffect, useState } from 'react';
import { settingsApi } from '../services/api';
import './SettingsPage.css';

const initialSettings = {
    cafeName: '',
    phoneNumber: '',
    email: '',
    address: '',
    openingTime: '09:00',
    closingTime: '22:00',
    gstNumber: '',
    invoicePrefix: 'INV',
    receiptFooter: 'Thank you for visiting!'
};

export default function SettingsPage() {
    const [settings, setSettings] = useState(initialSettings);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');

    useEffect(() => {
        loadSettings();
    }, []);

    async function loadSettings() {
        try {
            setLoading(true);
            setError('');

            const response = await settingsApi.get();
            setSettings({
                ...initialSettings,
                ...response.data
            });
        } catch (err) {
            setError(
                err.response?.data?.message ||
                'Unable to load cafe settings.'
            );
        } finally {
            setLoading(false);
        }
    }

    function handleChange(event) {
        const { name, value } = event.target;

        setSettings(previous => ({
            ...previous,
            [name]: value
        }));

        setMessage('');
    }

    async function handleSubmit(event) {
        event.preventDefault();

        setSaving(true);
        setMessage('');
        setError('');

        try {
            const payload = {
                cafeName: settings.cafeName.trim(),
                phoneNumber: settings.phoneNumber.trim(),
                email: settings.email.trim(),
                address: settings.address.trim(),
                openingTime: settings.openingTime,
                closingTime: settings.closingTime,
                gstNumber: settings.gstNumber.trim(),
                invoicePrefix: settings.invoicePrefix.trim(),
                receiptFooter: settings.receiptFooter.trim()
            };

            const response = await settingsApi.update(payload);

            setSettings({
                ...initialSettings,
                ...response.data.settings
            });

            setMessage('Cafe settings saved successfully.');
        } catch (err) {
            const data = err.response?.data;

            setError(
                data?.message ||
                (data?.errors
                    ? Object.values(data.errors).flat().join(' ')
                    : 'Unable to save settings.')
            );
        } finally {
            setSaving(false);
        }
    }

    if (loading) {
        return <div className="settings-page">Loading settings...</div>;
    }

    return (
        <div className="settings-page">
            <div className="settings-header">
                <div>
                    <h1>Cafe Settings</h1>
                    <p>Manage your cafe information and receipt details.</p>
                </div>

                <button
                    type="button"
                    className="settings-refresh"
                    onClick={loadSettings}
                >
                    Refresh
                </button>
            </div>

            {message && (
                <div className="settings-success">{message}</div>
            )}

            {error && (
                <div className="settings-error">{error}</div>
            )}

            <form onSubmit={handleSubmit}>
                <section className="settings-card">
                    <h2>General Information</h2>

                    <div className="settings-grid">
                        <div className="settings-field">
                            <label>Cafe Name *</label>
                            <input
                                name="cafeName"
                                value={settings.cafeName}
                                onChange={handleChange}
                                maxLength="120"
                                required
                            />
                        </div>

                        <div className="settings-field">
                            <label>Phone Number</label>
                            <input
                                name="phoneNumber"
                                value={settings.phoneNumber}
                                onChange={handleChange}
                                maxLength="20"
                            />
                        </div>

                        <div className="settings-field">
                            <label>Email</label>
                            <input
                                type="email"
                                name="email"
                                value={settings.email}
                                onChange={handleChange}
                                maxLength="150"
                            />
                        </div>

                        <div className="settings-field full-width">
                            <label>Cafe Address</label>
                            <textarea
                                name="address"
                                value={settings.address}
                                onChange={handleChange}
                                rows="3"
                                maxLength="500"
                            />
                        </div>
                    </div>
                </section>

                <section className="settings-card">
                    <h2>Business Hours</h2>

                    <div className="settings-grid">
                        <div className="settings-field">
                            <label>Opening Time</label>
                            <input
                                type="time"
                                name="openingTime"
                                value={settings.openingTime}
                                onChange={handleChange}
                                required
                            />
                        </div>

                        <div className="settings-field">
                            <label>Closing Time</label>
                            <input
                                type="time"
                                name="closingTime"
                                value={settings.closingTime}
                                onChange={handleChange}
                                required
                            />
                        </div>
                    </div>
                </section>

                <section className="settings-card">
                    <h2>Tax & Invoice Details</h2>

                    <div className="settings-grid">
                        <div className="settings-field">
                            <label>GST Number</label>
                            <input
                                name="gstNumber"
                                value={settings.gstNumber}
                                onChange={handleChange}
                                maxLength="30"
                                placeholder="Enter GSTIN if registered"
                            />
                        </div>

                        <div className="settings-field">
                            <label>Invoice Prefix</label>
                            <input
                                name="invoicePrefix"
                                value={settings.invoicePrefix}
                                onChange={handleChange}
                                maxLength="20"
                                required
                            />
                        </div>
                    </div>

                    <p className="settings-note">
                        GST number and invoice prefix are stored as cafe
                        settings. Actual GST calculation and invoice numbering
                        will be implemented in the billing module.
                    </p>
                </section>

                <section className="settings-card">
                    <h2>Receipt Customization</h2>

                    <div className="settings-field">
                        <label>Receipt Footer Message</label>
                        <textarea
                            name="receiptFooter"
                            value={settings.receiptFooter}
                            onChange={handleChange}
                            rows="3"
                            maxLength="300"
                            placeholder="Thank you for visiting!"
                        />
                    </div>
                </section>

                <div className="settings-actions">
                    <button
                        type="button"
                        className="settings-cancel"
                        onClick={loadSettings}
                        disabled={saving}
                    >
                        Reset
                    </button>

                    <button
                        type="submit"
                        className="settings-save"
                        disabled={saving}
                    >
                        {saving ? 'Saving...' : 'Save Settings'}
                    </button>
                </div>
            </form>
        </div>
    );
}
