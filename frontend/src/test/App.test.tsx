import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AppRoutes } from '../App';
import { AppProvider } from '../app/AppContext';

function renderAt(initialRoute: string) {
  return render(
    <AppProvider>
      <MemoryRouter initialEntries={[initialRoute]}>
        <AppRoutes />
      </MemoryRouter>
    </AppProvider>
  );
}

describe('Rememberly Phase 01 UI & Navigation', () => {
  it('renders Welcome screen and navigates to Dashboard on Get Started', () => {
    renderAt('/');
    expect(screen.getByText('Speak it. Save it. Remember it.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /get started/i }));
    expect(screen.getByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
  });

  it('toggles a reminder completion state on All Reminders', () => {
    renderAt('/reminders');
    const toggleBtn = screen.getByRole('button', {
      name: /mark "Call Mom about Sunday dinner" as completed/i,
    });
    fireEvent.click(toggleBtn);
    expect(
      screen.getByRole('button', {
        name: /mark "Call Mom about Sunday dinner" as active/i,
      })
    ).toBeInTheDocument();
  });

  it('creates a manual reminder through the confirmation screen', () => {
    renderAt('/create/manual');
    fireEvent.change(screen.getByLabelText(/title/i), {
      target: { value: 'Buy fresh vegetables' },
    });
    fireEvent.click(screen.getByRole('button', { name: /review & confirm/i }));

    expect(screen.getByRole('heading', { name: 'Confirm Reminder' })).toBeInTheDocument();
    expect(screen.getByText('Buy fresh vegetables')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /confirm & save/i }));
    expect(screen.getByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
    expect(screen.getByText('Buy fresh vegetables')).toBeInTheDocument();
  });

  it.each([
    ['/', 'Rememberly'],
    ['/signin', 'Google Sign-In'],
    ['/dashboard', 'Dashboard'],
    ['/create/voice', 'Voice Reminder'],
    ['/create/manual', 'New Reminder'],
    ['/create/confirm', 'Nothing to confirm yet'],
    ['/reminders', 'All Reminders'],
    ['/upcoming', 'Upcoming'],
    ['/categories', 'Categories'],
    ['/reminders/rem-1', 'Reminder Details'],
    ['/settings', 'Settings'],
    ['/calendar', 'Google Calendar'],
  ])('renders route %s without crashing', (route, expectedHeading) => {
    renderAt(route);
    expect(
      screen.getByRole('heading', { name: expectedHeading })
    ).toBeInTheDocument();
  });
});
