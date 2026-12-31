import { GroupConnectModal } from '~/components/modals/group-connect/group-connect-modal';
import { cn } from '~/lib/utils';
import type { ButtonProps } from '~/primitives/button/button.primitive';

import type { ClassSession } from '../class-sessions';

export const OCEAN_BUTTON =
  'flex items-center justify-center rounded-full bg-ocean font-bold leading-[1.2] text-white transition-colors hover:bg-navy';

const SIZES = {
  small: cn(OCEAN_BUTTON, 'h-[42px] shrink-0 px-[18px] text-[15px]'),
  /** Fills the session box. */
  large: cn(OCEAN_BUTTON, 'h-[50px] w-full px-6 text-base'),
};

/** Open the form. `GroupConnectModal` sends its own look; these have the design's. */
const BUTTONS = {
  small: ({
    intent: _intent,
    className: _className,
    ...props
  }: ButtonProps) => (
    <button {...props} type='button' className={SIZES.small} />
  ),
  large: ({
    intent: _intent,
    className: _className,
    ...props
  }: ButtonProps) => (
    <button {...props} type='button' className={SIZES.large} />
  ),
};

/** Today's sign-up, until CFDP-4702 replaces the form. */
export function ClassSignUp({
  session,
  place,
  size = 'small',
}: {
  session: ClassSession;
  place: string;
  size?: keyof typeof SIZES;
}) {
  const { registrationUrl, groupId, campus, when } = session;
  // Says which session, for people who hear the buttons one by one.
  const label = (
    <>
      Sign up
      <span className='sr-only'>
        : {when}, {place}
      </span>
    </>
  );
  if (registrationUrl) {
    return (
      <a
        href={registrationUrl}
        target='_blank'
        rel='noopener noreferrer'
        className={SIZES[size]}
      >
        {label}
      </a>
    );
  }
  if (!groupId) return null;
  return (
    <GroupConnectModal
      groupId={String(groupId)}
      campus={campus}
      triggerChildren={label}
      ModalButton={BUTTONS[size]}
    />
  );
}
