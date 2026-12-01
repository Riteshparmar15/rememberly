import { FolderKanban } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../app/AppContext';
import { CategoryBadge } from '../components/ui/CategoryBadge';
import { REMINDER_CATEGORIES } from '../types/reminder';

export function CategoriesPage() {
  const navigate = useNavigate();
  const { reminders } = useApp();

  return (
    <div className="stack-lg animate-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Categories</h1>
          <p className="page-subtitle">
            Browse reminders organized by life area.
          </p>
        </div>
      </div>

      <div className="grid-3">
        {REMINDER_CATEGORIES.map((category) => {
          const items = reminders.filter((r) => r.category === category);
          const activeCount = items.filter((r) => r.status === 'active').length;

          return (
            <button
              key={category}
              type="button"
              className="card"
              onClick={() => navigate(`/reminders?category=${category}`)}
              style={{
                textAlign: 'left',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--space-3)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <CategoryBadge category={category} />
                <FolderKanban size={18} color="var(--text-muted)" />
              </div>
              <div>
                <div style={{ fontSize: 'var(--text-xl)', fontWeight: 700 }}>
                  {activeCount} active
                </div>
                <div style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
                  {items.length} total reminders
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
