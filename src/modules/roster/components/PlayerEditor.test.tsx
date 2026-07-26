import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PlayerEditor } from './PlayerEditor';
import { dateOfBirthError, localIsoDate } from './playerValidation';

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
    expect(screen.getByLabelText('Nombre completo')).toBeDisabled();
    expect(screen.getByLabelText('Deporte')).toBeDisabled();
    resolveSubmit();
    await waitFor(() => expect(screen.getByLabelText('Nombre completo')).not.toBeDisabled());
  });

  it('uses local calendar dates for leap-day validation and the max date', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2024, 1, 29, 23, 59));
    render(<PlayerEditor organizationId="org-1" onSubmit={vi.fn()} />);

    expect(localIsoDate()).toBe('2024-02-29');
    expect(dateOfBirthError('2024-02-29')).toBeUndefined();
    expect(dateOfBirthError('2023-02-29')).toBe('Ingresá una fecha válida.');
    expect(dateOfBirthError('2024-03-01')).toBe('La fecha de nacimiento no puede ser futura.');
    expect(screen.getByLabelText('Fecha de nacimiento')).toHaveAttribute('max', '2024-02-29');
    vi.useRealTimers();
  });

  it('enforces trimmed name and position limits before submitting', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<PlayerEditor organizationId="org-1" onSubmit={onSubmit} />);
    fireEvent.change(screen.getByLabelText('Nombre completo'), { target: { value: ` ${'a'.repeat(161)} ` } });
    fireEvent.change(screen.getByLabelText('Posición'), { target: { value: ` ${'b'.repeat(81)} ` } });
    await user.click(screen.getByRole('button', { name: 'Guardar atleta' }));

    expect(screen.getByText('El nombre debe tener entre 1 y 160 caracteres.')).toBeInTheDocument();
    expect(screen.getByText('La posición puede tener hasta 80 caracteres.')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('allows a retry after a rejected submission while ignoring synchronous duplicate submits', async () => {
    const onSubmit = vi.fn().mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce(undefined);
    const { container } = render(<PlayerEditor organizationId="org-1" onSubmit={onSubmit} />);
    fireEvent.change(screen.getByLabelText('Nombre completo'), { target: { value: 'Ana Pérez' } });
    fireEvent.submit(container.querySelector('form')!);
    fireEvent.submit(container.querySelector('form')!);
    await screen.findByText('No pudimos guardar el atleta. Intentá nuevamente.');
    expect(onSubmit).toHaveBeenCalledTimes(1);

    fireEvent.submit(container.querySelector('form')!);
    expect(onSubmit).toHaveBeenCalledTimes(2);
  });
});
