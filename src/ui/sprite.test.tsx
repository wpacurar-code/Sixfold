import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Sprite } from './sprite';
import { artworkUrl, frontUrl, homeUrl } from './sprites';

describe('Sprite', () => {
  it('renders a lazy, CORS-enabled image with reserved dimensions', () => {
    render(<Sprite pokemonId={25} alt="Pikachu" size={96} />);
    const img = screen.getByRole('img', { name: 'Pikachu' });

    expect(img).toHaveAttribute('src', artworkUrl(25));
    expect(img).toHaveAttribute('loading', 'lazy');
    expect(img).toHaveAttribute('decoding', 'async');
    expect(img).toHaveAttribute('crossorigin', 'anonymous');
    expect(img).toHaveAttribute('width', '96');
    expect(img).toHaveAttribute('height', '96');
  });

  it('falls back artwork → home → front sprite → silhouette', () => {
    render(<Sprite pokemonId={25} alt="Pikachu" size={96} />);

    fireEvent.error(screen.getByRole('img', { name: 'Pikachu' }));
    expect(screen.getByRole('img', { name: 'Pikachu' })).toHaveAttribute('src', homeUrl(25));

    fireEvent.error(screen.getByRole('img', { name: 'Pikachu' }));
    expect(screen.getByRole('img', { name: 'Pikachu' })).toHaveAttribute('src', frontUrl(25));

    fireEvent.error(screen.getByRole('img', { name: 'Pikachu' }));
    const placeholder = screen.getByRole('img', { name: 'Pikachu' });
    expect(placeholder).not.toHaveAttribute('src');
    expect(placeholder).toHaveAttribute('data-fallback', 'silhouette');
  });

  it('starts from the best source again when the Pokémon changes', () => {
    const { rerender } = render(<Sprite pokemonId={25} alt="Pikachu" size={96} />);
    fireEvent.error(screen.getByRole('img', { name: 'Pikachu' }));

    rerender(<Sprite pokemonId={26} alt="Raichu" size={96} />);
    expect(screen.getByRole('img', { name: 'Raichu' })).toHaveAttribute('src', artworkUrl(26));
  });

  it('uses shiny URLs when asked', () => {
    render(<Sprite pokemonId={25} alt="Shiny Pikachu" size={96} shiny />);
    expect(screen.getByRole('img', { name: 'Shiny Pikachu' })).toHaveAttribute(
      'src',
      artworkUrl(25, true),
    );
  });
});
