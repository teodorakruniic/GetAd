// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import Home from '../pages/Home.jsx';

vi.mock('../auth-context.js', () => ({
  useAuth: () => ({ user: { id: 1, role: 'creator' }, loading: false }),
}));

const fetchQuests = vi.fn();
let container;
let root;

beforeEach(() => {
  fetchQuests.mockReset();
  vi.stubGlobal('fetch', fetchQuests);
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

function quest(id, title, description = '') {
  return { id, title, description, company: { name: 'Test' }, assets: [], reward_amount: 75, deadline: '2099-10-21' };
}

function page(quests, number = 1, total = quests.length) {
  return { ok: true, json: async () => ({
    quests, page: number, pageSize: 12, total, totalPages: Math.ceil(total / 12),
  }) };
}

async function renderHome() {
  await act(async () => root.render(<MemoryRouter><Home /></MemoryRouter>));
}

function params(index = -1) {
  const [url] = fetchQuests.mock.calls.at(index);
  return Object.fromEntries(new URL(url, 'http://localhost').searchParams);
}

function field(name) {
  return container.querySelector(`[name="${name}"]`);
}

async function enterSearch(value) {
  await act(async () => {
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setValue.call(field('q'), value);
    field('q').dispatchEvent(new Event('input', { bubbles: true }));
  });
}

async function clickButton(label) {
  const button = [...container.querySelectorAll('button')].find((element) => element.textContent === label);
  await act(async () => button.click());
}

it('submits a trimmed search, encodes special characters and renders title and description matches', async () => {
  fetchQuests.mockResolvedValueOnce(page([])).mockResolvedValueOnce(page([
    quest(1, 'Živ & zdrav'),
    quest(2, 'Pomlad', 'Živ & pisan svet'),
  ]));
  await renderHome();
  expect(params()).toEqual({ page: '1' });
  await enterSearch(' Živ & ');
  expect(fetchQuests).toHaveBeenCalledTimes(1);
  await clickButton('Uporabi');
  expect(params()).toEqual({ page: '1', q: 'Živ &', sort: 'newest' });
  expect(fetchQuests.mock.lastCall[0]).toContain('q=%C5%BDiv+%26');
  expect([...container.querySelectorAll('h3')].map(({ textContent }) => textContent)).toEqual(['Živ & zdrav', 'Pomlad']);
  expect(container.querySelector('a[href="/questi/2"]')).toBeTruthy();
});

it('preserves applied settings on page changes and resets the page on submit and clear', async () => {
  const first = Array.from({ length: 12 }, (_, index) => quest(index + 1, `Quest ${index + 1}`));
  fetchQuests.mockResolvedValueOnce(page([]))
    .mockResolvedValueOnce(page(first, 1, 13))
    .mockResolvedValueOnce(page([quest(13, 'Zadnji quest')], 2, 13))
    .mockResolvedValueOnce(page(first, 1, 13))
    .mockResolvedValueOnce(page([quest(13, 'Zadnji quest')], 2, 13))
    .mockResolvedValueOnce(page(first, 1, 13));
  await renderHome();
  await enterSearch('oglas');
  field('minReward').value = '50';
  field('maxReward').value = '100';
  field('deadlineTo').value = '2099-10-21';
  field('sort').value = 'reward_desc';
  await act(async () => container.querySelector('form').requestSubmit());
  const filters = { q: 'oglas', minReward: '50', maxReward: '100', deadlineTo: '2099-10-21', sort: 'reward_desc' };
  expect(params()).toEqual({ ...filters, page: '1' });
  expect(container.querySelectorAll('h3')).toHaveLength(12);
  await clickButton('Naslednja');
  expect(params()).toEqual({ ...filters, page: '2' });
  expect(container.textContent).toContain('Zadnji quest');
  expect(container.textContent).toContain('Stran 2 od 2');

  field('sort').value = 'deadline_asc';
  await clickButton('Uporabi');
  const changed = { ...filters, sort: 'deadline_asc' };
  expect(params()).toEqual({ ...changed, page: '1' });
  await clickButton('Naslednja');
  field('minReward').value = '70';
  await clickButton('Počisti iskanje');
  expect(params()).toEqual({
    page: '1', minReward: '50', maxReward: '100', deadlineTo: '2099-10-21', sort: 'deadline_asc',
  });
  expect(field('q').value).toBe('');
});

it('distinguishes loading, empty results, and request errors', async () => {
  const pending = Promise.withResolvers();
  fetchQuests.mockReturnValueOnce(pending.promise)
    .mockResolvedValueOnce({ ok: false, json: async () => ({ error: 'Neveljavna razvrstitev.' }) })
    .mockRejectedValueOnce(new TypeError('Failed to fetch'));
  await renderHome();
  expect(container.querySelector('[role="status"]').textContent).toContain('Nalagam');
  await act(async () => pending.resolve(page([])));
  expect(container.querySelector('[role="status"]').textContent).toBe('Ni najdenih questov');
  await clickButton('Uporabi');
  expect(container.querySelector('[role="alert"]').textContent).toBe('Neveljavna razvrstitev.');
  expect(container.querySelector('[role="status"]').textContent).toBe('');
  await clickButton('Uporabi');
  expect(container.querySelector('[role="alert"]').textContent).toBe('Questov ni bilo mogoče naložiti.');
});

it('aborts superseded requests and ignores a response that still arrives later', async () => {
  const oldResponse = Promise.withResolvers();
  fetchQuests.mockReturnValueOnce(oldResponse.promise)
    .mockResolvedValueOnce(page([quest(2, 'Novi rezultat')]));
  await renderHome();
  await enterSearch('novi');
  await clickButton('Uporabi');
  expect(fetchQuests.mock.calls[0][1].signal.aborted).toBe(true);
  await act(async () => oldResponse.resolve(page([quest(1, 'Zastareli rezultat')])));
  expect(container.textContent).toContain('Novi rezultat');
  expect(container.textContent).not.toContain('Zastareli rezultat');
});

it('requests the last available page once when the results shrink', async () => {
  fetchQuests.mockResolvedValueOnce(page([quest(1, 'Začetni quest')], 1, 13))
    .mockResolvedValueOnce(page([], 2, 1))
    .mockResolvedValueOnce(page([quest(2, 'Preostali quest')], 1, 1));
  await renderHome();
  await clickButton('Naslednja');
  expect(fetchQuests.mock.calls.map((_, index) => params(index).page)).toEqual(['1', '2', '1']);
  expect(container.textContent).toContain('Preostali quest');
  expect(container.querySelector('nav')).toBeNull();
});
