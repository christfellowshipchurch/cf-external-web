import type { ReactNode } from 'react';

import type { icons } from '~/lib/icons';
import { cn } from '~/lib/utils';
import Icon from '~/primitives/icon';

export const FORM_INK = 'text-[#0b2e44]';
export const FORM_MUTED = 'text-[#5e6670]';
export const FORM_ERROR = 'text-[#c42127]';

/** Classes for a text input or select inside `FormField`. */
export function formInputClass(invalid: boolean, withIcon = false) {
  return cn(
    'h-[52px] w-full rounded-xl border-[1.5px] px-4 text-base outline-none transition-colors placeholder:text-[#9aa3ab] focus:border-[#0092bc] focus:ring-1 focus:ring-[#0092bc]',
    FORM_INK,
    withIcon && 'pl-12',
    invalid
      ? 'border-[#c42127] bg-[#fff6f6] focus:border-[#c42127] focus:ring-[#c42127]'
      : 'border-[#d9e2e8] bg-white',
  );
}

/** The id of a field's error line, for the control's `aria-describedby`. */
export const formFieldErrorId = (id: string) => `${id}-error`;

/** The id of a field's hint, for the control's `aria-describedby`. */
export const formFieldHintId = (id: string) => `${id}-hint`;

/**
 * A labelled field with the Groups Finder 2.0 error style: label and border
 * turn red, and the message sits under the field with an icon. `id` is the
 * control's id; give the control `aria-describedby={formFieldErrorId(id)}`
 * while it has an error. `icon` sits inside the control, which then needs
 * `formInputClass(invalid, true)`. `hint` sits under the label; give the
 * control `aria-describedby={formFieldHintId(id)}` too.
 */
export function FormField({
  id,
  label,
  error,
  icon,
  hint,
  children,
}: {
  id: string;
  label: ReactNode;
  error?: string;
  hint?: string;
  icon?: keyof typeof icons;
  children: ReactNode;
}) {
  return (
    <div className='flex flex-col gap-2'>
      <label htmlFor={id} className={cn('font-bold', error && FORM_ERROR)}>
        {label}
      </label>
      {hint ? (
        <p id={formFieldHintId(id)} className={cn('-mt-1 text-sm', FORM_MUTED)}>
          {hint}
        </p>
      ) : null}
      <div className='relative'>
        {icon ? (
          <Icon
            name={icon}
            size={20}
            color='currentColor'
            className='pointer-events-none absolute left-4 top-1/2 -translate-y-1/2'
          />
        ) : null}
        {children}
      </div>
      {error ? (
        <p
          id={formFieldErrorId(id)}
          className={cn(
            'flex items-start gap-1.5 text-[15px] font-semibold',
            FORM_ERROR,
          )}
        >
          <Icon
            name='errorCircle'
            size={18}
            color='currentColor'
            className='mt-0.5 shrink-0'
          />
          {error}
        </p>
      ) : null}
    </div>
  );
}
