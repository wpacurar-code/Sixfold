import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { defensiveProfile } from '@/domain';
import { fixtureContext } from '@/test/fixtures/data';
import { svTeam } from '@/test/fixtures/teams';
import { renderWithProviders } from '@/test/render';

import { formatMultiplier } from './format';
import { WeaknessHeatmap } from './weakness-heatmap';

const ctx = fixtureContext('scarlet-violet');
const team = svTeam();

function rowFor(type: string) {
  const header = screen.getByRole('rowheader', { name: new RegExp(`^${type}`, 'i') });
  const row = header.closest('tr');
  if (!row) throw new Error(`no row for ${type}`);
  return row;
}

/** Visible cell texts (multipliers and totals), ignoring the screen-reader text. */
function visibleCells(row: HTMLElement): string[] {
  return within(row)
    .getAllByRole('cell')
    .map((cell) => {
      const visible = cell.querySelector('[aria-hidden]');
      return (visible ?? cell.firstChild)?.textContent ?? '';
    });
}

describe('WeaknessHeatmap', () => {
  it('is a captioned table with a column per member and the totals', () => {
    renderWithProviders(<WeaknessHeatmap members={team.members} ctx={ctx} />);
    const table = screen.getByRole('table', { name: /damage multiplier each team member takes/i });
    const headers = within(table).getAllByRole('columnheader');
    expect(headers.map((h) => h.textContent)).toEqual([
      'Attack',
      'Chompy',
      'Gengar',
      'Garganacl',
      'Dondozo',
      'Wash Rotom',
      'Clefable',
      'Weak',
      'Resist',
      'Immune',
    ]);
    // One row per attacking type of Gen 9 (18).
    expect(within(table).getAllByRole('rowheader')).toHaveLength(18);
  });

  it('prints every multiplier the domain computes, blank for neutral', () => {
    renderWithProviders(<WeaknessHeatmap members={team.members} ctx={ctx} />);
    for (const row of defensiveProfile(team.members, ctx).rows) {
      const cells = visibleCells(rowFor(row.attacker));
      expect(cells.slice(0, 6)).toEqual(row.perMember.map(formatMultiplier));
      expect(cells.slice(6).map((c) => c.trim())).toEqual([
        String(row.weak),
        String(row.resist),
        String(row.immune),
      ]);
    }
  });

  it('shows known matchups: Ice is 4× on Garchomp, Normal can’t touch Gengar', () => {
    renderWithProviders(<WeaknessHeatmap members={team.members} ctx={ctx} />);
    expect(visibleCells(rowFor('ice'))[0]).toBe('4×');
    expect(visibleCells(rowFor('normal'))[1]).toBe('0');
    expect(within(rowFor('ice')).getByText('Chompy: 4× damage (double weak)')).toBeInTheDocument();
  });

  it('highlights the shared weakness (Grass) and only that one', () => {
    renderWithProviders(<WeaknessHeatmap members={team.members} ctx={ctx} />);
    const grass = rowFor('grass');
    expect(grass).toHaveAttribute('data-shared', 'true');
    expect(within(grass).getByText('(shared weakness)')).toBeInTheDocument();
    expect(visibleCells(grass)[6]?.trim()).toBe('3');
    expect(document.querySelectorAll('tr[data-shared]')).toHaveLength(1);
    expect(screen.getByText('Shared weaknesses: Grass.')).toBeInTheDocument();
  });
});
