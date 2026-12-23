import { useEffect, useRef } from 'react';
import { Link } from 'react-router';

import { FORM_INK, FORM_MUTED } from '~/components/form-fields';
import { cn } from '~/lib/utils';
import Icon from '~/primitives/icon';
import { TeamAvatars } from '~/routes/groups/partials/need-a-hand.partial';

export const NEXT_STEPS = [
  'We read your note and look for groups that fit.',
  'Someone from our team reaches out, usually within a day.',
  'We help you connect with a leader and visit a group.',
];

/** The numbered What happens next list, shared by the form and sent pages. */
export function NextSteps({ className }: { className?: string }) {
  return (
    <ol className={cn('flex flex-col gap-4', className)}>
      {NEXT_STEPS.map((step, index) => (
        <li key={step} className='flex items-start gap-3'>
          <span className='flex size-7 shrink-0 items-center justify-center rounded-full bg-[#e6f4fa] text-sm font-bold text-[#0092bc]'>
            {index + 1}
          </span>
          <span className='pt-0.5 leading-[1.45]'>{step}</span>
        </li>
      ))}
    </ol>
  );
}

/**
 * "Thanks, we got it." (Figma "Team – request sent"). It replaces the form
 * at the same URL, so nothing the person typed ends up in a link. The group
 * guide button stays out until the AI guide ships (Tier 4).
 */
export function TalkToTeamSent({
  contact,
  backHref,
  backLabel,
}: {
  /** The email or formatted phone number they gave, or '' when unknown. */
  contact: string;
  backHref: string;
  backLabel: string;
}) {
  const headingRef = useRef<React.ComponentRef<'h1'>>(null);
  // The form swaps for this page, so move focus to the news.
  useEffect(() => headingRef.current?.focus(), []);

  return (
    <section
      className={cn(
        'content-padding bg-white pb-16 pt-10 md:bg-[#e6f4fa] md:pb-24 md:pt-24',
        FORM_INK,
      )}
    >
      <div className='mx-auto flex max-w-[720px] flex-col items-center gap-6 text-center'>
        <span className='flex size-20 items-center justify-center rounded-full bg-[#0092bc] text-white shadow-[0_10px_24px_rgba(0,146,188,0.3)] md:size-24'>
          <Icon name='check' size={44} color='currentColor' />
        </span>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className='text-[32px] font-extrabold leading-[1.1] tracking-[-0.5px] outline-none md:text-[56px]'
        >
          Thanks, we got it.
        </h1>
        <p className={cn('text-base leading-[1.5] md:text-xl', FORM_MUTED)}>
          Someone from our groups team will reach out
          {contact ? ` to ${contact}` : ''}, usually within a day.
        </p>

        <div className='flex w-full flex-col gap-4 rounded-[24px] bg-[#f3f6f9] p-5 text-left md:bg-white md:p-7'>
          <div className='flex items-center gap-3'>
            <TeamAvatars />
            <p className='font-bold leading-[1.3]'>
              You’ll hear from one of us soon.
            </p>
          </div>
          <h2 className='text-xs font-extrabold uppercase tracking-[0.08em] text-[#7a8791]'>
            What happens next
          </h2>
          <NextSteps />
        </div>

        <Link
          to={backHref}
          className='flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-[#0092bc] px-7 text-lg font-bold text-white transition-colors hover:bg-[#007da3] md:w-fit'
        >
          {backLabel}
          <Icon name='arrowRight' size={20} color='currentColor' />
        </Link>
      </div>
    </section>
  );
}
