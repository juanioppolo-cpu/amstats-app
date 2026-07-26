import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PlayerEditor } from './PlayerEditor';

afterEach(() => {
  cleanup();
});

describe('PlayerEditor', () => {
  it('submits the canonical dateOfBirth contract', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<PlayerEditor organizationId="org-1" onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText('Nombre completo'), ' Ana Pérez ');
    await user.type(screen.getByLabelText('Fecha de nacimiento'), '2001-02-03');
    await user.selectOptions(screen.getByLabelText('Deporte'), 'hockey');
    await user.click(screen.getByRole('button', { name: 'Guardar atleta' }));

    expect(onSubmit).toHaveBeenCalledWith({
      organizationId: 'org-1',
      fullName: 'Ana Pérez',
      dateOfBirth: '2001-02-03',
      sport: 'hockey',
      position: null,
    });
  });

  it('rejects a future birth date before it reaches the submit handler', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<PlayerEditor organizationId="org-1" onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText('Nombre completo'), 'Ana Pérez');
    await user.type(screen.getByLabelText('Fecha de nacimiento'), '2999-01-01');
    await user.click(screen.getByRole('button', { name: 'Guardar atleta' }));

    expect(screen.getByText('La fecha de nacimiento no puede ser futura.')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('prevents duplicate submission while a save is pending', async () => {
    const user = userEvent.setup();
    let resolveSubmit!: () => void;
    const onSubmit = vi.fn(
      () => new Promise<void>((resolve) => {
        resolveSubmit = resolve;
      }),
    );
    render(<PlayerEditor organizationId="org-1" onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText('Nombre completo'), 'Ana Pérez');
    await user.click(screen.getByRole('button', { name: 'Guardar atleta' }));
    await user.click(screen.getByRole('button', { name: 'Guardando atleta…' }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    resolveSubmit();
  });
});
