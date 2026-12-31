import type { ComponentProps } from 'react';

import { cn } from '~/lib/utils';

/** A labelled text input in the class forms' style, with its message below it. */
export function ClassFormField({
  id,
  label,
  error,
  ...inputProps
}: ComponentProps<'input'> & { id: string; label: string; error?: string }) {
  const errorId = `${id}-error`;
  return (
    <div className='min-w-0'>
      <label
        htmlFor={id}
        className={cn(
          'block text-[15px] font-bold leading-[1.2]',
          error && 'text-[#c62828]',
        )}
      >
        {label}
      </label>
      <input
        {...inputProps}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={cn(
          'mt-[7px] h-[50px] w-full rounded-[14px] border bg-white px-3.5 text-base outline-none transition-colors placeholder:text-[#7c8b95] focus:border-ocean focus:ring-1 focus:ring-ocean',
          error
            ? 'border-[#c62828] ring-1 ring-[#c62828] focus:border-[#c62828] focus:ring-2 focus:ring-[#c62828]'
            : 'border-[#d9e2e8]',
        )}
      />
      {error ? (
        <p
          id={errorId}
          className='mt-1.5 text-sm font-semibold leading-[1.2] text-[#c62828]'
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
