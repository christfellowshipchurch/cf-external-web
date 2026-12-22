import { GroupRemindMeSheet } from '~/components/group-remind-me/group-remind-me-sheet.component';
import { SectionTitle } from '~/components';
import { Link } from 'react-router';

import { cn } from '~/lib/utils';
import Icon from '~/primitives/icon';
import { talkToTeamHref } from '~/routes/groups_.talk-to-our-team/talk-to-team-form';

const teamPhotos = [
  '/assets/images/groups/team-1.webp',
  '/assets/images/groups/team-2.webp',
  '/assets/images/groups/team-3.webp',
];

/** Faces of the groups team; decorative, since the label beside them names the team. */
export function TeamAvatars({ small = false }: { small?: boolean }) {
  return (
    <div className={cn('flex shrink-0', small ? '-space-x-2.5' : '-space-x-3')}>
      {teamPhotos.map((src) => (
        <img
          key={src}
          src={src}
          alt=''
          loading='lazy'
          className={cn(
            'rounded-full border-white bg-[#e6f4fa] object-cover object-top',
            small ? 'size-8 border-2' : 'size-12 border-[3px] md:size-[60px]',
          )}
        />
      ))}
    </div>
  );
}

/**
 * "Need a hand" section. The design pairs the Talk to our team card with a
 * group guide chat; the chat stays out until the AI guide ships (Tier 4), so
 * the team card takes the full width.
 */
export function NeedAHand({ showRemindMe }: { showRemindMe: boolean }) {
  return (
    <section className='content-padding py-10 md:py-24'>
      <div className='mx-auto flex max-w-screen-content flex-col gap-4 rounded-[20px] bg-[#eaf5fb] px-3 py-7 md:gap-8 md:rounded-3xl md:p-14'>
        <div className='flex flex-col gap-3 px-2 md:px-0 lg:flex-row lg:items-end lg:justify-between lg:gap-16'>
          <div className='flex flex-col gap-4 md:gap-6'>
            <SectionTitle sectionTitle='need a hand' />
            <h2 className='text-2xl font-extrabold leading-[1.2] text-text-primary md:text-[40px] lg:text-[48px]'>
              Not sure where to start?
            </h2>
          </div>
          <p className='text-sm leading-[1.6] text-text-primary md:text-lg lg:max-w-[560px]'>
            Talk with a real person. We’ll help you find your people.
          </p>
        </div>

        <div className='flex flex-col gap-4 rounded-2xl bg-white p-5 shadow-[0_10px_24px_rgba(0,51,77,0.08)] md:gap-5 md:rounded-[20px] md:p-10 lg:flex-row lg:items-end lg:justify-between lg:gap-12'>
          <div className='flex flex-col gap-4 md:gap-5'>
            <div className='flex items-center gap-4'>
              <TeamAvatars />
              <div className='flex flex-col text-xs leading-[1.4] md:text-sm'>
                <p className='font-bold text-ocean'>Our groups team</p>
                <p className='text-[#5e6670]'>Usually replies within a day</p>
              </div>
            </div>
            <h3 className='text-xl font-extrabold leading-[1.2] text-text-primary md:text-[34px]'>
              Talk to our team
            </h3>
            <p className='text-sm leading-[1.6] text-[#5e6670] md:text-lg lg:max-w-[660px]'>
              Tell us a little about you, what you’re hoping for, and when
              you’re free. A real person will reach out and help you find a fit.
            </p>
          </div>
          <Link
            to={talkToTeamHref()}
            className='inline-flex h-12 w-full shrink-0 items-center justify-center gap-2 rounded-lg bg-ocean px-7 text-base font-bold text-white transition-colors hover:bg-navy md:h-14 md:w-fit'
          >
            Talk to our team
            <Icon name='arrowRight' size={18} color='white' />
          </Link>
        </div>

        {showRemindMe && (
          <div className='flex flex-col gap-3 rounded-2xl border border-[#e3e8ee] bg-white p-4 md:flex-row md:items-center md:gap-5 md:px-5 md:py-5'>
            <div className='flex items-start gap-4 md:flex-1 md:items-center'>
              <span className='flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-[#e6f4fa] text-ocean md:size-12'>
                <Icon name='bell' size={22} color='currentColor' />
              </span>
              <div className='flex flex-col gap-0.5'>
                <p className='text-base font-bold leading-[1.3] text-text-primary md:text-lg'>
                  Spring groups open in January
                </p>
                <p className='text-sm leading-[1.4] text-[#5e6670]'>
                  Get a heads-up when you can join.
                </p>
              </div>
            </div>
            <GroupRemindMeSheet>
              <button
                type='button'
                className='inline-flex items-center gap-2 self-start px-0 text-base font-bold text-ocean hover:text-navy md:self-center md:px-2'
              >
                Remind me
                <Icon name='arrowRight' size={18} color='currentColor' />
              </button>
            </GroupRemindMeSheet>
          </div>
        )}
      </div>
    </section>
  );
}
