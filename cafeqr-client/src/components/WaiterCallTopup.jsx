import { useEffect, useState } from 'react';
import { waiterCallsApi } from '../services/api';
import './WaiterCallTopup.css';

function formatCallTime(createdAt) {
    if (!createdAt) return '';

    // Backend stores UTC time. Display it in Indian Standard Time.
    const date = new Date(
        createdAt.endsWith('Z') || /[+-]\d{2}:\d{2}$/.test(createdAt)
            ? createdAt
            : `${createdAt}Z`
    );

    if (Number.isNaN(date.getTime())) return '';

    return date.toLocaleTimeString('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
    });
}

export default function WaiterCallTopup() {
    const [calls, setCalls] = useState([]);

    useEffect(() => {
        const token = localStorage.getItem('cafeqr_owner_token');
        if (!token) return;

        let active = true;
        let intervalId = null;

        async function poll() {
            try {
                const res = await waiterCallsApi.getActive();

                if (active && Array.isArray(res.data)) {
                    setCalls(res.data);
                }
            } catch (err) {
                const status = err?.response?.status;

                if ((status === 401 || status === 403) && intervalId) {
                    clearInterval(intervalId);
                    intervalId = null;
                }
            }
        }

        poll();
        intervalId = setInterval(poll, 4000);

        return () => {
            active = false;
            if (intervalId) clearInterval(intervalId);
        };
    }, []);

    async function resolveCall(id) {
        try {
            await waiterCallsApi.resolve(id);
            setCalls((prev) => prev.filter((c) => c.id !== id));
        } catch (err) {
            console.error('Failed to resolve waiter call:', err);
        }
    }

    if (calls.length === 0) return null;

    return (
        <div className="wc-stack" role="region" aria-live="assertive" aria-label="Waiter alerts">
            {calls.map((call) => (
                <div className="wc-topup" key={call.id}>
                    <div className="wc-body">
                        <strong>🔔 {call.tableNumber} called waiter</strong>
                        <span>{formatCallTime(call.createdAt)}</span>
                    </div>

                    <button type="button" onClick={() => resolveCall(call.id)}>
                        Attended
                    </button>
                </div>
            ))}
        </div>
    );
}