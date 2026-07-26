import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TeamEditor } from './TeamEditor';

afterEach(cleanup);

describe('TeamEditor', () => {
  it('trims the team contract before submitting it', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<TeamEditor organizationId="org-1" onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText('Nombre del equipo'), ' Primera ');
    await user.selectOptions(screen.getByLabelText('Deporte'), 'hockey');
    await user.type(screen.getByLabelText('Categoría'), ' Mayores ');
    await user.click(screen.getByRole('button', { name: 'Guardar equipo' }));

    expect(onSubmit).toHaveBeenCalledWith({
      organizationId: 'org-1',
      name: 'Primera',
      sport: 'hockey',
      category: 'Mayores',
    });
  });
});
