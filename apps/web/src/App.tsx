import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Intro from './pages/Intro';
const Forecast = lazy(() => import('./matrice/Forecast'));
const Chapel = lazy(() => import('./pages/Chapel'));
export default function App() {
  const { search, hash } = useLocation();
  return (
    <Routes>
      <Route path="/" element={<Intro />} />
      <Route
        path="/forecast"
        element={
          <Suspense fallback={<main role="status">Opening the simulator…</main>}>
            <Forecast key={new URLSearchParams(search).has('example') ? 'example' : 'personal'} />
          </Suspense>
        }
      />
      <Route path="/connect" element={<Navigate replace to="/forecast?step=people" />} />
      <Route path="/you/person/:id" element={<Navigate replace to="/forecast?step=people" />} />
      {[
        '/face',
        '/voice',
        '/result',
        '/analysis',
        '/you',
        '/you/profile',
        '/simulate',
        '/lives',
      ].map((path) => (
        <Route
          key={path}
          path={path}
          element={<Navigate replace to={{ pathname: '/forecast', search, hash }} />}
        />
      ))}
      <Route
        path="/chapel"
        element={
          <Suspense
            fallback={
              <main className="page" role="status">
                Opening the chapel…
              </main>
            }
          >
            <Chapel />
          </Suspense>
        }
      />
      <Route path="*" element={<Navigate replace to="/" />} />
    </Routes>
  );
}
