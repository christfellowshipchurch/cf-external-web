import { cn } from '~/lib/utils';
import Icon from '~/primitives/icon';

import { FORM_ERROR, FORM_MUTED } from './form-field.component';

/**
 * "Fix 2 things before sending" at the top of a form, shown after a failed
 * Send while any field still has an error. Renders nothing for 0.
 */
export function FormErrorSummary({
  count,
  className,
}: {
  count: number;
  className?: string;
}) {
  if (!count) return null;
  return (
    <div
      role='alert'
      className={cn('flex gap-3 rounded-2xl bg-[#fde8e8] px-4 py-3', className)}
    >
      <Icon
        name='errorCircle'
        size={22}
        color='currentColor'
        className={cn('mt-0.5 shrink-0', FORM_ERROR)}
      />
      <div>
        <p className='font-bold'>
          Fix {count} {count === 1 ? 'thing' : 'things'} before sending
        </p>
        <p className={cn('text-sm', FORM_MUTED)}>
          We’ll keep everything else you typed.
        </p>
      </div>
    </div>
  );
}
