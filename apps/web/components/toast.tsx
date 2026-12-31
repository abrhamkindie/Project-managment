'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import clsx from 'clsx';

/**
 * Modal notifications.
 *
 * Mutations across the app report through one channel. Instead of a transient toast, each
 * message is shown as a centered modal that must be acknowledged, so success and failure
 * messages are never missed.
 */

export interface Toast {
    id: number;
    tone: 'success' | 'error' | 'info';
    message: string;
    /** Optional action, e.g. "Undo" or "Open" for a notification. */
    action?: { label: string; onClick: () => void };
}

interface ToastApi {
    push: (toast: Omit<Toast, 'id'>) => void;
    success: (message: string, action?: Toast['action']) => void;
    error: (message: string, action?: Toast['action']) => void;
    info: (message: string, action?: Toast['action']) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
    const [items, setItems] = useState<Toast[]>([]);
    const sequence = useRef(0);

    const push = useCallback((toast: Omit<Toast, 'id'>) => {
        sequence.current += 1;
        const id = sequence.current;
        setItems((current) => [...current, { ...toast, id }]);
    }, []);

    const dismissCurrent = useCallback(() => {
        setItems((current) => current.slice(1));
    }, []);

    const api = useMemo<ToastApi>(
        () => ({
            push,
            success: (message, action) => push({ tone: 'success', message, action }),
            error: (message, action) => push({ tone: 'error', message, action }),
            info: (message, action) => push({ tone: 'info', message, action }),
        }),
        [push],
    );

    // Non-error messages close themselves after a short pause; errors wait for the user.
    useEffect(() => {
        if (items.length === 0) return;
        const current = items[0];
        if (current.tone === 'error') return;
        const timer = window.setTimeout(() => {
            setItems((currentItems) =>
                currentItems.length > 0 && currentItems[0].id === current.id
                    ? currentItems.slice(1)
                    : currentItems,
            );
        }, 2800);
        return () => window.clearTimeout(timer);
    }, [items]);

    const current = items[0];

    return (
        <ToastContext.Provider value={api}>
            {children}
            {current ? (
                <div
                    className="fixed inset-0 z-[60] flex items-center justify-center bg-backdrop/60 p-4 backdrop-blur-sm"
                    role="dialog"
                    aria-modal="true"
                    aria-live="polite"
                >
                    <div className="card w-[min(92vw,420px)] animate-fade-in space-y-4 bg-elevated p-5 shadow-pop">
                        <div className="flex items-start gap-3">
                            <span
                                className={clsx(
                                    'flex h-10 w-10 shrink-0 items-center justify-center rounded-full',
                                    current.tone === 'error' ? 'bg-red-50 text-red-600' : current.tone === 'success' ? 'bg-green-50 text-green-700' : 'bg-brand-50 text-brand-600',
                                )}
                            >
                                {current.tone === 'error' ? (
                                    <AlertTriangle className="h-5 w-5" />
                                ) : current.tone === 'success' ? (
                                    <CheckCircle2 className="h-5 w-5" />
                                ) : (
                                    <Info className="h-5 w-5" />
                                )}
                            </span>
                            <p className="flex-1 text-sm text-ink-soft">{current.message}</p>
                            <button
                                type="button"
                                onClick={dismissCurrent}
                                aria-label="Dismiss"
                                className="shrink-0 text-ink-faint hover:text-ink"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        <div className="flex justify-end gap-2">
                            {current.action ? (
                                <button
                                    type="button"
                                    onClick={() => {
                                        current.action?.onClick();
                                        dismissCurrent();
                                    }}
                                    className="btn btn-secondary btn-sm"
                                >
                                    {current.action.label}
                                </button>
                            ) : null}
                            <button type="button" onClick={dismissCurrent} className="btn btn-primary btn-sm">
                                OK
                            </button>
                        </div>
                    </div>
                </div>
            ) : null}
        </ToastContext.Provider>
    );
}

export function useToast(): ToastApi {
    const context = useContext(ToastContext);
    if (!context) throw new Error('useToast must be used inside <ToastProvider>');
    return context;
}
