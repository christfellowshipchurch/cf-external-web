import * as Dialog from '@radix-ui/react-dialog';
import {
  createContext,
  type FormEvent,
  type ReactNode,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { flushSync } from 'react-dom';
import {
  type FetcherWithComponents,
  useFetcher,
  useLocation,
} from 'react-router';

import { pushFormEvent } from '~/lib/gtm';
import Icon from '~/primitives/icon';
import { HoneypotFields } from '~/primitives/inputs/honeypot-fields';
import { NO_CAMPUS } from '~/routes/group-single/v2/interest-form';

import { getClassFinderBackUrl } from '../../../class-finder-back-url';
import { getNextLabel } from '../class-session-box';
import { type ClassSession, getSessionPlace } from '../class-sessions';
import {
  CLASS_SIGN_UP_FIELDS,
  type ClassSignUpErrors,
  type ClassSignUpField,
  type ClassSignUpValues,
  validateClassSignUp,
} from '../class-sign-up-form';
import { ClassFormField } from './class-form-field.component';
import { ClassSignedUp } from './class-signed-up.component';

type SendResult = { success?: boolean; error?: string };

/** `opener` gets the focus back when the form closes. */
type OpenSignUp = (session: ClassSession, opener: HTMLElement) => void;

const ClassSignUpContext = createContext<OpenSignUp | null>(null);

/** Opens the sign-up form for a session, from any button on the class page. */
export function useClassSignUp(): OpenSignUp {
  const openSignUp = useContext(ClassSignUpContext);
  if (!openSignUp) {
    throw new Error('useClassSignUp needs a ClassSignUpProvider');
  }
  return openSignUp;
}

/**
 * The class page's one sign-up form (CFDP-4702): a sheet on phones, a dialog
 * from 900px. After a sign-up, the confirmation takes the page's place.
 */
export function ClassSignUpProvider({
  classTitle,
  formStartedAt,
  children,
}: {
  classTitle: string;
  formStartedAt: number;
  children: ReactNode;
}) {
  // Kept from arrival, whatever later changes the URL or its state.
  const { state } = useLocation();
  const [finderUrl] = useState(() => getClassFinderBackUrl(state));
  // Outlives `isOpen`, so the form doesn't go blank while it slides away.
  const [session, setSession] = useState<ClassSession | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isSignedUp, setIsSignedUp] = useState(false);
  const openerRef = useRef<HTMLElement>(null);
  // Lives here so the form can't close mid-send and lose the confirmation.
  const fetcher = useFetcher<SendResult>();

  const openSignUp: OpenSignUp = (nextSession, opener) => {
    openerRef.current = opener;
    setSession(nextSession);
    setIsOpen(true);
    pushFormEvent('form_start', 'group_signup', 'Group/Class Signup');
  };

  return (
    <ClassSignUpContext.Provider value={openSignUp}>
      {isSignedUp && session ? (
        <ClassSignedUp
          classTitle={classTitle}
          session={session}
          finderUrl={finderUrl}
        />
      ) : (
        children
      )}
      <Dialog.Root
        open={isOpen}
        onOpenChange={(open) => {
          if (!open && fetcher.state === 'idle') setIsOpen(false);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className='fixed inset-0 z-[500] bg-[#0b1f2c]/60 data-[state=closed]:animate-dialogOverlayHide data-[state=open]:animate-dialogOverlayShow' />
          <Dialog.Content
            aria-describedby={undefined}
            onCloseAutoFocus={(event) => {
              // Radix only does this itself for its own Trigger button.
              event.preventDefault();
              openerRef.current?.focus();
            }}
            onPointerDownOutside={(event) => {
              // iOS Safari fires a pointerdown on body when the keyboard closes.
              if (event.target === document.body) event.preventDefault();
            }}
            className='fixed inset-x-0 bottom-0 z-[501] max-h-[92dvh] overflow-y-auto overscroll-contain rounded-t-[28px] bg-white px-5 pb-[max(1.5rem,env(safe-area-inset-bottom,0px))] pt-3 text-[#0b2e44] ease-out motion-safe:duration-300 motion-safe:data-[state=closed]:animate-out motion-safe:data-[state=open]:animate-in motion-safe:data-[state=closed]:slide-out-to-bottom motion-safe:data-[state=open]:slide-in-from-bottom min-[900px]:inset-x-auto min-[900px]:bottom-auto min-[900px]:left-1/2 min-[900px]:top-1/2 min-[900px]:max-h-[90vh] min-[900px]:w-[520px] min-[900px]:-translate-x-1/2 min-[900px]:-translate-y-1/2 min-[900px]:rounded-[28px] min-[900px]:motion-safe:duration-150 min-[900px]:motion-safe:data-[state=closed]:fade-out min-[900px]:motion-safe:data-[state=open]:fade-in min-[900px]:motion-safe:data-[state=closed]:slide-out-to-bottom-0 min-[900px]:motion-safe:data-[state=open]:slide-in-from-bottom-0'
          >
            <span
              aria-hidden='true'
              className='mx-auto mb-3 block h-[5px] w-10 rounded-full bg-[#c9d3da] min-[900px]:hidden'
            />
            {session ? (
              <SignUpForm
                classTitle={classTitle}
                formStartedAt={formStartedAt}
                session={session}
                fetcher={fetcher}
                onSignedUp={() => {
                  setIsOpen(false);
                  setIsSignedUp(true);
                }}
              />
            ) : null}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </ClassSignUpContext.Provider>
  );
}

function SignUpForm({
  classTitle,
  formStartedAt,
  session,
  fetcher,
  onSignedUp,
}: {
  classTitle: string;
  formStartedAt: number;
  session: ClassSession;
  fetcher: FetcherWithComponents<SendResult>;
  onSignedUp: () => void;
}) {
  const { pathname } = useLocation();
  const formRef = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState<ClassSignUpValues>({
    firstName: '',
    lastName: '',
    email: '',
    phoneNumber: '',
  });
  // Checked on Sign up, then live as each field changes.
  const [hasTried, setHasTried] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  const errors: ClassSignUpErrors = hasTried ? validateClassSignUp(values) : {};

  const isSending = fetcher.state !== 'idle';
  // A second press can land before `isSending` renders. It also tells this
  // send's answer from one left over from the last time the form was open.
  const isSendingRef = useRef(false);

  useEffect(() => {
    if (fetcher.state !== 'idle' || !isSendingRef.current) return;
    isSendingRef.current = false;
    if (fetcher.data?.success) {
      pushFormEvent('form_complete', 'group_signup', 'Group/Class Signup');
      onSignedUp();
    } else {
      setHasFailed(true);
    }
    // Only react to a finished submission.
  }, [fetcher.state, fetcher.data]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSendingRef.current) return;

    // Render the messages first, so the focused field already announces its own.
    flushSync(() => {
      setHasTried(true);
      setHasFailed(false);
    });
    const found = validateClassSignUp(values);
    const firstInvalid = CLASS_SIGN_UP_FIELDS.find((field) => found[field]);
    if (firstInvalid) {
      const input = formRef.current?.elements.namedItem(firstInvalid);
      if (input instanceof HTMLElement) input.focus();
      return;
    }

    const formData = new FormData(event.currentTarget);
    for (const field of CLASS_SIGN_UP_FIELDS) {
      formData.set(field, values[field].trim());
    }
    isSendingRef.current = true;
    void fetcher.submit(formData, {
      method: 'post',
      action: pathname,
      // Nothing on the page changes. A refresh that fails would put the error
      // page over the form, or over the confirmation.
      defaultShouldRevalidate: false,
    });
  };

  const fieldProps = (field: ClassSignUpField) => ({
    id: `class-sign-up-${field}`,
    name: field,
    value: values[field],
    error: errors[field],
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
      const { value } = event.target;
      setValues((current) => ({ ...current, [field]: value }));
    },
  });

  return (
    <>
      <div className='flex items-start justify-between gap-3'>
        <Dialog.Title className='min-w-0 break-words pt-1.5 text-[22px] font-extrabold leading-[1.2]'>
          Sign up for {classTitle}
        </Dialog.Title>
        <Dialog.Close
          aria-label='Close'
          className='-mr-2 flex size-10 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-[#f3f6f9]'
        >
          <Icon name='x' size={24} color='currentColor' />
        </Dialog.Close>
      </div>

      <div className='mt-3 rounded-[18px] bg-[#e6f4fa] px-4 py-3.5'>
        <p className='font-bold leading-[1.2]'>{getNextLabel(session)}</p>
        <p className='mt-[7px] flex items-start gap-1.5 text-sm leading-[1.35] text-[#5e6670]'>
          <Icon
            name={session.isOnline ? 'globe' : 'map'}
            size={15}
            color='currentColor'
            className='mt-0.5 shrink-0 text-ocean'
          />
          {[getSessionPlace(session), session.when, session.dates]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>

      <form
        ref={formRef}
        noValidate
        onSubmit={handleSubmit}
        className='relative mt-3.5 flex flex-col gap-3.5'
      >
        <input type='hidden' name='groupId' value={session.groupId} />
        <input
          type='hidden'
          name='campus'
          value={session.campus || NO_CAMPUS}
        />
        <HoneypotFields startedAt={formStartedAt} />

        <div className='grid grid-cols-2 items-start gap-2.5'>
          <ClassFormField
            {...fieldProps('firstName')}
            label='First name'
            autoComplete='given-name'
          />
          <ClassFormField
            {...fieldProps('lastName')}
            label='Last name'
            autoComplete='family-name'
          />
        </div>
        <ClassFormField
          {...fieldProps('email')}
          label='Email'
          type='email'
          autoComplete='email'
          placeholder='name@email.com'
        />
        <ClassFormField
          {...fieldProps('phoneNumber')}
          label='Mobile phone'
          type='tel'
          autoComplete='tel'
          placeholder='(561) 555-0123'
        />

        {hasFailed ? (
          <p
            role='alert'
            className='text-center text-[15px] font-semibold leading-[1.35] text-[#c62828]'
          >
            Something went wrong. Please try again.
          </p>
        ) : null}

        <button
          type='submit'
          disabled={isSending}
          className='flex h-[50px] items-center justify-center rounded-full bg-ocean font-bold leading-[1.2] text-white transition-colors hover:bg-navy disabled:opacity-60'
        >
          {isSending ? 'Signing up…' : 'Sign up'}
        </button>
      </form>
    </>
  );
}
