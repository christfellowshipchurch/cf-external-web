import { GroupRemindMeSheet } from '~/components/group-remind-me/group-remind-me-sheet.component';
import { useEffect, useId, useRef, useState, type ComponentProps } from 'react';

import { Link } from 'react-router';

import { cn } from '~/lib/utils';
import Icon from '~/primitives/icon';
import { talkToTeamHref } from '~/routes/groups_.talk-to-our-team/talk-to-team-form';

const MENU_OPTION_CLASS =
  'group flex w-full items-center gap-4 rounded-xl p-3 text-left transition-colors hover:bg-[#e6f4fa] focus-visible:bg-[#e6f4fa] focus-visible:outline-none';

function MenuOptionContent({
  icon,
  title,
  description,
}: {
  icon: ComponentProps<typeof Icon>['name'];
  title: string;
  description: string;
}) {
  return (
    <>
      <span className='flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-[#e6f4fa] text-ocean transition-colors group-hover:bg-ocean group-hover:text-white group-focus-visible:bg-ocean group-focus-visible:text-white'>
        <Icon name={icon} size={20} color='currentColor' />
      </span>
      <span className='flex flex-1 flex-col gap-0.5'>
        <span className='text-base font-bold leading-[1.3] text-text-primary'>
          {title}
        </span>
        <span className='text-sm leading-[1.4] text-[#5e6670]'>
          {description}
        </span>
      </span>
      <Icon name='chevronRight' size={20} color='#444' />
    </>
  );
}

/** A menu option that opens a form's dialog (it is the dialog trigger). */
function MenuOption({
  icon,
  title,
  description,
  ...props
}: ComponentProps<'button'> & ComponentProps<typeof MenuOptionContent>) {
  return (
    <button type='button' className={MENU_OPTION_CLASS} {...props}>
      <MenuOptionContent icon={icon} title={title} description={description} />
    </button>
  );
}

/**
 * "Not sure where to start?" dropdown in the hero. Talk to our team links to
 * its page (CFDP-4633); Remind me opens the current form. The group guide option is left out until the AI guide
 * ships (Tier 4).
 *
 * The Remind me option is its form's dialog trigger, so the menu stays open while a
 * form is open: Radix returns focus to the trigger on close, and a hidden one
 * can't take it. For the same reason the menu hides with `hidden` instead of
 * unmounting, which would also close the dialog.
 */
export function StartHereMenu({
  showRemindMe,
  className,
}: {
  showRemindMe: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const listeners = new AbortController();
    const { signal } = listeners;
    // While a form's dialog is open, its own overlay and Escape close it.
    const dialogIsOpen = () => document.querySelector('[role="dialog"]');
    document.addEventListener(
      'pointerdown',
      (event) => {
        if (dialogIsOpen()) return;
        if (!containerRef.current?.contains(event.target as Node)) {
          setOpen(false);
        }
      },
      { signal },
    );
    document.addEventListener(
      'keydown',
      (event) => {
        if (event.key !== 'Escape' || dialogIsOpen()) return;
        if (containerRef.current?.contains(document.activeElement)) {
          toggleRef.current?.focus();
        }
        setOpen(false);
      },
      { signal },
    );
    return () => listeners.abort();
  }, [open]);

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      <button
        ref={toggleRef}
        type='button'
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
        className='inline-flex items-center gap-2 py-2 text-base font-bold text-navy hover:text-ocean'
      >
        Not sure where to start?
        <Icon
          name='chevronDown'
          size={18}
          color='currentColor'
          className={cn('transition-transform', open && 'rotate-180')}
        />
      </button>
      <div
        id={menuId}
        hidden={!open}
        className='absolute left-1/2 top-full z-20 mt-2 w-[min(340px,calc(100vw-32px))] -translate-x-1/2 rounded-2xl border border-[#e3e8ee] bg-white p-2 shadow-[0_12px_32px_rgba(0,51,77,0.14)] md:left-0 md:w-[410px] md:translate-x-0'
      >
        <Link to={talkToTeamHref()} className={MENU_OPTION_CLASS}>
          <MenuOptionContent
            icon='user'
            title='Talk to our team'
            description='A real person will help you find a fit.'
          />
        </Link>
        {showRemindMe && (
          <GroupRemindMeSheet>
            <MenuOption
              icon='bell'
              title='Remind me when groups open'
              description='Spring groups open in January.'
            />
          </GroupRemindMeSheet>
        )}
      </div>
    </div>
  );
}
