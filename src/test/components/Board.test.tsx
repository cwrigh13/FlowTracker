import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../../App';
import { AuthProvider } from '../../contexts/AuthContext';
import { OnboardingProvider } from '../../contexts/OnboardingContext';
import { api } from '../../services/apiFactory';

const renderBoard = async () => {
  api.setToken('test-token');
  render(<AuthProvider><OnboardingProvider><App /></OnboardingProvider></AuthProvider>);
  await userEvent.click(await screen.findByRole('button', { name: /figure it out myself/i }));
  await screen.findByText('Wooden train set: wheel snapped off');
};

const cardTitles = () => screen.getAllByRole('heading', { level: 4 }).map(h => h.textContent);
const filter = (group: RegExp, name: string) =>
  userEvent.click(within(screen.getByRole('group', { name: group })).getByRole('button', { name }));

describe('Board', () => {
  beforeEach(renderBoard);

  it('filters by collection', async () => {
    await filter(/collection/i, 'Robotics & Coding');
    expect(cardTitles()).toEqual(['Coding robot: will not hold a charge', 'Coding robot: left wheel jammed']);
  });

  it('filters by branch', async () => {
    await filter(/branch/i, 'Westgate Plaza');
    expect(cardTitles()).toEqual([
      'Marble run: 12 pieces short of the contents list',
      'Thermal camera: carry case latch broken'
    ]);
  });

  it('shows suggestions without an empty barcode line', async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Suggestions' }));
    expect(cardTitles()).toContain('Buy a second karaoke machine');
    expect(screen.queryByText(/Barcode:/)).not.toBeInTheDocument();
  });
});
