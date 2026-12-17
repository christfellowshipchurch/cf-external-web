import { useEffect, useRef, type ReactNode } from 'react';
import { Link } from 'react-router';

import type { icons } from '~/lib/icons';
import { cn } from '~/lib/utils';
import { formatPhoneNumber } from '~/lib/contact-fields';
import Icon from '~/primitives/icon';
import { useGroupFinderCopy } from '~/routes/group-finder/v2/group-finder-copy';
import { talkToTeamHref } from '~/routes/groups_.talk-to-our-team/talk-to-team-form';
import type { InterestSent } from './group-interest-sheet.component';

const INK = 'text-[#0b2e44]';
const MUTED = 'text-[#5e6670]';

/**
 * The "You're all set!" page (CFDP-4604, Figma "Sent"). It replaces the detail
 * page at the same URL, so nothing the person typed ends up in a link.
 * Workflow 1941 emails the person a confirmation, and leaders get an email the
 * next morning with the person's text-or-email choice (CFDP-4630), so the copy
 * names that choice but promises no time. `?lang=es` shows it in Spanish
 * (CFDP-4660).
 */
export function GroupInterestSent({
  title,
  leaderNames,
  leaderCount,
  sent,
  faces,
  online,
  schedule,
  backUrl,
  copied,
  onShare,
  onBack,
}: {
  title: string;
  /** "Nina & Jo", or '' when the group lists no leaders. */
  leaderNames: string;
  leaderCount: number;
  sent: InterestSent;
  faces: ReactNode;
  online: boolean;
  /** The card's "Tuesdays at 6 PM", or '' when the group has no schedule. */
  schedule: string;
  backUrl: string;
  /** The share link was just copied. */
  copied: boolean;
  onShare: () => void;
  onBack: () => void;
}) {
  const finderCopy = useGroupFinderCopy();
  const copy = finderCopy.interestSent;
  const headingRef = useRef<React.ComponentRef<'h1'>>(null);
  // The sheet closes and the page swaps, so move focus to the news.
  useEffect(() => headingRef.current?.focus(), []);

  const steps: { icon: keyof typeof icons; text: string }[] = [
    { icon: 'messageBubble', text: copy.sayHi(leaderCount) },
    { icon: 'group', text: copy.shareWhere(online, leaderCount) },
    { icon: 'time', text: copy.showUp(schedule) },
  ];

  return (
    <section className={cn('content-padding bg-white pb-16', INK)}>
      <div className='mx-auto flex max-w-[560px] flex-col gap-6'>
        <div className='flex items-center gap-3 pt-4 md:pt-8'>
          <button
            type='button'
            onClick={onBack}
            aria-label={copy.back(title)}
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
            {copy.allSet}
          </h1>
          <p className={cn('max-w-sm text-lg leading-[1.5]', MUTED)}>
            {copy.reachOut(
              leaderNames,
              leaderCount,
              sent.contactPreference,
              sent.contactPreference === 'Text'
                ? formatPhoneNumber(sent.phoneNumber)
                : sent.email,
            )}
          </p>
        </div>

        <div className='flex flex-col gap-4 rounded-[24px] bg-[#f3f6f9] p-5'>
          <h2 className='text-xs font-extrabold uppercase tracking-[0.08em] text-[#7a8791]'>
            {copy.whatHappensNext}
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

        <div className='flex items-center gap-3 rounded-[20px] bg-[#e6f4fa] p-4'>
          <Icon
            name='user'
            size={22}
            color='currentColor'
            className='shrink-0 text-[#0092bc]'
          />
          <div className='flex-1'>
            <p className='font-bold'>{copy.haventHeard}</p>
            <p className={cn('text-sm', MUTED)}>{copy.teamWillHelp}</p>
          </div>
          <Link
            to={talkToTeamHref()}
            className='shrink-0 font-bold text-[#0092bc] hover:underline'
          >
            {copy.contact}
          </Link>
        </div>

        <div className='flex flex-col gap-3'>
          <Link
            to={backUrl}
            className='flex h-14 items-center justify-center gap-2 rounded-xl bg-[#0092bc] text-lg font-bold text-white transition-colors hover:bg-[#007da3]'
          >
            {copy.backToGroups}
            <Icon name='arrowRight' size={20} color='currentColor' />
          </Link>
          <button
            type='button'
            onClick={onShare}
            className='flex h-14 items-center justify-center gap-2 rounded-xl border-[1.5px] border-[#0092bc] text-lg font-bold text-[#0092bc] hover:bg-[#f3f6f9]'
          >
            <Icon name='shareArrow' size={20} color='currentColor' />
            {copied ? finderCopy.detail.linkCopied : copy.share}
          </button>
        </div>
      </div>
    </section>
  );
}
