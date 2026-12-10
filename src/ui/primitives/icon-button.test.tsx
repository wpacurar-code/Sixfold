import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { XIcon } from 'lucide-react';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { installDomShims, renderWithUi } from '../test-utils';
import { IconButton } from './icon-button';

beforeAll(installDomShims);

describe('IconButton', () => {
  it('uses the label as its accessible name and fires on Enter', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    renderWithUi(<IconButton label="Remove member" icon={<XIcon />} onClick={onClick} />);

    const button = screen.getByRole('button', { name: 'Remove member' });
    await user.tab();
    expect(button).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('shows the label as a tooltip on keyboard focus', async () => {
    const user = userEvent.setup();
    renderWithUi(<IconButton label="Remove member" icon={<XIcon />} />);

    await user.tab();
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Remove member');
  });

  it('requires a label at the type level', () => {
    // @ts-expect-error: `label` is required, because an icon alone is not an accessible name.
    const element = <IconButton icon={<XIcon />} />;
    expect(element.props).not.toHaveProperty('label');
  });
});
