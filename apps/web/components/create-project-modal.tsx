'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import clsx from 'clsx';
import { FolderKanban, Palette, Users, FileText } from 'lucide-react';
import { PROJECT_COLORS } from '~/lib/format';
import { useCreateProject, usePeople, usePresence } from '~/lib/hooks';
import { projectPath } from '~/lib/paths';
import type { ProjectVisibility } from '~/lib/types';
import { Button, Field, Input, Modal, Select, Spinner, Textarea } from './ui';
import { UserPicker } from './user-picker';

/**
 * Project creation.
 *
 * Only the fields an MVP needs are here; the project settings screen edits the rest later.
 * The response is the new project, so the modal can navigate straight to its board rather than
 * waiting for the list to refetch.
 */
export function CreateProjectModal({ orgId, slug, onClose }: { orgId: string; slug: string; onClose: () => void }) {
    const router = useRouter();
    const people = usePeople(orgId);
    const presence = usePresence(orgId);
    const create = useCreateProject(orgId);

    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [color, setColor] = useState(PROJECT_COLORS[0] ?? '#6366f1');
    const [visibility, setVisibility] = useState<ProjectVisibility>('organization');
    const [memberIds, setMemberIds] = useState<string[]>([]);

    const submit = (event: FormEvent) => {
        event.preventDefault();
        if (name.trim().length < 2) return;
        create.mutate(
            {
                name: name.trim(),
                description: description.trim() || null,
                color,
                visibility,
                memberIds,
            },
            {
                onSuccess: (project) => {
                    onClose();
                    router.push(projectPath(slug, project.id));
                },
            },
        );
    };

    return (
        <Modal
            title="New project"
            description="Projects hold the tasks your team works through, together with the people responsible for them."
            onClose={onClose}
            width="max-w-2xl"
            footer={
                <>
                    <Button variant="ghost" onClick={onClose}>
                        Cancel
                    </Button>
                    <Button variant="primary" type="submit" form="create-project" loading={create.isPending} disabled={name.trim().length < 2} icon={<FolderKanban className="h-4 w-4" />}>
                        Create project
                    </Button>
                </>
            }
        >
            <form id="create-project" onSubmit={submit} className="space-y-6">
                <section className="space-y-3">
                    <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ink-faint">
                        <FileText className="h-3.5 w-3.5" aria-hidden />
                        Project details
                    </h3>
                    <Field label="Name" required error={name.length > 0 && name.trim().length < 2 ? 'At least 2 characters' : undefined}>
                        <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Website redesign" maxLength={100} autoFocus />
                    </Field>

                    <Field label="Description" hint="Optional. What is the outcome of this project?">
                        <Textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={2000} />
                    </Field>
                </section>

                <section className="space-y-3">
                    <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ink-faint">
                        <Palette className="h-3.5 w-3.5" aria-hidden />
                        Appearance and access
                    </h3>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Color" hint="Used to identify the project across the app.">
                            <div className="flex flex-wrap gap-2 pt-1">
                                {PROJECT_COLORS.map((candidate) => (
                                    <button
                                        key={candidate}
                                        type="button"
                                        aria-label={`Use ${candidate}`}
                                        aria-pressed={candidate === color}
                                        onClick={() => setColor(candidate)}
                                        style={{ backgroundColor: candidate }}
                                        className={clsx(
                                            'h-7 w-7 rounded-full transition',
                                            candidate === color ? 'ring-2 ring-brand-500 ring-offset-2' : 'hover:scale-110',
                                        )}
                                    />
                                ))}
                            </div>
                            <div className="mt-2 flex items-center gap-2 text-xs text-ink-muted">
                                <span className="h-3 w-3 rounded-full" style={{ backgroundColor: color }} aria-hidden />
                                Selected color
                            </div>
                        </Field>

                        <Field label="Visibility" hint="Private projects are visible to their members only.">
                            <Select value={visibility} onChange={(event) => setVisibility(event.target.value as ProjectVisibility)}>
                                <option value="organization">Whole workspace</option>
                                <option value="private">Members only</option>
                            </Select>
                        </Field>
                    </div>
                </section>

                <section className="space-y-3">
                    <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-ink-faint">
                        <Users className="h-3.5 w-3.5" aria-hidden />
                        Members
                    </h3>
                    {people.isPending ? (
                        <Spinner label="Loading people…" />
                    ) : (
                        <UserPicker
                            label="Project members"
                            users={people.people}
                            value={memberIds}
                            presence={presence.byUser}
                            onChange={setMemberIds}
                            emptyHint="Invite teammates first — projects need people."
                        />
                    )}
                </section>
            </form>
        </Modal>
    );
}
