import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { CompareProvider } from './context/CompareContext';
import Header from './components/Header';
import CompareTray from './components/CompareTray';
import Home from './pages/Home';
import CategoryResults from './pages/CategoryResults';
import CardDetail from './pages/CardDetail';
import Compare from './pages/Compare';
import Methodology from './pages/Methodology';
import About from './pages/About';

export default function App() {
  return (
    <CompareProvider>
      <div className="min-h-screen flex flex-col">
        <Header />
        <main className="flex-1">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/cards/:chip" element={<CategoryResults />} />
            <Route path="/card/:slug" element={<CardDetail />} />
            <Route path="/compare" element={<Compare />} />
            <Route path="/methodology" element={<Methodology />} />
            <Route path="/about" element={<About />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        <Footer />
        <TrayGate />
      </div>
    </CompareProvider>
  );
}

/** The compare tray is redundant (and would overlap the page's own sticky CTA row) on /compare itself. */
function TrayGate() {
  const location = useLocation();
  if (location.pathname === '/compare') return null;
  return <CompareTray />;
}

function Footer() {
  return (
    <footer className="border-t border-line dark:border-line-dark mt-16">
      <div className="max-w-content mx-auto px-5 py-8 flex flex-col sm:flex-row justify-between gap-4 text-xs text-ink-faint dark:text-ink-dark-faint">
        <p className="max-w-xl">
          Demo product. Rates, fees, and offers are illustrative sample data, not a live feed — always confirm current terms with the issuer.
          Card art shown is generated, not issuer imagery.
        </p>
        <div className="flex gap-4 shrink-0">
          <Link to="/methodology" className="hover:text-ink dark:hover:text-ink-dark">
            How we rank
          </Link>
          <Link to="/about" className="hover:text-ink dark:hover:text-ink-dark">
            About
          </Link>
        </div>
      </div>
    </footer>
  );
}
