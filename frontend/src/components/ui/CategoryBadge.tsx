import type { ReminderCategory } from '../../types/reminder';

const CATEGORY_STYLES: Record<ReminderCategory, { bg: string; fg: string }> = {
  Personal: { bg: 'var(--cat-personal-bg)', fg: 'var(--cat-personal-fg)' },
  Work: { bg: 'var(--cat-work-bg)', fg: 'var(--cat-work-fg)' },
  Family: { bg: 'var(--cat-family-bg)', fg: 'var(--cat-family-fg)' },
  Health: { bg: 'var(--cat-health-bg)', fg: 'var(--cat-health-fg)' },
  Finance: { bg: 'var(--cat-finance-bg)', fg: 'var(--cat-finance-fg)' },
  Appointment: { bg: 'var(--cat-appointment-bg)', fg: 'var(--cat-appointment-fg)' },
  Other: { bg: 'var(--cat-other-bg)', fg: 'var(--cat-other-fg)' },
};

export function CategoryBadge({ category }: { category: ReminderCategory }) {
  const style = CATEGORY_STYLES[category];
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '0.2rem 0.6rem',
        borderRadius: 'var(--radius-full)',
        fontSize: 'var(--text-xs)',
        fontWeight: 600,
        backgroundColor: style.bg,
        color: style.fg,
        lineHeight: 1.3,
      }}
    >
      {category}
    </span>
  );
}
