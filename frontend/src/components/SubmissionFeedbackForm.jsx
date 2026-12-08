import { useId, useRef, useState } from 'react';

export default function SubmissionFeedbackForm({ questId, submissionId, feedback, canWrite, onSaved }) {
  const fieldId = useId();
  const requestPending = useRef(false);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [canReload, setCanReload] = useState(false);
  const [saved, setSaved] = useState(false);
  const comment = draft.replace(/\r\n?/g, '\n').trim();
  const length = [...comment].length;
  const listUrl = `/api/quests/${questId}/submissions`;

  async function send(event) {
    event.preventDefault();
    if (requestPending.current) return;
    if (length < 1 || length > 500 || !comment.isWellFormed() || comment.includes('\0')) {
      setError('Vnesi veljavno povratno informacijo z 1 do 500 znaki.');
      return;
    }

    requestPending.current = true;
    setBusy(true);
    setError('');
    setCanReload(false);
    try {
      const res = await fetch(`${listUrl}/${submissionId}/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ comment }),
      });
      const data = await res.json();
      if (res.status === 201) {
        onSaved(data.feedback);
        setSaved(true);
      } else {
        setError(data.error || 'Povratne informacije ni bilo mogoče shraniti.');
        setCanReload(res.status === 409 || res.status >= 500);
      }
    } catch {
      setError('Izida pošiljanja ni bilo mogoče potrditi.');
      setCanReload(true);
    } finally {
      requestPending.current = false;
      setBusy(false);
    }
  }

  async function reload() {
    if (requestPending.current) return;
    requestPending.current = true;
    setBusy(true);
    setError('');
    try {
      const res = await fetch(listUrl);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Oddaj ni bilo mogoče znova naložiti.');
        return;
      }
      const submission = data.find(({ id }) => id === submissionId);
      if (submission?.feedback) onSaved(submission.feedback);
      else setError(submission ? 'Povratna informacija še ni shranjena.' : 'Oddaja ni več na seznamu odobrenih oddaj.');
      setCanReload(false);
    } catch {
      setError('Oddaj ni bilo mogoče znova naložiti.');
    } finally {
      requestPending.current = false;
      setBusy(false);
    }
  }

  return (
    <div className="mt-3">
      {feedback ? (
        <section>
          <h3 className="font-semibold">Povratna informacija</h3>
          <p className="whitespace-pre-wrap break-words">{feedback.comment}</p>
        </section>
      ) : canWrite && (
        <form onSubmit={send} className="flex flex-col gap-2">
          <label htmlFor={fieldId} className="font-semibold">Povratna informacija</label>
          <textarea
            id={fieldId}
            className="input"
            rows={3}
            value={draft}
            disabled={busy}
            aria-describedby={`${fieldId}-count${error ? ` ${fieldId}-error` : ''}`}
            onChange={(event) => setDraft(event.target.value)}
          />
          <p id={`${fieldId}-count`} className="text-sm text-muted">{length} / 500</p>
          {error && <p id={`${fieldId}-error`} role="alert" className="text-red-400">{error}</p>}
          <button type="submit" className="btn" disabled={busy}>Pošlji povratno informacijo</button>
          {canReload && (
            <button type="button" className="btn-outline" onClick={reload} disabled={busy}>Znova preberi oddaje</button>
          )}
        </form>
      )}
      <p role="status">{saved && 'Povratna informacija je shranjena.'}</p>
    </div>
  );
}
