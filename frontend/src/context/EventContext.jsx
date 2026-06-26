import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { eventsApi, updatesApi } from '../services/api';

const EventContext = createContext(null);

const WS_BASE = (import.meta.env.VITE_API_BASE || 'http://localhost:3001').replace(/^http/, 'ws');

export function EventProvider({ children }) {
  const [events,  setEvents]  = useState([]);
  const [updates, setUpdates] = useState({});   // { [eventId]: Update[] }
  const [loadingEvents, setLoadingEvents] = useState(true);
  const wsRef = useRef(null);

  // ── Fetch event list on mount ─────────────────────────────
  useEffect(() => {
    eventsApi.list({ limit: 50 })
      .then(res => setEvents(res.data?.events || res.data || []))
      .catch(() => {})
      .finally(() => setLoadingEvents(false));
  }, []);

  // ── WebSocket for real-time updates ──────────────────────
  useEffect(() => {
    const connect = () => {
      try {
        const ws = new WebSocket(`${WS_BASE}/ws`);
        wsRef.current = ws;
        ws.onmessage = (e) => {
          try {
            const msg = JSON.parse(e.data);
            if (msg.type === 'NEW_UPDATE' && msg.update) {
              const upd = msg.update;
              setUpdates(prev => ({
                ...prev,
                [upd.eventId]: [upd, ...(prev[upd.eventId] || [])],
              }));
            }
          } catch { /* non-JSON frame — ignore */ }
        };
        ws.onclose = () => { setTimeout(connect, 3000); };
      } catch { /* WebSocket not available in test env */ }
    };
    connect();
    return () => wsRef.current?.close();
  }, []);

  // ── Events ────────────────────────────────────────────────
  const getEvent = useCallback((id) => events.find(e => String(e.id) === String(id)), [events]);

  const refreshEvents = useCallback(async (params = {}) => {
    const res = await eventsApi.list({ limit: 50, ...params });
    const list = res.data?.events || res.data || [];
    setEvents(list);
    return list;
  }, []);

  // ── Updates ───────────────────────────────────────────────
  const fetchUpdates = useCallback(async (eventId) => {
    const res = await updatesApi.list(eventId);
    const list = res.data?.updates || res.data || [];
    setUpdates(prev => ({ ...prev, [eventId]: list }));
    return list;
  }, []);

  const getUpdates = useCallback((eventId) =>
    (updates[eventId] || []).slice().sort((a, b) => new Date(b.timestamp || b.created_at) - new Date(a.timestamp || a.created_at)),
  [updates]);

  const addUpdate = useCallback(async (eventId, payload) => {
    const res = await updatesApi.create(eventId, payload);
    const upd = res.data?.update || res.data;
    setUpdates(prev => ({ ...prev, [eventId]: [upd, ...(prev[eventId] || [])] }));
    return upd;
  }, []);

  const editUpdate = useCallback(async (eventId, updateId, changes) => {
    const res = await updatesApi.patch(eventId, updateId, changes);
    const upd = res.data?.update || res.data;
    setUpdates(prev => ({
      ...prev,
      [eventId]: (prev[eventId] || []).map(u => String(u.id) === String(updateId) ? upd : u),
    }));
    return upd;
  }, []);

  const deleteUpdate = useCallback(async (eventId, updateId) => {
    await updatesApi.remove(eventId, updateId);
    setUpdates(prev => ({
      ...prev,
      [eventId]: (prev[eventId] || []).filter(u => String(u.id) !== String(updateId)),
    }));
  }, []);

  return (
    <EventContext.Provider value={{
      events, loadingEvents, getEvent, refreshEvents,
      updates, fetchUpdates, getUpdates,
      addUpdate, editUpdate, deleteUpdate,
    }}>
      {children}
    </EventContext.Provider>
  );
}

export const useEvents = () => {
  const ctx = useContext(EventContext);
  if (!ctx) throw new Error('useEvents must be used inside EventProvider');
  return ctx;
};
