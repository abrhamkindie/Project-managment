'use client';

import { useState } from 'react';
import clsx from 'clsx';
import { CheckCircle2, Play, Plus, Trash2 } from 'lucide-react';
import {
    useCycles,
    useCloseCycle,
    useCreateCycle,
    useDeleteCycle,
    useUpdateCycle,
} from '~/lib/hooks';
import { formatDate } from '~/lib/format';
import type { CycleDto } from '~/lib/types';
import { Button, Field, Input, Modal, ProgressBar, Skeleton } from '../ui';
import { useConfirm } from '../confirm';

function todayPlus(days: number): string {
    const date = new Date();
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
}

export function CyclesModal({ projectId, canEdit, onClose }: { projectId: string; canEdit: boolean; onClose: () => void }) {
    const cycles = useCycles(projectId);
    const create = useCreateCycle(projectId);
    const update = useUpdateCycle(projectId);
    const close = useCloseCycle(projectId);
    const remove = useDeleteCycle(projectId);
    const confirm = useConfirm();

    const [draft, setDraft] = useState({ name: '', startsAt: todayPlus(0), endsAt: todayPlus(14) });
    const [showForm, setShowForm] = useState(false);

    const submit = () => {
        if (!draft.name.trim()) return;
        create.mutate(
            { name: draft.name.trim(), startsAt: `${draft.startsAt}T00:00:00.000Z`, endsAt: `${draft.endsAt}T00:00:00.000Z` },
            {
                onSuccess: () => {
                    setDraft({ name: '', startsAt: todayPlus(0), endsAt: todayPlus(14) });
                    setShowForm(false);
                },
            },
        );
    };

    return (
        <Modal title="Cycles" description="Time-boxed slices of this project's backlog." onClose={onClose} width="max-w-2xl">
            <div className="space-y-4">
                <ul className="card divide-y divide-line overflow-hidden">
                    {cycles.isLoading ? <li className="px-3 py-2"><Skeleton className="h-8" /></li> : null}
                    {cycles.data?.map((cycle) => (
                        <CycleRow
                            key={cycle.id}
                            cycle={cycle}
                            canEdit={canEdit}
                            busy={update.isPending || close.isPending || remove.isPending}
                            onActivate={() => update.mutate({ cycleId: cycle.id, patch: { status: 'active' } })}
                            onCloseCycle={() => close.mutate(cycle.id)}
                            onDelete={async () => {
                                if (await confirm({ title: 'Delete cycle', description: `Delete ${cycle.name}? Tasks are detached.`, confirmLabel: 'Delete', tone: 'danger', icon: <Trash2 className="h-5 w-5" /> })) {
                                    remove.mutate(cycle.id);
                                }
                            }}
                        />
                    ))}
                    {!cycles.isLoading && (cycles.data?.length ?? 0) === 0 ? (
                        <li className="px-3 py-2 text-sm text-ink-muted">No cycles yet.</li>
                    ) : null}
                </ul>

                {canEdit ? (
                    <div className="space-y-3 border-t border-line pt-3">
                        {showForm ? (
                            <>
                                <p className="text-xs font-semibold uppercase text-ink-faint">New cycle</p>
                                <Field label="Name">
                                    <Input value={draft.name} autoFocus placeholder="Cycle 3" onChange={(event) => setDraft((d) => ({ ...d, name: event.target.value }))} />
                                </Field>
                                <div className="grid grid-cols-2 gap-3">
                                    <Field label="Starts">
                                        <Input type="date" value={draft.startsAt} max={draft.endsAt || undefined} onChange={(event) => setDraft((d) => ({ ...d, startsAt: event.target.value }))} />
                                    </Field>
                                    <Field label="Ends">
                                        <Input type="date" value={draft.endsAt} min={draft.startsAt || undefined} onChange={(event) => setDraft((d) => ({ ...d, endsAt: event.target.value }))} />
                                    </Field>
                                </div>
                                <div className="flex justify-end gap-2">
                                    <Button size="sm" variant="ghost" onClick={() => setShowForm(false)}>
                                        Cancel
                                    </Button>
                                    <Button size="sm" variant="primary" loading={create.isPending} disabled={!draft.name.trim()} onClick={submit}>
                                        Create cycle
                                    </Button>
                                </div>
                            </>
                        ) : (
                            <Button size="sm" variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => setShowForm(true)}>
                                New cycle
                            </Button>
                        )}
                    </div>
                ) : null}
            </div>
        </Modal>
    );
}

function CycleRow({
    cycle,
    canEdit,
    busy,
    onActivate,
    onCloseCycle,
    onDelete,
}: {
    cycle: CycleDto;
    canEdit: boolean;
    busy: boolean;
    onActivate: () => void;
    onCloseCycle: () => void;
    onDelete: () => void;
}) {
    const pct = cycle.taskCount > 0 ? Math.round((cycle.doneCount / cycle.taskCount) * 100) : 0;
    const isActive = cycle.status === 'active';
    return (
        <li className="flex items-center gap-3 px-3 py-2">
            <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                    <span className="truncate text-base font-semibold text-ink">{cycle.name}</span>
                    <span
                        className={clsx(
                            'inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase',
                            isActive ? 'bg-brand-50 text-brand-700' : 'bg-canvas text-ink-muted border border-line',
                        )}
                    >
                        {cycle.status}
                    </span>
                </div>
                <div className="mt-1 flex items-center gap-2 text-sm text-ink-muted">
                    <span>#{cycle.number}</span>
                    <span>·</span>
                    <span>{formatDate(cycle.startsAt)} – {formatDate(cycle.endsAt)}</span>
                    {cycle.taskCount > 0 ? (
                        <>
                            <span>·</span>
                            <span>{cycle.doneCount}/{cycle.taskCount} done</span>
                        </>
                    ) : null}
                </div>
                {cycle.taskCount > 0 ? (
                    <ProgressBar value={pct} className="mt-2 h-1 w-full" tone={pct === 100 ? 'success' : 'brand'} />
                ) : null}
            </div>
            {canEdit ? (
                <div className="flex shrink-0 items-center gap-1">
                    {cycle.status !== 'active' ? (
                        <button
                            type="button"
                            disabled={busy}
                            onClick={onActivate}
                            className="rounded-md p-1 text-ink-faint transition hover:bg-brand-50 hover:text-brand-700 disabled:opacity-50"
                            aria-label={`Start ${cycle.name}`}
                        >
                            <Play className="h-4 w-4" />
                        </button>
                    ) : (
                        <button
                            type="button"
                            disabled={busy}
                            onClick={onCloseCycle}
                            className="rounded-md p-1 text-ink-faint transition hover:bg-green-50 hover:text-green-700 disabled:opacity-50"
                            aria-label={`Close ${cycle.name}`}
                        >
                            <CheckCircle2 className="h-4 w-4" />
                        </button>
                    )}
                    <button
                        type="button"
                        disabled={busy}
                        onClick={onDelete}
                        className="rounded-md p-1 text-ink-faint transition hover:bg-red-50 hover:text-danger disabled:opacity-50"
                        aria-label={`Delete ${cycle.name}`}
                    >
                        <Trash2 className="h-4 w-4" />
                    </button>
                </div>
            ) : null}
        </li>
    );
}
