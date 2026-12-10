import { useQuery } from '@tanstack/react-query';
import { LayersIcon, PlusIcon } from 'lucide-react';

import { useGames } from '@/data/hooks';
import { datasetQuery } from '@/data/queries';
import { Button, EmptyState, SectionLabel } from '@/ui';

import { useTeamsList } from './hooks';
import { useNow } from './relative-time';
import { TeamTile } from './team-tile';

/** The home page's grid of saved teams, or an empty state that starts the first one. */
export function SavedTeams({ onCreate }: { onCreate: () => void }) {
  const teams = useTeamsList();
  const games = useGames();
  const now = useNow();
  // Names only label the sprites, so the dataset loads in the background, never blocking.
  const { data: dataset } = useQuery(datasetQuery());
  const pokemonName = (id: number) => dataset?.pokemon.get(id)?.displayName;
  const gameBySlug = new Map(games.map((game) => [game.slug, game]));

  return (
    <section aria-labelledby="saved-teams" className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between gap-4">
        <SectionLabel asChild>
          <h2 id="saved-teams">Your teams</h2>
        </SectionLabel>
        {teams.length > 0 && (
          <span className="numeric text-xs text-muted">{teams.length} saved in this browser</span>
        )}
      </div>
      {teams.length === 0 ? (
        <EmptyState
          icon={<LayersIcon aria-hidden />}
          title="No teams yet"
          description="Your teams are saved in this browser as you build. Start one and it will show up here."
          action={
            <Button variant="primary" onClick={onCreate}>
              <PlusIcon aria-hidden />
              Start your first team
            </Button>
          }
        />
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {teams.map((team) => (
            <li key={team.id} className="flex">
              <TeamTile
                team={team}
                game={gameBySlug.get(team.game)}
                pokemonName={pokemonName}
                now={now}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
