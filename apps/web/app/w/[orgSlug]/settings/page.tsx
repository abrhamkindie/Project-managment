import type { Metadata } from 'next';
import { SettingsView } from '~/components/settings-view';
import { requireWorkspace } from '~/lib/server-session';

export const metadata: Metadata = { title: 'Settings' };

export default async function WorkspaceSettingsPage({ params }: { params: Promise<{ orgSlug: string }> }) {
    const { orgSlug } = await params;
    const { session } = await requireWorkspace(orgSlug);
    return <SettingsView session={session} embedded />;
}
