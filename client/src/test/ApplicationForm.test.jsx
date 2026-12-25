import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ApplicationForm from '../components/ApplicationForm';

describe('ApplicationForm', () => {
  it('shows errors for the required fields and does not submit', async () => {
    const onSubmit = vi.fn();
    render(<ApplicationForm submitLabel="Add application" onSubmit={onSubmit} />);
    await userEvent.click(screen.getByRole('button', { name: 'Add application' }));
    expect(screen.getByText('Company is required')).toBeInTheDocument();
    expect(screen.getByText('Role is required')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits only the form fields', async () => {
    const onSubmit = vi.fn().mockResolvedValue();
    render(<ApplicationForm submitLabel="Save" onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText('Company *'), 'Frigga Cloud');
    await userEvent.type(screen.getByLabelText('Role *'), 'SDE Intern');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ company: 'Frigga Cloud', role: 'SDE Intern', status: 'Applied' }));
    expect(Object.keys(onSubmit.mock.calls[0][0])).not.toContain('_id');
  });

  it('shows field errors returned by the server', async () => {
    const error = { response: { data: { error: 'Please check the highlighted fields', details: [{ field: 'link', message: 'Enter a full link' }] } } };
    render(<ApplicationForm submitLabel="Save" onSubmit={vi.fn().mockRejectedValue(error)} />);
    await userEvent.type(screen.getByLabelText('Company *'), 'A');
    await userEvent.type(screen.getByLabelText('Role *'), 'B');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter a full link')).toBeInTheDocument();
    expect(screen.getByText('Please check the highlighted fields')).toBeInTheDocument();
  });
});
