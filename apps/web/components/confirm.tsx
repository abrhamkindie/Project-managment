'use client';

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle, Trash2, UserX, X } from 'lucide-react';
import clsx from 'clsx';

type ConfirmTone = 'danger' | 'primary';

type ConfirmOptions = {
    title: string;
    description?: string;
    confirmLabel?: string;
    cancelLabel?: string;
    tone?: ConfirmTone;
    icon?: ReactNode;
};

type PendingConfirm = ConfirmOptions & {
    resolve: (value: boolean) => void;
};

const ConfirmContext = createContext<(options: ConfirmOptions) => Promise<boolean>>(
    () => Promise.resolve(false),
);

export function ConfirmProvider({ children }: { children: ReactNode }) {
    const [pending, setPending] = useState<PendingConfirm | null>(null);

    const confirm = useCallback((options: ConfirmOptions) => {
        return new Promise<boolean>((resolve) => {
            setPending({ ...options, resolve });
        });
    }, []);

    const close = useCallback((value: boolean) => {
        pending?.resolve(value);
        setPending(null);
    }, [pending]);

    return (
        <ConfirmContext.Provider value={confirm}>
            {children}
            {pending ? (
                <ConfirmDialog
                    title={pending.title}
                    description={pending.description}
                    confirmLabel={pending.confirmLabel}
                    cancelLabel={pending.cancelLabel}
                    tone={pending.tone}
                    icon={pending.icon}
                    onClose={() => close(false)}
                    onConfirm={() => close(true)}
                />
            ) : null}
        </ConfirmContext.Provider>
    );
}

export function useConfirm() {
    return useContext(ConfirmContext);
}

function ConfirmDialog({
    title,
    description,
    confirmLabel = 'Confirm',
    cancelLabel = 'Cancel',
    tone = 'primary',
    icon,
    onClose,
    onConfirm,
}: ConfirmOptions & { onClose: () => void; onConfirm: () => void }) {
    const panel = useRef<HTMLDivElement>(null);
    const resolvedIcon = icon ?? (tone === 'danger' ? <Trash2 className="h-5 w-5" /> : <AlertTriangle className="h-5 w-5" />);

    return (
        <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-backdrop/60 px-4 backdrop-blur-sm"
            onMouseDown={(event) => event.target === event.currentTarget && onClose()}
        >
            <div
                ref={panel}
                role="dialog"
                aria-modal="true"
                aria-labelledby="confirm-title"
                tabIndex={-1}
                className="card w-full max-w-md animate-fade-in bg-elevated p-6 shadow-pop outline-none"
            >
                <div className="flex items-start gap-4">
                    <span
                        className={clsx(
                            'flex h-11 w-11 shrink-0 items-center justify-center rounded-full',
                            tone === 'danger' ? 'bg-red-50 text-red-600' : 'bg-brand-50 text-brand-600',
                        )}
                    >
                        {resolvedIcon}
                    </span>
                    <div className="min-w-0 flex-1">
                        <h2 id="confirm-title" className="text-base font-semibold text-ink">
                            {title}
                        </h2>
                        {description ? <p className="mt-1 text-sm text-ink-muted">{description}</p> : null}
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close"
                        className="shrink-0 rounded-md p-1 text-ink-faint transition hover:bg-hover hover:text-ink"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>
                <div className="mt-6 flex items-center justify-end gap-2">
                    <button
                        type="button"
                        onClick={onClose}
                        className="btn btn-ghost btn-sm"
                    >
                        {cancelLabel}
                    </button>
                    <button
                        type="button"
                        onClick={onConfirm}
                        className={clsx('btn btn-sm', tone === 'danger' ? 'btn-danger' : 'btn-primary')}
                    >
                        {confirmLabel}
                    </button>
                </div>
            </div>
        </div>
    );
}

export { UserX };
