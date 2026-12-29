import type { ReactNode } from 'react';

import { cn } from '~/lib/utils';

/** Section label with a short bar before it. */
export function Eyebrow({
  as: Tag = 'p',
  children,
  className,
  barClassName,
}: {
  as?: 'p' | 'h2';
  children: ReactNode;
  className?: string;
  barClassName?: string;
}) {
  return (
    <div className={cn('flex items-center gap-4', className)}>
      <span
        aria-hidden='true'
        className={cn('h-1 w-10 shrink-0 rounded-xs bg-current', barClassName)}
      />
      <Tag className='text-[19px] font-bold leading-tight'>{children}</Tag>
    </div>
  );
}
