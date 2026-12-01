import { ListChecks, Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useApp } from '../app/AppContext';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { ReminderCard } from '../components/ui/ReminderCard';
import { REMINDER_CATEGORIES } from '../types/reminder';

type StatusFilter = 'all' | 'active' | 'completed';

export function AllRemindersPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialCategory = searchParams.get('category') || 'All';

  const { reminders, toggleComplete } = useApp();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>(initialCategory);

  const filtered = reminders.filter((r) => {
    if (statusFilter !== 'all' && r.status !== statusFilter) return false;
    if (categoryFilter !== 'All' && r.category !== categoryFilter) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      return (
        r.title.toLowerCase().includes(q) ||
        (r.description && r.description.toLowerCase().includes(q))
      );
    }
    return true;
  });

  return (
    <div className="stack-lg animate-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">All Reminders</h1>
          <p className="page-subtitle">
            Showing {filtered.length} of {reminders.length} reminders
          </p>
        </div>
        <Button variant="primary" onClick={() => navigate('/create/manual')}>
          <Plus size={16} />
          Add Reminder
        </Button>
      </div>

      {/* Filters */}
      <div className="card stack-md">
        <div style={{ position: 'relative' }}>
          <Search
            size={16}
            style={{
              position: 'absolute',
              left: 12,
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--text-muted)',
            }}
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search reminders..."
            aria-label="Search reminders"
            style={{
              width: '100%',
              padding: '0.6rem 0.85rem 0.6rem 2.2rem',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-default)',
              background: 'var(--bg-surface)',
            }}
          />
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            gap: 'var(--space-2)',
          }}
        >
          <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
            {(['all', 'active', 'completed'] as StatusFilter[]).map((status) => (
              <Button
                key={status}
                variant={statusFilter === status ? 'soft' : 'secondary'}
                size="sm"
                onClick={() => setStatusFilter(status)}
              >
                {status.charAt(0).toUpperCase() + status.slice(1)}
              </Button>
            ))}
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            style={{
              padding: '0.4rem 0.75rem',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-default)',
              background: 'var(--bg-surface)',
              fontSize: 'var(--text-sm)',
            }}
          >
            <option value="All">All Categories</option>
            {REMINDER_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<ListChecks size={22} />}
          title="No matching reminders"
          description="Try clearing your search or filters, or create a new reminder."
        />
      ) : (
        <div className="stack-sm">
          {filtered.map((rem) => (
            <ReminderCard
              key={rem.id}
              reminder={rem}
              onToggleComplete={toggleComplete}
            />
          ))}
        </div>
      )}
    </div>
  );
}
