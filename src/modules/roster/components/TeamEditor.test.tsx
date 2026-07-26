import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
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

  it('rejects a manipulated sport value and applies field error semantics', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<TeamEditor organizationId="org-1" onSubmit={onSubmit} />);
    await user.type(screen.getByLabelText('Nombre del equipo'), 'Primera');
    fireEvent.change(screen.getByLabelText('Deporte'), { target: { value: 'tennis' } });
    await user.click(screen.getByRole('button', { name: 'Guardar equipo' }));

    expect(screen.getByText('Seleccioná rugby o hockey.')).toBeInTheDocument();
    expect(screen.getByLabelText('Deporte')).toHaveAttribute('aria-describedby', 'team-sport-error');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('enforces trimmed team name and category limits', async () => {
    const user = userEvent.setup();
    render(<TeamEditor organizationId="org-1" onSubmit={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Nombre del equipo'), { target: { value: ` ${'a'.repeat(121)} ` } });
    fireEvent.change(screen.getByLabelText('Categoría'), { target: { value: ` ${'b'.repeat(81)} ` } });
    await user.click(screen.getByRole('button', { name: 'Guardar equipo' }));

    expect(screen.getByText('El nombre debe tener entre 1 y 120 caracteres.')).toBeInTheDocument();
    expect(screen.getByText('La categoría puede tener hasta 80 caracteres.')).toBeInTheDocument();
  });

  it('locks all controls and ignores same-tick duplicate submits while saving', async () => {
    let resolveSave!: () => void;
    const onSubmit = vi.fn(() => new Promise<void>((resolve) => { resolveSave = resolve; }));
    const { container } = render(<TeamEditor organizationId="org-1" onSubmit={onSubmit} />);
    fireEvent.change(screen.getByLabelText('Nombre del equipo'), { target: { value: 'Primera' } });
    fireEvent.submit(container.querySelector('form')!);
    fireEvent.submit(container.querySelector('form')!);

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText('Nombre del equipo')).toBeDisabled();
    expect(screen.getByLabelText('Deporte')).toBeDisabled();
    resolveSave();
    await waitFor(() => expect(screen.getByLabelText('Nombre del equipo')).not.toBeDisabled());
  });
});
