// @vitest-environment jsdom
import { act, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import QuestDetail from '../pages/QuestDetail.jsx';
import QuestSubmissions from '../pages/QuestSubmissions.jsx';

let user;
vi.mock('../auth-context.js', () => ({ useAuth: () => ({ user }) }));

let container;
let root;
let navigate;
const request = vi.fn();
const feedback = { comment: '<b>Odlično</b>\nDruga vrstica', created_at: '2026-12-08T10:15:00Z' };
const quest = {
  id: 8, title: 'Poletje', status: 'open', company: { name: 'Test', user_id: 1 },
  deadline: '2099-12-01', reward_amount: 70, assets: [], description: 'Opis', requirements: 'Zahteve',
};
const submission = {
  id: 41, title: 'Video', status: 'approved', description: 'Opis', ai_tool: 'Test', creator: { display_name: 'Ana' },
};

const response = (data, status = 200) => ({ status, ok: status < 400, json: async () => data });
const button = (label) => [...container.querySelectorAll('button')].find((item) => item.textContent === label);
const click = async (label) => act(async () => button(label).click());
const submit = async () => act(async () => container.querySelector('form').requestSubmit());

function Navigation() {
  const go = useNavigate();
  useEffect(() => {
    navigate = go;
  }, [go]);
  return null;
}

function app(path) {
  return (
    <MemoryRouter initialEntries={[path]}>
      <Navigation />
      <Routes>
        <Route path="/questi/:id" element={<QuestDetail />} />
        <Route path="/questi/:id/oddaje" element={<QuestSubmissions />} />
      </Routes>
    </MemoryRouter>
  );
}

async function render(path = '/questi/8/oddaje') {
  await act(async () => root.render(app(path)));
}

async function enter(value) {
  const field = container.querySelector('textarea');
  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
  await act(async () => {
    setter.call(field, value);
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

beforeEach(() => {
  user = { id: 1, role: 'company' };
  request.mockReset();
  vi.stubGlobal('fetch', request);
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function companyPage(status = 'open', rows = [submission, { ...submission, id: 42, title: 'Drug video' }]) {
  request.mockResolvedValueOnce(response({ ...quest, status })).mockResolvedValueOnce(response(rows));
}

it('counts code points, blocks invalid or duplicate sends and updates only one card', async () => {
  companyPage();
  const pending = Promise.withResolvers();
  request.mockReturnValueOnce(pending.promise);
  await render();
  expect(container.querySelectorAll('textarea')).toHaveLength(2);
  await enter(' \n ');
  await submit();
  await enter('😀'.repeat(501));
  await submit();
  expect(request).toHaveBeenCalledTimes(2);
  expect(container.querySelector('[role=alert]').textContent).toContain('1 do 500');

  const comment = '😀'.repeat(498) + '\nŽ';
  await enter(` ${comment} `);
  expect(container.textContent).toContain('500 / 500');
  await act(async () => {
    const form = container.querySelector('form');
    form.requestSubmit();
    form.requestSubmit();
  });
  expect(request).toHaveBeenCalledTimes(3);
  expect(request.mock.lastCall[0]).toBe('/api/quests/8/submissions/41/feedback');
  expect(JSON.parse(request.mock.lastCall[1].body)).toEqual({ comment });
  await act(async () => pending.resolve(response({ submission_id: 41, feedback: { ...feedback, comment } }, 201)));
  expect(container.textContent).toContain(comment);
  expect(container.textContent).toContain('Povratna informacija je shranjena.');
  expect(container.querySelectorAll('textarea')).toHaveLength(1);
});

it.each([409, 401, 'network'])('preserves the draft on %s and reconciles ambiguous results', async (failure) => {
  companyPage();
  if (failure === 'network') request.mockRejectedValueOnce(new Error('Disconnected'));
  else request.mockResolvedValueOnce(response({ error: 'Zahteva zavrnjena' }, failure));
  request.mockResolvedValueOnce(response([{ ...submission, feedback }]));
  await render();
  await enter('Osnutek');
  await submit();
  expect(container.querySelector('textarea').value).toBe('Osnutek');
  expect(container.querySelector('[role=alert]')).toBeTruthy();
  if (failure !== 401) {
    await click('Znova preberi oddaje');
    expect(container.textContent).toContain(feedback.comment);
  }
});

it('distinguishes a failed list from an empty list and keeps the winner action independent', async () => {
  request.mockResolvedValueOnce(response(quest)).mockResolvedValueOnce(response({ error: 'Ni dostopa.' }, 403));
  await render();
  expect(container.querySelector('[role=alert]').textContent).toBe('Ni dostopa.');
  expect(container.textContent).not.toContain('Ni odobrenih oddaj.');

  companyPage('judging', [{ ...submission, feedback }]);
  await act(async () => navigate('/questi/9/oddaje'));
  expect(container.textContent).toContain(feedback.comment);
  await click('Izberi zmagovalca');
  request.mockResolvedValueOnce(response({ ...quest, status: 'closed' })).mockResolvedValueOnce(response(quest));
  await click('Potrdi');
  expect(request).toHaveBeenCalledWith('/api/quests/9/winner', expect.objectContaining({
    method: 'POST', body: JSON.stringify({ submission_id: 41 }),
  }));
});

it('discards late list and POST results when changing quest or account', async () => {
  const oldList = Promise.withResolvers();
  request.mockResolvedValueOnce(response(quest)).mockReturnValueOnce(oldList.promise);
  await render();
  companyPage('open', [submission]);
  await act(async () => navigate('/questi/9/oddaje'));
  await act(async () => oldList.resolve(response([{ ...submission, feedback }])));
  expect(container.textContent).not.toContain(feedback.comment);

  const oldPost = Promise.withResolvers();
  request.mockReturnValueOnce(oldPost.promise);
  await enter('Star osnutek');
  await submit();
  user = { id: 2, role: 'company' };
  companyPage('open', [submission]);
  await render();
  await act(async () => oldPost.resolve(response({ submission_id: 41, feedback }, 201)));
  expect(container.textContent).not.toContain(feedback.comment);
  expect(container.querySelector('textarea').value).toBe('');
});

it('renders feedback as text and preserves it through edit, withdrawal and a fresh visit', async () => {
  user = { id: 2, role: 'creator' };
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  const approved = { ...submission, feedback };
  const withdrawn = { ...approved, status: 'withdrawn' };
  request.mockResolvedValueOnce(response({ ...quest, my_submission: approved }));
  await render('/questi/8');
  expect(container.textContent).toContain(feedback.comment);
  expect(container.querySelector('b')).toBeNull();

  request.mockResolvedValueOnce(response({ ...approved, status: 'pending' }));
  await click('Uredi');
  await click('Shrani');
  expect(container.textContent).toContain(feedback.comment);

  request.mockResolvedValueOnce(response(withdrawn));
  await click('Umakni');
  expect(window.confirm).toHaveBeenCalled();
  expect(container.textContent).toContain('Umaknjena');
  expect(container.textContent).toContain(feedback.comment);
  expect(button('Umakni')).toBeUndefined();

  request.mockResolvedValueOnce(response({ ...quest, my_submission: withdrawn }));
  await act(async () => navigate('/questi/9'));
  expect(container.textContent).toContain(feedback.comment);
  request.mockResolvedValueOnce(response({
    ...quest, status: 'closed', winner: submission,
    my_submission: { ...submission, status: 'rejected', rejection_reason: 'Razlog testa', feedback: null },
  }));
  await act(async () => navigate('/questi/8'));
  expect(container.textContent).not.toContain('Povratna informacija podjetja');
  expect(container.textContent).toContain('Razlog testa');
  expect(container.textContent).toContain('Zmagovalec: Video');
});
