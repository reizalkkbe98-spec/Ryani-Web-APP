import React from 'react';
import { Check } from 'lucide-react';
import { ALL_STOCK_STATUSES, STOCK_STATUS_LABELS, StockStatusKey } from '../../utils/stockStatus';

interface StockStatusFilterBarProps {
  selectedStatuses: StockStatusKey[];
  onChange: (next: StockStatusKey[]) => void;
  counts: {
    available: number;
    low: number;
    empty: number;
  };
  label?: string;
}

const STATUS_STYLE_MAP: Record<
  StockStatusKey,
  {
    active: string;
    dot: string;
  }
> = {
  available: {
    active: 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]',
    dot: 'bg-[#15803D]',
  },
  low: {
    active: 'bg-[#FFFBEB] border-[#FDE68A] text-[#B45309]',
    dot: 'bg-[#B45309]',
  },
  empty: {
    active: 'bg-[#FDF4F4] border-[#EBCFD1] text-[#9F5A62]',
    dot: 'bg-[#9F5A62]',
  },
};

export const StockStatusFilterBar: React.FC<StockStatusFilterBarProps> = ({
  selectedStatuses,
  onChange,
  counts,
  label = 'Filter Status Stok:',
}) => {
  const isAllSelected = ALL_STOCK_STATUSES.every((k) => selectedStatuses.includes(k));
  const totalCount = counts.available + counts.low + counts.empty;

  const toggleStatus = (key: StockStatusKey) => {
    if (selectedStatuses.includes(key)) {
      onChange(selectedStatuses.filter((k) => k !== key));
    } else {
      onChange([...selectedStatuses, key]);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs font-medium text-[#6B6560] mr-0.5">{label}</span>

      <button
        type="button"
        onClick={() => onChange([...ALL_STOCK_STATUSES])}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
          isAllSelected
            ? 'bg-[#1C1917] text-white border-[#1C1917]'
            : 'bg-white text-[#44403C] border-[#E6E0D6] hover:bg-[#FAF8F5]'
        }`}
      >
        <span>Semua ({totalCount})</span>
      </button>

      {ALL_STOCK_STATUSES.map((key) => {
        const checked = selectedStatuses.includes(key);
        const countVal = counts[key];
        const styles = STATUS_STYLE_MAP[key];

        return (
          <button
            key={key}
            type="button"
            onClick={() => toggleStatus(key)}
            aria-pressed={checked}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
              checked
                ? styles.active
                : 'bg-white text-[#6B6560] border-[#E6E0D6] hover:bg-[#FAF8F5] opacity-75'
            }`}
          >
            <span
              className={`w-3.5 h-3.5 rounded border flex items-center justify-center ${
                checked ? 'border-current' : 'border-[#D6CFC5] bg-white'
              }`}
            >
              {checked && <Check className="w-2.5 h-2.5" />}
            </span>
            <span className={`w-1.5 h-1.5 rounded-full ${styles.dot}`} />
            <span>
              {STOCK_STATUS_LABELS[key]} ({countVal})
            </span>
          </button>
        );
      })}
    </div>
  );
};
