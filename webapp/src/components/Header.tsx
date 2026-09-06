import { NavLink } from 'react-router-dom';
import { useCompare } from '../context/CompareContext';

export default function Header() {
  const { ids } = useCompare();
  return (
    <header className="border-b border-line dark:border-line-dark bg-paper/90 dark:bg-paper-dark/90 backdrop-blur sticky top-0 z-30">
      <div className="max-w-content mx-auto px-5 h-16 flex items-center justify-between gap-6">
        <NavLink to="/" className="font-display text-lg font-semibold tracking-tight shrink-0">
          Rewards Ledger
        </NavLink>
        <nav className="hidden sm:flex items-center gap-6 text-sm font-medium text-ink-muted dark:text-ink-dark-muted">
          <NavLink to="/cards/top" className={({ isActive }) => navCls(isActive)}>
            Find a card
          </NavLink>
          <NavLink to="/compare" className={({ isActive }) => navCls(isActive)}>
            Compare{ids.length > 0 ? ` (${ids.length})` : ''}
          </NavLink>
          <NavLink to="/methodology" className={({ isActive }) => navCls(isActive)}>
            How we rank
          </NavLink>
          <NavLink to="/about" className={({ isActive }) => navCls(isActive)}>
            About
          </NavLink>
        </nav>
      </div>
    </header>
  );
}

function navCls(isActive: boolean) {
  return `transition-colors hover:text-ink dark:hover:text-ink-dark ${isActive ? 'text-ink dark:text-ink-dark' : ''}`;
}
