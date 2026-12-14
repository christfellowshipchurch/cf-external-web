import * as Dialog from '@radix-ui/react-dialog';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import {
  useFetcher,
  useLocation,
  type FetcherWithComponents,
} from 'react-router';

import { pushFormEvent } from '~/lib/gtm';
import type { icons } from '~/lib/icons';
import { cn } from '~/lib/utils';
import Icon from '~/primitives/icon';
import { HoneypotFields } from '~/primitives/inputs/honeypot-fields';
import type { GroupFinderNotifyLoaderData } from '~/routes/group-finder-notify/loader';

import {
  CONTACT_PREFERENCES,
  INTEREST_FIELDS,
  INTEREST_NOTE_MAX_LENGTH,
  validateInterestField,
  validateInterestForm,
  type ContactPreference,
  type InterestErrors,
  type InterestField,
  type InterestValues,
} from '../interest-form';
import { formatCampusLabel } from '../group-detail-v2';

const INK = 'text-[#0b2e44]';
const MUTED = 'text-[#5e6670]';
const ERROR = 'text-[#c42127]';

export type InterestSent = {
  email: string;
  phoneNumber: string;
  contactPreference: ContactPreference;
};

type SendResult = { success?: boolean; error?: string };

type InterestSheetProps = {
  groupId: string;
  /** The group's campus, the picker's default. People can choose another. */
  campus: string;
  /** "Nina & Jo", or '' when the group lists no leaders. */
  leaderNames: string;
  faces: ReactNode;
  online: boolean;
  formStartedAt: number;
  triggerClassName?: string;
  onSent: (sent: InterestSent) => void;
};

/**
 * The "I'm interested" sheet (mobile) and modal (tablet and up), CFDP-4604.
 * Posts to the detail page action, which checks the honeypot and then runs the
 * same Rock signup as the current form, plus the text-or-email choice and
 * the optional note (CFDP-4630) for the leaders' pending-member email.
 */
