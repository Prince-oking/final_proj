import { CheckCircle2, Clock, Inbox } from 'lucide-react';
import type { SubmissionStatus } from '../types/portal';

interface StatusLabelProps {
  status: SubmissionStatus;
  size?: 'sm' | 'md';
  onDarkSurface?: boolean;
}

export function StatusLabel({
  status,
  size = 'sm',
  onDarkSurface = false,
}: StatusLabelProps) {
  const iconClass = size === 'sm' ? 'w-3.5 h-3.5 shrink-0' : 'w-4 h-4 shrink-0';
  const textClass = size === 'sm' ? 'text-xs' : 'text-sm';

  if (status === 'Resolved') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 font-semibold tracking-tight ${
          onDarkSurface
            ? 'text-emerald-300'
            : 'text-emerald-800 dark:text-emerald-300'
        } whitespace-nowrap ${textClass}`}
      >
        <CheckCircle2 className={iconClass} aria-hidden="true" />
        <span>Resolved</span>
      </span>
    );
  }

  if (status === 'In Progress') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 font-semibold tracking-tight ${
          onDarkSurface
            ? 'text-amber-300'
            : 'text-amber-800 dark:text-amber-300'
        } whitespace-nowrap ${textClass}`}
      >
        <Clock className={iconClass} aria-hidden="true" />
        <span>In Progress</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-semibold tracking-tight ${
        onDarkSurface
          ? 'text-[#F3B3B7]'
          : 'text-[#8D1B22] dark:text-[#E5989B]'
      } whitespace-nowrap ${textClass}`}
    >
      <Inbox className={iconClass} aria-hidden="true" />
      <span>Received</span>
    </span>
  );
}
