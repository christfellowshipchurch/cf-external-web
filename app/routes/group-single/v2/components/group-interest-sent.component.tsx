import { useEffect, useRef, type ReactNode } from 'react';
import { Link } from 'react-router';

import { HelpMeFindAGroupModal } from '~/components/modals';
import type { icons } from '~/lib/icons';
import { cn } from '~/lib/utils';
import { formatPhoneNumber } from '~/lib/contact-fields';
import Icon from '~/primitives/icon';
import type { InterestSent } from './group-interest-sheet.component';

const INK = 'text-[#0b2e44]';
const MUTED = 'text-[#5e6670]';

/**
 * The "You're all set!" page (CFDP-4604, Figma "Sent"). It replaces the detail
 * page at the same URL, so nothing the person typed ends up in a link.
 * Workflow 1941 emails the person a confirmation, and leaders get an email the
 * next morning with the person's text-or-email choice (CFDP-4630), so the copy
 * names that choice but promises no time.
 */
export function GroupInterestSent({
  title,
  leaderNames,
  sent,
  faces,
  online,
  schedule,
  backUrl,
  shareLabel,
  onShare,
  onBack,
}: {
  title: string;
  /** "Nina & Jo", or '' when the group lists no leaders. */
  leaderNames: string;
  sent: InterestSent;
  faces: ReactNode;
  online: boolean;
  /** "Tuesday at 6 PM", or '' when the group has no schedule. */
  schedule: string;
  backUrl: string;
  shareLabel: string;
  onShare: () => void;
  onBack: () => void;
}) {
  const headingRef = useRef<React.ComponentRef<'h1'>>(null);
  // The sheet closes and the page swaps, so move focus to the news.
  useEffect(() => headingRef.current?.focus(), []);

  const reachOut = `${leaderNames || 'Your group leaders'} will ${
    sent.contactPreference === 'Text'
      ? `text you at ${formatPhoneNumber(sent.phoneNumber)}`
      : `email you at ${sent.email}`
  }`;

  const steps: { icon: keyof typeof icons; text: string }[] = [
    { icon: 'messageBubble', text: 'They’ll say hi and answer any questions.' },
    {
      icon: 'group',
      text: online
        ? 'Once you connect, they’ll share the video link.'
        : 'Once you connect, they’ll share the address.',
    },
    {
      icon: 'time',
      text: schedule
        ? `Show up ${schedule}. We’ll save you a seat.`
        : 'Show up to the next meeting. We’ll save you a seat.',
    },
  ];

  return (
    <section className={cn('content-padding bg-white pb-16', INK)}>
      <div className='mx-auto flex max-w-[560px] flex-col gap-6'>
        <div className='flex items-center gap-3 pt-4 md:pt-8'>
          <button
            type='button'
            onClick={onBack}
            aria-label={`Back to ${title}`}
            className='flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-[#f3f6f9]'
          >
            <Icon name='chevronLeft' size={24} color='currentColor' />
          </button>
          <p className='truncate text-xl font-extrabold'>{title}</p>
        </div>

        <div className='flex flex-col items-center gap-4 text-center'>
          <div className='relative'>
            {faces ?? (
              <span className='flex size-[72px] items-center justify-center rounded-full bg-[#ddf3fa] text-[#0092bc]'>
                <Icon name='group' size={36} color='currentColor' />
              </span>
            )}
            <span className='absolute -bottom-1 -right-1 flex size-8 items-center justify-center rounded-full border-[3px] border-white bg-[#2fb36b] text-white'>
              <Icon name='check' size={18} color='currentColor' />
            </span>
          </div>
          <h1
            ref={headingRef}
            tabIndex={-1}
            className='text-[36px] font-extrabold leading-[1.1] tracking-[-0.5px] outline-none md:text-[44px]'
          >
            You’re all set!
          </h1>
          <p className={cn('max-w-sm text-lg leading-[1.5]', MUTED)}>
            {reachOut}, usually within a few days. We’ve emailed you a
            confirmation.
          </p>
        </div>

        <div className='flex flex-col gap-4 rounded-[24px] bg-[#f3f6f9] p-5'>
          <h2 className='text-xs font-extrabold uppercase tracking-[0.08em] text-[#7a8791]'>
            What happens next
          </h2>
          <ol className='flex flex-col gap-4'>
            {steps.map((step) => (
              <li key={step.icon} className='flex items-start gap-3'>
                <span className='flex size-9 shrink-0 items-center justify-center rounded-full bg-[#e6f4fa] text-[#0092bc]'>
                  <Icon name={step.icon} size={18} color='currentColor' />
                </span>
                <span className='pt-1.5 leading-[1.45]'>{step.text}</span>
              </li>
            ))}
          </ol>
        </div>

        {/* Opens Help Me Find a Group (workflow 419) until CFDP-4633's form ships. */}
        <div className='flex items-center gap-3 rounded-[20px] bg-[#e6f4fa] p-4'>
          <Icon
            name='user'
            size={22}
            color='currentColor'
            className='shrink-0 text-[#0092bc]'
          />
          <div className='flex-1'>
            <p className='font-bold'>Haven’t heard back in 3 days?</p>
            <p className={cn('text-sm', MUTED)}>
              Our groups team will help you connect.
            </p>
          </div>
          <HelpMeFindAGroupModal>
            <button
              type='button'
              className='shrink-0 font-bold text-[#0092bc] hover:underline'
            >
              Contact
            </button>
          </HelpMeFindAGroupModal>
        </div>

        <div className='flex flex-col gap-3'>
          <Link
            to={backUrl}
            className='flex h-14 items-center justify-center gap-2 rounded-xl bg-[#0092bc] text-lg font-bold text-white transition-colors hover:bg-[#007da3]'
          >
            Back to groups
            <Icon name='arrowRight' size={20} color='currentColor' />
          </Link>
          <button
            type='button'
            onClick={onShare}
            className='flex h-14 items-center justify-center gap-2 rounded-xl border-[1.5px] border-[#0092bc] text-lg font-bold text-[#0092bc] hover:bg-[#f3f6f9]'
          >
            <Icon name='shareArrow' size={20} color='currentColor' />
            {shareLabel}
          </button>
        </div>
      </div>
    </section>
  );
}
