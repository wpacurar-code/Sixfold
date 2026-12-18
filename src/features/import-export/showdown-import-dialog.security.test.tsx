import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { MAX_PASTE_LENGTH } from '@/domain';
import { useTeamsStore } from '@/features/teams';
import { fixtureContext } from '@/test/fixtures/data';
import { svGarchomp, teamOf } from '@/test/fixtures/teams';
import { renderWithProviders } from '@/test/render';

import { ShowdownImportDialog } from './showdown-import-dialog';

const ctx = fixtureContext('scarlet-violet');

beforeEach(() => {
  localStorage.clear();
  const team = teamOf('scarlet-violet', [svGarchomp()], { id: 'team-import' });
  useTeamsStore.setState({ teams: { [team.id]: team }, order: [team.id] });
  renderWithProviders(
    <ShowdownImportDialog open onOpenChange={() => undefined} team={team} ctx={ctx} />,
  );
});

describe('ShowdownImportDialog paste limit (SEC-02)', () => {
  it('caps the textarea and explains the limit once it is reached', () => {
    const box = screen.getByRole('textbox', { name: 'Showdown text' });
    expect(box).toHaveAttribute('maxLength', String(MAX_PASTE_LENGTH));
    expect(screen.queryByText(/limited to 20,000 characters/)).not.toBeInTheDocument();

    fireEvent.change(box, { target: { value: 'x'.repeat(MAX_PASTE_LENGTH) } });
    const notice = screen.getByText(/limited to 20,000 characters/);
    expect(box.getAttribute('aria-describedby')).toContain(notice.id);
  });
});
