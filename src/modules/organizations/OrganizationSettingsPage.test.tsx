import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { OrganizationSettingsForm } from './OrganizationSettingsPage';

describe('OrganizationSettingsForm', () => {
  it('locks fields and ignores duplicate submits while an update is pending', async () => {
    let resolveUpdate!: () => void;
    const onSubmit = vi.fn(() => new Promise<void>((resolve) => { resolveUpdate = resolve; }));
    const { container } = render(<OrganizationSettingsForm organization={{ id: 'org-1', name: 'Org', slug: 'org', status: 'active' }} onSubmit={onSubmit} />);
    expect(container.querySelector('.workspace-page')).toBeInTheDocument();
    expect(container.querySelector('.workspace-card')).toBeInTheDocument();
    fireEvent.submit(container.querySelector('form')!);
    fireEvent.submit(container.querySelector('form')!);

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText('Nombre')).toBeDisabled();
    expect(screen.getByLabelText('Identificador')).toBeDisabled();
    resolveUpdate();
    await waitFor(() => expect(screen.getByLabelText('Nombre')).not.toBeDisabled());
  });
});
