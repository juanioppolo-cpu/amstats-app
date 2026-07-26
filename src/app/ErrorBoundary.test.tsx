import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AppErrorBoundary } from './ErrorBoundary';

describe('AppErrorBoundary', () => {
  it('shows a safe recovery screen without rendering raw errors', () => {
    const Thrower = () => {
      throw new Error('secret diagnostic');
    };

    render(
      <AppErrorBoundary>
        <Thrower />
      </AppErrorBoundary>,
    );

    expect(
      screen.getByText('No pudimos cargar esta pantalla'),
    ).toBeInTheDocument();
    expect(screen.queryByText('secret diagnostic')).not.toBeInTheDocument();
  });
});
