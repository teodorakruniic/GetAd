import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../auth-context.js';
import { timeLeft } from '../timeLeft.js';
import Doodle, { Scribble } from '../components/Doodle.jsx';
import QuestCover from '../components/QuestCover.jsx';

function QuestList() {
  const [term, setTerm] = useState('');
  const [request, setRequest] = useState({ filters: {}, page: 1 });
  const [result, setResult] = useState(null);
  const current = result?.request === request ? result : null;

  useEffect(() => {
    const controller = new AbortController();
    const loadError = 'Questov ni bilo mogoče naložiti.';

    async function loadPage(page) {
      const params = new URLSearchParams({ ...request.filters, page });
      const response = await fetch(`/api/quests?${params}`, { signal: controller.signal });
      const data = await response.json();
      if (!response.ok) return { error: data.error || loadError };
      return { data };
    }

    async function loadQuests() {
      try {
        let outcome = await loadPage(request.page);
        if (!controller.signal.aborted && outcome.data) {
          const lastPage = Math.max(1, outcome.data.totalPages);
          if (request.page > lastPage) outcome = await loadPage(lastPage);
        }
        if (!controller.signal.aborted) setResult({ request, ...outcome });
      } catch {
        if (!controller.signal.aborted) setResult({ request, error: loadError });
      }
    }

    loadQuests();
    return () => controller.abort();
  }, [request]);

  function applyFilters(event) {
    event.preventDefault();
    const filters = Object.fromEntries(
      [...new FormData(event.currentTarget)]
        .map(([name, value]) => [name, value.trim()])
        .filter(([, value]) => value),
    );
    setRequest({ filters, page: 1 });
  }

  function clearSearch() {
    setTerm('');
    const filters = { ...request.filters };
    delete filters.q;
    setRequest({ filters, page: 1 });
  }

  function goToPage(page) {
    setRequest({ filters: request.filters, page });
  }

  const data = current?.data;

  return (
    <>
      <h2 className="font-hand font-bold text-2xl mb-5">Vsi questi</h2>
      <form onSubmit={applyFilters} className="card mb-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="flex flex-col gap-1 sm:col-span-2 lg:col-span-4">
          Išči po naslovu ali opisu
          <input className="input" name="q" type="search" maxLength={120} value={term} onChange={(event) => setTerm(event.target.value)} />
        </label>
        <label className="flex flex-col gap-1">
          Nagrada od (€)
          <input className="input" name="minReward" type="number" min="0" step="any" />
        </label>
        <label className="flex flex-col gap-1">
          Nagrada do (€)
          <input className="input" name="maxReward" type="number" min="0" step="any" />
        </label>
        <label className="flex flex-col gap-1">
          Najpoznejši rok
          <input className="input" name="deadlineTo" type="date" />
        </label>
        <label className="flex flex-col gap-1">
          Razvrsti po
          <select className="input" name="sort" defaultValue="newest">
            <option value="newest">Najnovejši</option>
            <option value="reward_desc">Najvišja nagrada</option>
            <option value="deadline_asc">Najbližji rok</option>
          </select>
        </label>
        <div className="flex flex-wrap gap-3 sm:col-span-2 lg:col-span-4">
          <button type="submit" className="btn">Uporabi</button>
          <button type="button" className="btn-outline" onClick={clearSearch}>Počisti iskanje</button>
        </div>
      </form>

      <div role="status" className="text-muted">
        {!current && 'Nalagam queste ...'}
        {data?.quests.length === 0 && 'Ni najdenih questov'}
      </div>
      {current?.error && <p role="alert">{current.error}</p>}

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-7">
        {data?.quests.map((quest) => (
          <Link key={quest.id} to={`/questi/${quest.id}`} className="card flex flex-col gap-3 hover:border-accent">
            <QuestCover quest={quest} />
            <div>
              <p className="text-sm text-muted">{quest.company.name}</p>
              <h3 className="font-hand font-bold text-xl leading-snug">{quest.title}</h3>
            </div>
            <div className="flex items-center justify-between mt-auto">
              <span className="font-hand font-bold text-2xl text-accent">{quest.reward_amount} €</span>
              <span className="chip">še {timeLeft(quest.deadline)}</span>
            </div>
          </Link>
        ))}
      </div>
      {data?.totalPages > 1 && (
        <nav aria-label="Strani questov" className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <button type="button" className="btn-outline disabled:opacity-50" disabled={data.page <= 1} onClick={() => goToPage(data.page - 1)}>Prejšnja</button>
          <span>Stran {data.page} od {data.totalPages}</span>
          <button type="button" className="btn-outline disabled:opacity-50" disabled={data.page >= data.totalPages} onClick={() => goToPage(data.page + 1)}>Naslednja</button>
        </nav>
      )}
    </>
  );
}

// Domača stran: predstavitev za neprijavljene, seznam odprtih questov za ustvarjalce in admina (US-04, WF-01)
export default function Home() {
  const { user, loading } = useAuth();
  const canSeeQuests = user?.role === 'creator' || user?.role === 'admin';

  if (loading) return <p>Nalagam ...</p>;

  // Podjetje nima seznama vseh questov, samo svoje
  if (user?.role === 'company') return <Navigate to="/moji-questi" replace />;

  return (
    <div>
      <section className="flex flex-wrap items-center gap-8 pb-12">
        <div className="flex-1 min-w-72">
          <p className="font-hand text-xl text-muted">natečaji za AI video oglase</p>
          <h1 className="font-hand font-bold text-6xl leading-tight">{user ? 'Odprti questi' : 'GetAd'}</h1>
          <Scribble className="w-72 h-4 text-line mb-5" />
          <p className="text-lg text-muted max-w-lg">
            Podjetja objavijo quest, ustvarjalci z AI orodjem po svoji izbiri ustvarijo video in ga oddajo do roka.
            Zmagovalca izbere podjetje.
          </p>
          {!user && (
            <div className="flex gap-3 mt-6">
              <Link to="/registracija" className="btn">Ustvari račun</Link>
              <Link to="/prijava" className="btn-outline">Prijava</Link>
            </div>
          )}
        </div>
        <Doodle name="camera" className="w-72 text-line mx-auto" />
      </section>

      {canSeeQuests && <QuestList key={user.id} />}
    </div>
  );
}