export function GroupInterestSheet({
  groupId,
  campus,
  leaderNames,
  faces,
  online,
  formStartedAt,
  triggerClassName,
  onSent,
}: InterestSheetProps) {
  const [open, setOpen] = useState(false);
  // Lives here so the sheet can't close mid-send and lose the confirmation.
  const fetcher = useFetcher<SendResult>();

  const handleOpenChange = (next: boolean) => {
    if (!next && fetcher.state !== 'idle') return;
    setOpen(next);
    if (next) {
      pushFormEvent('form_start', 'group_signup', 'Group/Class Signup');
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <Dialog.Trigger asChild>
        <button
          type='button'
          className={cn(
            'flex items-center justify-center rounded-xl bg-[#0092bc] px-6 font-bold text-white transition-colors hover:bg-[#007da3]',
            triggerClassName,
          )}
        >
          I’m interested
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className='fixed inset-0 z-[500] bg-[#0b2e44]/50 data-[state=open]:animate-dialogOverlayShow' />
        <Dialog.Content
          aria-describedby={undefined}
          className={cn(
            'fixed inset-x-0 bottom-0 z-[501] flex max-h-[92dvh] flex-col overflow-y-auto overscroll-contain rounded-t-[28px] bg-white px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom,0px))] shadow-[0_-8px_32px_rgba(0,26,46,0.2)]',
            'md:inset-x-auto md:bottom-auto md:left-1/2 md:top-1/2 md:max-h-[90vh] md:w-[560px] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-[28px] md:p-8',
            INK,
          )}
          onPointerDownOutside={(e) => {
            // iOS Safari fires a pointerdown on body when the keyboard closes.
            if (e.target === document.body) e.preventDefault();
          }}
        >
          <span
            aria-hidden='true'
            className='mx-auto mb-4 h-1.5 w-10 shrink-0 rounded-full bg-[#d9e2e8] md:hidden'
          />
          <InterestForm
            fetcher={fetcher}
            groupId={groupId}
            campus={campus}
            leaderNames={leaderNames}
            faces={faces}
            online={online}
            formStartedAt={formStartedAt}
            onSent={(sent) => {
              setOpen(false);
              onSent(sent);
            }}
          />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function InterestForm({
  groupId,
  campus,
  leaderNames,
  faces,
  online,
  formStartedAt,
  onSent,
  fetcher,
}: Omit<InterestSheetProps, 'triggerClassName'> & {
  fetcher: FetcherWithComponents<SendResult>;
}) {
  const location = useLocation();
  const campusesFetcher = useFetcher<GroupFinderNotifyLoaderData>();
  const formRef = useRef<HTMLFormElement>(null);

  const [values, setValues] = useState<InterestValues>({
    firstName: '',
    lastName: '',
    phoneNumber: '',
    email: '',
    campus,
  });
  const [contactPreference, setContactPreference] =
    useState<ContactPreference>('Text');
  const [note, setNote] = useState('');
  const sentRef = useRef<InterestSent | null>(null);
  const [errors, setErrors] = useState<InterestErrors>({});
  // Validate on Send, then live as each field changes.
  const [triedToSend, setTriedToSend] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const sending = fetcher.state !== 'idle';
  // The group's campus stays an option even before the list loads.
  const campusNames = [
    ...new Set(
      [campus, ...(campusesFetcher.data?.campuses ?? []).map((c) => c.name)]
        .filter(Boolean)
        .sort((a, b) =>
          formatCampusLabel(a).localeCompare(formatCampusLabel(b)),
        ),
    ),
  ];
  const errorCount = Object.keys(errors).length;
  const leaders = leaderNames || 'the leaders';

  useEffect(() => {
    campusesFetcher.load('/group-finder-notify');
    // Load the campus list once, when the form opens.
  }, []);

  useEffect(() => {
    if (fetcher.state !== 'idle' || !fetcher.data) return;
    if (fetcher.data.success) {
      pushFormEvent('form_complete', 'group_signup', 'Group/Class Signup');
      if (sentRef.current) onSent(sentRef.current);
    } else {
      setSendError(
        'We couldn’t send that just now. Please try again in a moment.',
      );
    }
    // Only react to a finished submission.
  }, [fetcher.state, fetcher.data]);

  const update = (field: InterestField, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (triedToSend) {
      setErrors((prev) => {
        const next = { ...prev };
        const error = validateInterestField(field, value);
        if (error) next[field] = error;
        else delete next[field];
        return next;
      });
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTriedToSend(true);
    setSendError(null);

    const nextErrors = validateInterestForm(values);
    // Render the errors first, so the focused field already announces its own.
    flushSync(() => setErrors(nextErrors));
    const firstError = INTEREST_FIELDS.find((field) => nextErrors[field]);
    if (firstError) {
      const control = formRef.current?.elements.namedItem(firstError);
      if (control instanceof HTMLElement) control.focus();
      return;
    }

    // The current form's fields, the honeypot, the contact choice and the note.
    const formData = new FormData(event.currentTarget);
    for (const field of INTEREST_FIELDS) {
      formData.set(field, values[field].trim());
    }
    // A blank note is left out, so Rock never stores an empty one.
    if (note.trim()) formData.set('interestNote', note.trim());
    else formData.delete('interestNote');
    // What was sent, so changing the form mid-send can't change the sent page.
    sentRef.current = {
      email: values.email.trim(),
      phoneNumber: values.phoneNumber.trim(),
      contactPreference,
    };
    fetcher.submit(formData, { method: 'post', action: location.pathname });
  };

  const fieldProps = (field: InterestField) => ({
    id: `interest-${field}`,
    name: field,
    value: values[field],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      update(field, e.target.value),
    'aria-invalid': errors[field] ? true : undefined,
    'aria-describedby': errors[field] ? `interest-${field}-error` : undefined,
  });

  return (
    <>
      <div className='flex items-start gap-3'>
        {faces}
        <Dialog.Title className='flex-1 self-center text-[22px] font-extrabold leading-[1.2] md:text-xl'>
          Let {leaders} know you’re interested
        </Dialog.Title>
        <Dialog.Close
          aria-label='Close'
          className='flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-[#f3f6f9]'
        >
          <Icon name='x' size={26} color='currentColor' />
        </Dialog.Close>
      </div>

      {triedToSend && errorCount ? (
        <div
          role='alert'
          className='mt-4 flex gap-3 rounded-2xl bg-[#fde8e8] px-4 py-3'
        >
          <Icon
            name='errorCircle'
            size={22}
            color='currentColor'
            className={cn('mt-0.5 shrink-0', ERROR)}
          />
          <div>
            <p className='font-bold'>
              Fix {errorCount} {errorCount === 1 ? 'thing' : 'things'} before
              sending
            </p>
            <p className={cn('text-sm', MUTED)}>
              We’ll keep everything else you typed.
            </p>
          </div>
        </div>
      ) : null}

      <p className={cn('mt-4 leading-[1.45]', MUTED)}>
        They’ll reach out to say hi, answer questions, and share{' '}
        {online ? 'how to join' : 'where they meet'}.
      </p>

      <form
        ref={formRef}
        noValidate
        onSubmit={handleSubmit}
        className='relative mt-4 flex flex-col gap-4'
      >
        <input type='hidden' name='groupId' value={groupId} />
        <HoneypotFields startedAt={formStartedAt} />

        <div className='grid gap-4 sm:grid-cols-2'>
          <Field label='First name' field='firstName' error={errors.firstName}>
            <input
              {...fieldProps('firstName')}
              type='text'
              autoComplete='given-name'
              placeholder='First name'
              className={inputClass(!!errors.firstName)}
            />
          </Field>
          <Field label='Last name' field='lastName' error={errors.lastName}>
            <input
              {...fieldProps('lastName')}
              type='text'
              autoComplete='family-name'
              placeholder='Last name'
              className={inputClass(!!errors.lastName)}
            />
          </Field>
        </div>
        <Field
          label='Phone'
          field='phoneNumber'
          error={errors.phoneNumber}
          icon='mobileAlt'
        >
          <input
            {...fieldProps('phoneNumber')}
            type='tel'
            inputMode='tel'
            autoComplete='tel'
            placeholder='(561) 555-0142'
            className={inputClass(!!errors.phoneNumber, true)}
          />
        </Field>
        <Field label='Email' field='email' error={errors.email} icon='envelope'>
          <input
            {...fieldProps('email')}
            type='email'
            autoComplete='email'
            placeholder='name@email.com'
            className={inputClass(!!errors.email, true)}
          />
        </Field>
        <fieldset className='flex flex-col gap-2'>
          <legend className='mb-2 font-bold'>How should they reach you?</legend>
          <div className='grid grid-cols-2 gap-1 rounded-2xl bg-[#f3f6f9] p-1'>
            {CONTACT_PREFERENCES.map((option) => (
              <label key={option} className='relative'>
                <input
                  type='radio'
                  name='contactPreference'
                  value={option}
                  checked={contactPreference === option}
                  onChange={() => setContactPreference(option)}
                  className='peer sr-only'
                />
                <span
                  className={cn(
                    'flex h-12 cursor-pointer items-center justify-center gap-2 rounded-xl font-semibold transition-colors',
                    'peer-focus-visible:ring-2 peer-focus-visible:ring-[#0092bc]',
                    contactPreference === option
                      ? 'bg-white font-bold shadow-[0_1px_4px_rgba(11,46,68,0.12)]'
                      : 'text-[#7a8791] hover:text-[#0b2e44]',
                  )}
                >
                  <Icon
                    name={option === 'Text' ? 'mobileAlt' : 'envelope'}
                    size={18}
                    color='currentColor'
                  />
                  {option === 'Text' ? 'Text me' : 'Email me'}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <Field
          label='Campus'
          field='campus'
          error={errors.campus}
          icon='usersSolid'
        >
          {/* Names, as the current form sends; Rock looks the campus up by name. */}
          <select
            {...fieldProps('campus')}
            className={inputClass(!!errors.campus, true)}
          >
            <option value=''>Choose a campus</option>
            {campusNames.map((name) => (
              <option key={name} value={name}>
                {formatCampusLabel(name)}
              </option>
            ))}
          </select>
          {campus && values.campus && values.campus !== campus ? (
            <p
              role='status'
              className={cn('mt-2 flex items-start gap-1.5 text-[15px]', MUTED)}
            >
              <Icon
                name='infoCircle'
                size={18}
                color='currentColor'
                className='mt-0.5 shrink-0'
              />
              This group is part of {formatCampusLabel(campus)}. You can still
              join it.
            </p>
          ) : null}
        </Field>

        <div className='flex flex-col gap-2'>
          <label htmlFor='interest-note' className='font-bold'>
            Anything you’d like them to know?{' '}
            <span className={cn('text-sm font-normal', MUTED)}>Optional</span>
          </label>
          <textarea
            id='interest-note'
            name='interestNote'
            rows={3}
            maxLength={INTEREST_NOTE_MAX_LENGTH}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className={cn(
              inputClass(false),
              'h-auto min-h-[88px] resize-y py-3 leading-[1.4]',
            )}
          />
        </div>

        <p className={cn('flex items-center gap-2 text-[13px]', MUTED)}>
          <Icon name='lockAlt' size={16} color='currentColor' />
          {leaderNames
            ? `Only ${leaderNames} and our church staff see this.`
            : 'Only your group leaders and our church staff see this.'}
        </p>

        {sendError ? (
          <p role='alert' className={cn('text-center font-semibold', ERROR)}>
            {sendError}
          </p>
        ) : null}

        <button
          type='submit'
          disabled={sending}
          className='flex h-14 items-center justify-center rounded-xl bg-[#0092bc] px-6 text-lg font-bold text-white transition-colors hover:bg-[#007da3] disabled:opacity-60'
        >
          {sending
            ? 'Sending…'
            : leaderNames
              ? `Send to ${leaderNames}`
              : 'Send'}
        </button>
      </form>
    </>
  );
}

function inputClass(invalid: boolean, withIcon = false) {
  return cn(
    'h-[52px] w-full rounded-xl border-[1.5px] px-4 text-base outline-none transition-colors placeholder:text-[#9aa3ab] focus:border-[#0092bc] focus:ring-1 focus:ring-[#0092bc]',
    INK,
    withIcon && 'pl-12',
    invalid
      ? 'border-[#c42127] bg-[#fff6f6] focus:border-[#c42127] focus:ring-[#c42127]'
      : 'border-[#d9e2e8] bg-white',
  );
}

function Field({
  label,
  field,
  error,
  icon,
  children,
}: {
  label: string;
  field: InterestField;
  error?: string;
  icon?: keyof typeof icons;
  children: ReactNode;
}) {
  return (
    <div className='flex flex-col gap-2'>
      <label
        htmlFor={`interest-${field}`}
        className={cn('font-bold', error && ERROR)}
      >
        {label}
      </label>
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
          id={`interest-${field}-error`}
          className={cn(
            'flex items-start gap-1.5 text-[15px] font-semibold',
            ERROR,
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
