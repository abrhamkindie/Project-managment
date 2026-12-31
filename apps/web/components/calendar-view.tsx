'use client';

import { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import { addMonths, format } from 'date-fns';
import clsx from 'clsx';
import { ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react';
import { dayKeyOf, PRIORITY_LABEL } from '~/lib/format';
import { projectPath } from '~/lib/paths';
import { useProjects, useTasks, useUpdateTask } from '~/lib/hooks';
import type { CustomFieldDto, CustomFieldFilterDto, TaskCardDto } from '~/lib/types';
import { AvatarStack, Button, EmptyState, ErrorNote, Skeleton } from './ui';

const DAY_MS = 86_400_000;
const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const CELLS = 42;
const DAY_LIMIT = 4;

const dayNumber = (key: string) => Math.round(Date.parse(`${key}T00:00:00Z`) / DAY_MS);
const dayKey = (index: number) => new Date(index * DAY_MS).toISOString().slice(0, 10);
const currentMonthKey = () => new Date().toISOString().slice(0, 7);

function todayKey(timezone?: string): string {
    const fallback = new Date().toISOString().slice(0, 10);
    if (!timezone) return fallback;
    try {
        return new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    } catch {
        return fallback;
    }
}

const dayStamp = (key: string) => `${key}T00:00:00.000Z`;

export interface CalendarFilters {
    term?: string;
    labelId?: string;
    cycleId?: string;
    fieldFilter?: CustomFieldFilterDto | null;
    fields?: CustomFieldDto[];
    mineOnly?: boolean;
}

export function CalendarView({
    orgId,
    slug,
    viewerId,
    timezone,
    projectId = null,
    canEdit = true,
    onOpen,
    selectedTaskId = null,
    filters,
}: {
    orgId: string;
    slug: string;
    viewerId: string;
    timezone?: string;
    projectId?: string | null;
    canEdit?: boolean;
    onOpen?: (taskId: string) => void;
    selectedTaskId?: string | null;
    filters?: CalendarFilters;
}) {
    const [month, setMonth] = useState(currentMonthKey);
    const [internalMineOnly, setInternalMineOnly] = useState(false);
    const [dropKey, setDropKey] = useState<string | null>(null);
    const [expandedDays, setExpandedDays] = useState<Set<string>>(new Set());
    const [selectedDay, setSelectedDay] = useState<string>(() => todayKey(timezone));
    const update = useUpdateTask();

    const cells = useMemo(() => {
        const first = dayNumber(`${month}-01`);
        const start = first - ((first + 3) % 7);
        return Array.from({ length: CELLS }, (_, offset) => dayKey(start + offset));
    }, [month]);

    const showMineToggle = !projectId;
    const effectiveMineOnly = showMineToggle ? internalMineOnly : (filters?.mineOnly ?? false);

    const tasks = useTasks(orgId, {
        ...(projectId ? { projectId } : {}),
        ...(effectiveMineOnly ? { assigneeId: viewerId } : {}),
        ...(filters?.term?.trim() ? { search: filters.term.trim() } : {}),
        ...(filters?.labelId ? { labelId: filters.labelId } : {}),
        ...(filters?.cycleId ? { cycleId: filters.cycleId } : {}),
        ...(filters?.fieldFilter ? { fieldFilters: JSON.stringify([filters.fieldFilter]) } : {}),
        dueAfter: dayStamp(cells[0]),
        dueBefore: `${cells[CELLS - 1]}T23:59:59.999Z`,
        orderBy: 'dueDate',
        pageSize: 200,
    });
    const projects = useProjects(orgId);

    const tintById = useMemo(() => {
        const map = new Map<string, { name: string; color: string; canEdit: boolean }>();
        for (const project of projects.data?.items ?? []) map.set(project.id, { name: project.name, color: project.color, canEdit: project.canEdit ?? false });
        return map;
    }, [projects.data]);

    const byDay = useMemo(() => {
        const map = new Map<string, { task: TaskCardDto; anchor: boolean }[]>();
        const push = (key: string, task: TaskCardDto, anchor: boolean) => {
            const bucket = map.get(key);
            if (bucket) bucket.push({ task, anchor });
            else map.set(key, [{ task, anchor }]);
        };
        for (const task of tasks.data?.items ?? []) {
            const dueKey = dayKeyOf(task.dueDate);
            if (!dueKey) continue;
            push(dueKey, task, true);
            const startKey = dayKeyOf(task.startDate);
            if (startKey && startKey < dueKey) {
                for (const key of cells) {
                    if (key >= startKey && key < dueKey) push(key, task, false);
                }
            }
        }
        return map;
    }, [tasks.data, cells]);

    const today = todayKey(timezone);
    const monthLabel = useMemo(() => format(new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1, 1), 'MMMM yyyy'), [month]);

    const shift = useCallback((delta: number) => setMonth((value) => format(addMonths(new Date(Number(value.slice(0, 4)), Number(value.slice(5, 7)) - 1, 1), delta), 'yyyy-MM')), []);

    const reschedule = useCallback(
        (taskId: string, key: string) => {
            const task = (tasks.data?.items ?? []).find((candidate) => candidate.id === taskId);
            const due = dayNumber(key);
            if (!task || !Number.isFinite(due)) return;
            const patch: { dueDate: string; startDate?: string | null } = { dueDate: dayStamp(key) };
            const start = dayKeyOf(task.startDate);
            if (start) {
                const span = Math.max(0, due - dayNumber(start));
                patch.startDate = dayStamp(dayKey(Math.max(0, due - span)));
            }
            update.mutate({ taskId, patch });
        },
        [tasks.data, update],
    );

    const truncated = (tasks.data?.total ?? 0) > (tasks.data?.items.length ?? 0);

    const toggleExpanded = useCallback((key: string) => {
        setExpandedDays((previous) => {
            const next = new Set(previous);
            if (next.has(key)) next.delete(key);
            else next.add(key);
            return next;
        });
    }, []);

    const selectedDayInView = cells.includes(selectedDay) ? selectedDay : cells[0];
    const selectedEntries = byDay.get(selectedDayInView) ?? [];

    return (
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden">
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2 shadow-sm">
                <div className="flex items-center gap-2">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                        <CalendarDays className="h-5 w-5" aria-hidden />
                    </span>
                    <h2 className="text-xl font-semibold text-ink">{monthLabel}</h2>
                </div>
                <div className="flex items-center gap-1">
                    <Button size="sm" variant="ghost" aria-label="Previous month" onClick={() => shift(-1)}>
                        <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <Button size="sm" variant="ghost" aria-label="Next month" onClick={() => shift(1)}>
                        <ChevronRight className="h-4 w-4" />
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => { setMonth(currentMonthKey()); setSelectedDay(todayKey(timezone)); }}>
                        Today
                    </Button>
                </div>
                {showMineToggle ? (
                    <button
                        type="button"
                        className={clsx('btn btn-sm', internalMineOnly ? 'btn-primary' : 'btn-secondary')}
                        onClick={() => setInternalMineOnly((value) => !value)}
                    >
                        Only mine
                    </button>
                ) : null}
                {tasks.isFetching ? <span className="text-xs text-ink-faint">Loading…</span> : null}
                <span className="ml-auto text-xs tabular-nums text-ink-faint">
                    {tasks.data?.total ?? 0} scheduled
                    {truncated ? ' · showing first 200' : ''}
                </span>
            </div>

            {tasks.isError ? <ErrorNote error={tasks.error} /> : null}

            {tasks.isPending ? (
                <Skeleton className="min-h-[60vh] flex-1" />
            ) : (
                <div className="grid min-h-0 flex-1 gap-4 overflow-hidden lg:grid-cols-[minmax(0,1fr)_340px]">
                    <div className="card min-h-0 overflow-auto rounded-xl">
                        <div className="grid grid-cols-7 border-b border-line bg-canvas/80 text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                            {WEEK_DAYS.map((day) => (
                                <div key={day} className="px-2 py-2 text-center">
                                    {day}
                                </div>
                            ))}
                        </div>

                        <div className="grid grid-cols-7 auto-rows-[minmax(116px,1fr)]">
                            {cells.map((key) => {
                                const inMonth = key.slice(0, 7) === month;
                                const entries = byDay.get(key) ?? [];
                                const expanded = expandedDays.has(key);
                                const shown = expanded ? entries : entries.slice(0, DAY_LIMIT);
                                const isToday = key === today;
                                const isSelectedDay = key === selectedDayInView;
                                return (
                                    <div
                                        key={key}
                                        onDragOver={(event) => {
                                            if (!canEdit) return;
                                            event.preventDefault();
                                            setDropKey(key);
                                        }}
                                        onDragLeave={() => setDropKey((value) => (value === key ? null : value))}
                                        onDrop={(event) => {
                                            event.preventDefault();
                                            setDropKey(null);
                                            if (!canEdit) return;
                                            const id = event.dataTransfer.getData('text/plain');
                                            if (id) reschedule(id, key);
                                        }}
                                        className={clsx(
                                            'flex min-h-[116px] flex-col gap-1.5 border-b border-r border-line p-1.5 transition-colors',
                                            inMonth ? 'bg-surface' : 'bg-canvas/40 text-ink-faint',
                                            dropKey === key && 'bg-brand-50 ring-1 ring-inset ring-brand-300',
                                            isSelectedDay && 'ring-1 ring-inset ring-brand-400/60',
                                            isToday && 'bg-brand-50/40',
                                        )}
                                    >
                                        <button
                                            type="button"
                                            onClick={() => setSelectedDay(key)}
                                            className={clsx(
                                                'self-start rounded-md px-1.5 py-0.5 text-xs font-medium tabular-nums transition',
                                                isToday ? 'bg-brand-500 font-semibold text-white shadow-sm' : inMonth ? 'text-ink-muted hover:bg-hover' : 'text-ink-faint hover:bg-hover',
                                            )}
                                            aria-label={`Show ${key}`}
                                            aria-pressed={isSelectedDay}
                                        >
                                            {Number(key.slice(8, 10))}
                                        </button>

                                        <div className="flex flex-col gap-1">
                                            {shown.map(({ task, anchor }) => {
                                                const project = tintById.get(task.projectId);
                                                const tint = project?.color ?? 'rgb(var(--brand-500))';
                                                const dim = task.status === 'done' || task.status === 'canceled';
                                                const selected = task.id === selectedTaskId;

                                                if (!anchor) {
                                                    const bar = (
                                                        <div
                                                            role="button"
                                                            tabIndex={onOpen ? 0 : -1}
                                                            title={task.title}
                                                            onClick={() => onOpen?.(task.id)}
                                                            className={clsx('h-2 rounded-full opacity-75 transition', onOpen ? 'cursor-pointer hover:opacity-100' : '', dim && 'opacity-40', selected && 'ring-1 ring-brand-400')}
                                                            style={{ backgroundColor: tint }}
                                                        />
                                                    );
                                                    return onOpen || !slug ? (
                                                        <span key={task.id}>{bar}</span>
                                                    ) : (
                                                        <Link key={task.id} href={`${projectPath(slug, task.projectId)}?task=${task.id}`} className="block">
                                                            {bar}
                                                        </Link>
                                                    );
                                                }

                                                const draggable = canEdit && (projectId ? true : project?.canEdit === true);
                                                const chip = (
                                                    <span className="block min-w-0 flex-1">
                                                        {!projectId && project ? (
                                                            <span className="block truncate text-[9px] font-semibold uppercase tracking-wide text-ink-faint">{project.name}</span>
                                                        ) : null}
                                                        <span className="flex items-center gap-1">
                                                            {task.isOverdue ? <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-danger" aria-label="Overdue" /> : null}
                                                            <span className={clsx('min-w-0 truncate text-[11px] leading-tight', dim ? 'text-ink-faint line-through' : 'text-ink')}>{task.title}</span>
                                                        </span>
                                                    </span>
                                                );
                                                const content = onOpen || !slug ? (
                                                    <button type="button" className="flex min-w-0 flex-1 text-left" onClick={() => onOpen?.(task.id)}>
                                                        {chip}
                                                    </button>
                                                ) : (
                                                    <Link href={`${projectPath(slug, task.projectId)}?task=${task.id}`} className="flex min-w-0 flex-1">
                                                        {chip}
                                                    </Link>
                                                );
                                                return (
                                                    <div
                                                        key={task.id}
                                                        draggable={draggable}
                                                        onDragStart={(event) => event.dataTransfer.setData('text/plain', task.id)}
                                                        title={`${task.title} · ${PRIORITY_LABEL[task.priority]}${project ? ` · ${project.name}` : ''}`}
                                                        className={clsx(
                                                            'flex items-center gap-1.5 rounded-md border border-line bg-canvas px-1.5 py-1 shadow-sm transition',
                                                            'border-l-[3px]',
                                                            dim ? 'opacity-55' : '',
                                                            draggable ? 'cursor-grab active:cursor-grabbing' : '',
                                                            selected ? 'ring-1 ring-brand-400' : '',
                                                        )}
                                                        style={{ borderLeftColor: tint }}
                                                    >
                                                        {content}
                                                        {task.assignees.length > 0 ? <AvatarStack users={task.assignees} max={1} /> : null}
                                                    </div>
                                                );
                                            })}

                                            {entries.length > shown.length ? (
                                                <button
                                                    type="button"
                                                    onClick={() => toggleExpanded(key)}
                                                    className="px-1 text-[11px] font-medium text-brand-600 hover:underline"
                                                >
                                                    +{entries.length - shown.length} more
                                                </button>
                                            ) : expanded && entries.length > DAY_LIMIT ? (
                                                <button
                                                    type="button"
                                                    onClick={() => toggleExpanded(key)}
                                                    className="px-1 text-[11px] font-medium text-brand-600 hover:underline"
                                                >
                                                    Show less
                                                </button>
                                            ) : null}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    <aside className="card flex min-h-0 flex-col overflow-hidden rounded-xl">
                        <header className="border-b border-line bg-canvas/60 px-4 py-3">
                            <h3 className="text-sm font-semibold text-ink">
                                {format(new Date(Number(selectedDayInView.slice(0, 4)), Number(selectedDayInView.slice(5, 7)) - 1, Number(selectedDayInView.slice(8, 10))), 'EEEE, MMMM d')}
                            </h3>
                            <p className="mt-0.5 text-xs text-ink-faint">
                                {selectedEntries.length === 0 ? 'Nothing scheduled' : `${selectedEntries.length} task${selectedEntries.length === 1 ? '' : 's'}`}
                            </p>
                        </header>
                        <div className="min-h-0 flex-1 overflow-auto p-3">
                            {selectedEntries.length === 0 ? (
                                <EmptyState
                                    icon={<CalendarDays className="h-8 w-8" />}
                                    title="Free day"
                                    description="No task is scheduled on this day."
                                />
                            ) : (
                                <ul className="space-y-2">
                                    {selectedEntries.map(({ task, anchor }) => {
                                        const project = tintById.get(task.projectId);
                                        const tint = project?.color ?? 'rgb(var(--brand-500))';
                                        const dim = task.status === 'done' || task.status === 'canceled';
                                        const selected = task.id === selectedTaskId;
                                        const body = (
                                            <span className="min-w-0 flex-1">
                                                <span className="flex items-center gap-1.5">
                                                    {task.isOverdue ? <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-danger" aria-label="Overdue" /> : null}
                                                    <span className={clsx('truncate text-sm font-medium', dim ? 'text-ink-faint line-through' : 'text-ink')}>{task.title}</span>
                                                </span>
                                                <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-faint">
                                                    {!projectId && project ? <span className="truncate">{project.name}</span> : null}
                                                    <span>{anchor ? 'Due' : 'In progress'}</span>
                                                    {task.priority !== 'none' ? <span className={clsx('font-medium', task.priority === 'urgent' ? 'text-state-urgent' : task.priority === 'high' ? 'text-state-high' : 'text-ink-muted')}>{PRIORITY_LABEL[task.priority]}</span> : null}
                                                </span>
                                            </span>
                                        );
                                        return (
                                            <li key={task.id}>
                                                {onOpen || !slug ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => onOpen?.(task.id)}
                                                        className={clsx('flex w-full items-start gap-2.5 rounded-lg border border-line bg-canvas/60 px-3 py-2.5 text-left transition hover:bg-hover', selected && 'ring-1 ring-brand-400')}
                                                    >
                                                        <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-canvas" style={{ backgroundColor: tint }} aria-hidden />
                                                        {body}
                                                        {task.assignees.length > 0 ? <AvatarStack users={task.assignees} max={1} /> : null}
                                                    </button>
                                                ) : (
                                                    <Link
                                                        href={`${projectPath(slug, task.projectId)}?task=${task.id}`}
                                                        className={clsx('flex w-full items-start gap-2.5 rounded-lg border border-line bg-canvas/60 px-3 py-2.5 transition hover:bg-hover', selected && 'ring-1 ring-brand-400')}
                                                    >
                                                        <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-canvas" style={{ backgroundColor: tint }} aria-hidden />
                                                        {body}
                                                        {task.assignees.length > 0 ? <AvatarStack users={task.assignees} max={1} /> : null}
                                                    </Link>
                                                )}
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </div>
                    </aside>
                </div>
            )}

            {truncated ? <p className="text-xs text-ink-faint">Showing the first 200 scheduled tasks in this range — narrow it with “Only mine” or open the project.</p> : null}
        </div>
    );
}
