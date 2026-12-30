import { describe, expect, it } from 'vitest';
import { SAMPLE_BRANCHES, SAMPLE_COLLECTIONS, createSampleIssues } from '../../data/sampleData';
import { mockApiService as api } from '../../services/mockApi';

describe('sample tickets', () => {
  const issues = createSampleIssues();

  it('gives every ticket one known collection and a known branch', () => {
    issues.forEach(issue => {
      expect(issue.collections, issue.title).toHaveLength(1);
      expect(SAMPLE_BRANCHES).toContain(issue.location);
    });
  });

  it('uses every collection', () => {
    SAMPLE_COLLECTIONS.forEach(collection => {
      expect(issues.some(issue => issue.collections?.[0].id === collection.id), collection.name).toBe(true);
    });
  });

  it('moves every ticket forward in time', () => {
    issues.forEach(issue => {
      const dates = issue.status_history!.map(step => step.created_at);
      expect([...dates].sort(), issue.title).toEqual(dates);
      expect(dates[dates.length - 1] <= new Date().toISOString()).toBe(true);
    });
  });
});

describe('mockApi', () => {
  it('returns every ticket for a barcode, newest first', async () => {
    const { data } = await api.getIssueHistoryByBarcode('LOT-0305');
    expect(data?.map(issue => issue.title)).toEqual([
      'Coding robot: will not hold a charge',
      'Coding robot: left wheel jammed'
    ]);
  });

  it('keeps the collection, branch and assignee of a new ticket', async () => {
    const { data } = await api.createIssue({
      title: 'Bubble machine leaks', type: 'problem', collection_ids: ['1'], location: 'Westgate Plaza', assigned_to: '2'
    });
    expect(data).toMatchObject({ collections: [{ name: 'Toys' }], location: 'Westgate Plaza' });
    expect(data?.assignee?.first_name).toBe('Sarah');
  });

  it('records a move, and clears the resolved date if the ticket is reopened', async () => {
    const { data: issue } = await api.createIssue({ title: 'Drone will not pair', type: 'problem' });
    const { data: resolved } = await api.updateIssue(issue!.id, { status: 'Resolved/Ready for Circulation' });
    expect(resolved?.resolved_at).toBeTruthy();

    const { data: reopened } = await api.updateIssue(issue!.id, { status: 'In Repair' });
    expect(reopened?.resolved_at).toBeUndefined();
    const history = (await api.getIssues()).data.find(i => i.id === issue!.id) as { status_history?: unknown[] };
    expect(history.status_history).toHaveLength(3);
  });

  it('updates the collection and assignee shown on the card', async () => {
    const { data } = await api.updateIssue('1', { collection_ids: ['5'], assigned_to: '3' });
    expect(data?.collections?.[0].name).toBe('Robotics & Coding');
    expect(data?.assignee?.first_name).toBe('Mike');
  });
});
