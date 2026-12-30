import type { Ref } from 'react';

import { cn } from '~/lib/utils';

/**
 * An invisible native menu over the design's own look, so phones open their own
 * picker. Its 16px text keeps iPhones from zooming in on it.
 */
export function MenuSelect({
  label,
  anyLabel,
  value,
  options,
  onChange,
  className,
  ref,
}: {
  label: string;
  /** The option for no pick. Leave it out when there always is one. */
  anyLabel?: string;
  value: string | null;
  options: { value: string; label: string }[];
  onChange: (value: string | null) => void;
  className: string;
  ref?: Ref<HTMLSelectElement>;
}) {
  return (
    <select
      ref={ref}
      aria-label={label}
      value={value ?? ''}
      onChange={(event) => onChange(event.target.value || null)}
      className={cn(
        'absolute cursor-pointer appearance-none text-base opacity-0',
        className,
      )}
    >
      {anyLabel ? <option value=''>{anyLabel}</option> : null}
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}
