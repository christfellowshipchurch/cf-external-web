import * as Dialog from '@radix-ui/react-dialog';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { Link, useFetcher, type FetcherWithComponents } from 'react-router';

import {
  CampusSelect,
  ContactPreferenceTabs,
  FORM_ERROR as ERROR,
  FORM_INK as INK,
  FORM_MUTED as MUTED,
  FormErrorSummary,
  FormField,
  formFieldErrorId,
  formInputClass,
  SmsConsentCheckbox,
} from '~/components/form-fields';
import { formatPhoneNumber } from '~/lib/contact-fields';
import { pushFormEvent } from '~/lib/gtm';
import { cn } from '~/lib/utils';
import Icon from '~/primitives/icon';
import { HoneypotFields } from '~/primitives/inputs/honeypot-fields';
import {
  REMIND_ME_FIELDS,
  SMS_CONSENT_VALUE,
  contactFieldFor,
  validateRemindMeField,
  validateRemindMeForm,
  type RemindMeErrors,
  type RemindMeField,
  type RemindMeValues,
} from '~/routes/group-finder-remind-me/remind-me-form';
import type { ContactPreference } from '~/routes/group-single/v2/interest-form';

const RESOURCE_ROUTE = '/group-finder-remind-me';

/**
 * The next groups launch, as the sheet names it. The groups team sets groups
 * live by hand, so this changes with the semester, like the About groups copy.
 */
export const NEXT_LAUNCH = { season: 'Spring', month: 'January' } as const;

type SendResult = { success?: boolean; error?: string };
type Sent = { preference: ContactPreference; contact: string };

/**
 * The Groups Finder 2.0 Remind me sheet (CFDP-4645, Figma "Get a heads-up")
 * and its "You're on the list." confirmation: a sheet on mobile, a modal on
 * tablet and up. `children` is the trigger. `presetCampus` is picked when it
 * opens, such as a full group's campus.
 */
export function GroupRemindMeSheet({
  children,
  presetCampus,
}: {
  children: ReactNode;
  presetCampus?: { guid: string; name: string };
}) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState<Sent | null>(null);
  // Lives here so the sheet can't close mid-send and lose the confirmation.
  const fetcher = useFetcher<SendResult>();

  const handleOpenChange = (next: boolean) => {
    if (!next && fetcher.state !== 'idle') return;
    setOpen(next);
    if (next) {
      setSent(null);
      pushFormEvent(
        'form_start',
        'group_finder_notify',
        'Group Finder Notify Me',
      );
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <Dialog.Trigger asChild>{children}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className='fixed inset-0 z-[500] bg-[#0b2e44]/50 data-[state=open]:animate-dialogOverlayShow' />
        <Dialog.Content
          aria-describedby={undefined}
          className={cn(
            'fixed inset-x-0 bottom-0 z-[501] flex max-h-[92dvh] flex-col overflow-y-auto overscroll-contain rounded-t-[28px] bg-white px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom,0px))] shadow-[0_-8px_32px_rgba(0,26,46,0.2)]',
            'md:inset-x-auto md:bottom-auto md:left-1/2 md:top-1/2 md:max-h-[90vh] md:w-[520px] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-[28px] md:p-8',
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
          {sent ? (
            <OnTheList sent={sent} onDone={() => setOpen(false)} />
          ) : (
            <RemindMeForm
              fetcher={fetcher}
              presetCampus={presetCampus}
              onSent={setSent}
            />
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function RemindMeForm({
  fetcher,
  presetCampus,
  onSent,
}: {
  fetcher: FetcherWithComponents<SendResult>;
  presetCampus?: { guid: string; name: string };
  onSent: (sent: Sent) => void;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  // The honeypot's start time comes from the server, so clock skew can't trip it.
  const startFetcher = useFetcher<{ formStartedAt: number }>();
  useEffect(() => {
    startFetcher.load(RESOURCE_ROUTE);
    // Once per opening.
  }, []);

  const [values, setValues] = useState<RemindMeValues>({
    firstName: '',
    lastName: '',
    phoneNumber: '',
    email: '',
    campus: presetCampus?.guid ?? '',
    smsConsent: '',
  });
  const [preference, setPreference] = useState<ContactPreference>('Text');
  const [errors, setErrors] = useState<RemindMeErrors>({});
  // Validate on Remind me, then live as each field changes.
  const [triedToSend, setTriedToSend] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const sentRef = useRef<Sent | null>(null);

  const sending = fetcher.state !== 'idle';
  // Without the start time the bot check would drop the send but still say
  // "You're on the list.", so wait for it.
  const ready = startFetcher.data?.formStartedAt != null;
  const contactField = contactFieldFor(preference);

  useEffect(() => {
    // Only a send from this opening: the fetcher outlives the form, so a
    // reopened sheet still holds the last result.
    if (fetcher.state !== 'idle' || !fetcher.data || !sentRef.current) return;
    if (fetcher.data.success) {
      pushFormEvent(
        'form_complete',
        'group_finder_notify',
        'Group Finder Notify Me',
      );
      onSent(sentRef.current);
    } else {
      setSendError(
        fetcher.data.error ??
          'We couldn’t save that just now. Please try again in a moment.',
      );
      sentRef.current = null;
    }
    // Only react to a finished submission.
  }, [fetcher.state, fetcher.data]);

  const update = (field: RemindMeField, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (triedToSend) {
      setErrors((prev) => {
        const next = { ...prev };
        const error = validateRemindMeField(field, value);
        if (error) next[field] = error;
        else delete next[field];
        return next;
      });
    }
  };

  const changePreference = (next: ContactPreference) => {
    setPreference(next);
    // The other contact's error no longer applies; re-check the new one.
    if (triedToSend) setErrors(validateRemindMeForm(values, next));
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTriedToSend(true);
    setSendError(null);

    const nextErrors = validateRemindMeForm(values, preference);
    // Render the errors first, so the focused field already announces its own.
    flushSync(() => setErrors(nextErrors));
    const firstError = REMIND_ME_FIELDS.find((field) => nextErrors[field]);
    if (firstError) {
      const control = formRef.current?.elements.namedItem(firstError);
      if (control instanceof HTMLElement) control.focus();
      return;
    }

    const formData = new FormData(event.currentTarget);
    for (const field of REMIND_ME_FIELDS) formData.delete(field);
    // Only the picked contact is sent, so Rock never gets an empty one.
    for (const field of [
      'firstName',
      'lastName',
      contactField,
      'campus',
      ...(preference === 'Text' ? (['smsConsent'] as const) : []),
    ] as const) {
      formData.set(field, values[field].trim());
    }
    sentRef.current = { preference, contact: values[contactField].trim() };
    fetcher.submit(formData, { method: 'post', action: RESOURCE_ROUTE });
  };

  const fieldProps = (field: RemindMeField) => ({
    id: `remind-${field}`,
    name: field,
    value: values[field],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      update(field, e.target.value),
    'aria-invalid': errors[field] ? true : undefined,
    'aria-describedby': errors[field]
      ? formFieldErrorId(`remind-${field}`)
      : undefined,
  });

  return (
    <>
      <div className='flex items-start gap-4'>
        <span
          aria-hidden='true'
          className='flex w-[76px] shrink-0 flex-col overflow-hidden rounded-xl border-[1.5px] border-[#d9e2e8] text-center md:w-[58px]'
        >
          <span className='bg-[#0092bc] py-0.5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-white md:text-[9px]'>
            {NEXT_LAUNCH.season}
          </span>
          <span className='py-1.5 text-[26px] font-extrabold leading-none md:text-xl'>
            {NEXT_LAUNCH.month.slice(0, 3)}
          </span>
        </span>
        <div className='flex flex-1 flex-col gap-1'>
          <Dialog.Title className='text-[22px] font-extrabold leading-[1.2] md:text-xl'>
            Get a heads-up
          </Dialog.Title>
          <p className={cn('leading-[1.45] md:text-sm', MUTED)}>
            {NEXT_LAUNCH.season} groups open in {NEXT_LAUNCH.month}. We’ll let
            you know the day you can join.
          </p>
        </div>
        <Dialog.Close
          aria-label='Close'
          className='flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-[#f3f6f9]'
        >
          <Icon name='x' size={26} color='currentColor' />
        </Dialog.Close>
      </div>

      <FormErrorSummary
        count={triedToSend ? Object.keys(errors).length : 0}
        className='mt-4'
      />

      <form
        ref={formRef}
        noValidate
        onSubmit={handleSubmit}
        className='relative mt-5 flex flex-col gap-4'
      >
        <HoneypotFields startedAt={startFetcher.data?.formStartedAt} />

        <div className='grid gap-4 sm:grid-cols-2'>
          <FormField
            label='First name'
            id='remind-firstName'
            error={errors.firstName}
          >
            <input
              {...fieldProps('firstName')}
              type='text'
              autoComplete='given-name'
              placeholder='First name'
              className={formInputClass(!!errors.firstName)}
            />
          </FormField>
          <FormField
            label='Last name'
            id='remind-lastName'
            error={errors.lastName}
          >
            <input
              {...fieldProps('lastName')}
              type='text'
              autoComplete='family-name'
              placeholder='Last name'
              className={formInputClass(!!errors.lastName)}
            />
          </FormField>
        </div>

        <ContactPreferenceTabs
          legend='How should we remind you?'
          hideLegend
          value={preference}
          onChange={changePreference}
        />

        {preference === 'Text' ? (
          <FormField
            label='Mobile number'
            id='remind-phoneNumber'
            error={errors.phoneNumber}
            icon='mobileAlt'
          >
            <input
              {...fieldProps('phoneNumber')}
              type='tel'
              inputMode='tel'
              autoComplete='tel'
              placeholder='(561) 555-0142'
              className={formInputClass(!!errors.phoneNumber, true)}
            />
          </FormField>
        ) : (
          <FormField
            label='Email'
            id='remind-email'
            error={errors.email}
            icon='envelope'
          >
            <input
              {...fieldProps('email')}
              type='email'
              autoComplete='email'
              placeholder='name@email.com'
              className={formInputClass(!!errors.email, true)}
            />
          </FormField>
        )}

        <div className='flex flex-col gap-2'>
          <FormField
            label='Campus'
            id='remind-campus'
            error={errors.campus}
            icon='church'
          >
            {/* Guids: the action looks the campus up by Guid. */}
            <CampusSelect
              {...fieldProps('campus')}
              valueKey='guid'
              presetOption={
                presetCampus
                  ? { value: presetCampus.guid, name: presetCampus.name }
                  : undefined
              }
              invalid={!!errors.campus}
            />
          </FormField>
          <p className={cn('text-[13px]', MUTED)}>
            So we can tell you about groups near you.
          </p>
        </div>

        {preference === 'Text' ? (
          <SmsConsentCheckbox
            id='remind-smsConsent'
            value={SMS_CONSENT_VALUE}
            checked={values.smsConsent === SMS_CONSENT_VALUE}
            onChange={(checked) =>
              update('smsConsent', checked ? SMS_CONSENT_VALUE : '')
            }
            error={errors.smsConsent}
          />
        ) : null}

        {sendError ? (
          <p role='alert' className={cn('text-center font-semibold', ERROR)}>
            {sendError}
          </p>
        ) : null}

        <button
          type='submit'
          disabled={sending || !ready}
          className='flex h-14 items-center justify-center rounded-xl bg-[#0092bc] px-6 text-lg font-bold text-white transition-colors hover:bg-[#007da3] disabled:opacity-60'
        >
          {sending ? 'Saving…' : 'Remind me'}
        </button>
        <p className={cn('text-center text-[13px] md:text-left', MUTED)}>
          One reminder only. No spam, unsubscribe anytime.
        </p>
      </form>
    </>
  );
}

function OnTheList({ sent, onDone }: { sent: Sent; onDone: () => void }) {
  const headingRef = useRef<React.ComponentRef<typeof Dialog.Title>>(null);
  // The form swaps out, so move focus to the news.
  useEffect(() => headingRef.current?.focus(), []);

  const reach =
    sent.preference === 'Text'
      ? `text ${formatPhoneNumber(sent.contact)}`
      : `email ${sent.contact}`;

  return (
    <div className='flex flex-col items-center gap-4 pt-2 text-center'>
      <div className='relative'>
        <span className='flex size-[76px] items-center justify-center rounded-full bg-[#e6f4fa] text-[#0092bc]'>
          <Icon name='bell' size={34} color='currentColor' />
        </span>
        <span className='absolute -bottom-0.5 -right-0.5 flex size-7 items-center justify-center rounded-full border-[3px] border-white bg-[#2fb36b] text-white'>
          <Icon name='check' size={16} color='currentColor' />
        </span>
      </div>
      <Dialog.Title
        ref={headingRef}
        tabIndex={-1}
        className='text-[28px] font-extrabold leading-[1.15] outline-none'
      >
        You’re on the list.
      </Dialog.Title>
      <p className={cn('max-w-sm leading-[1.5]', MUTED)}>
        We’ll {reach} when {NEXT_LAUNCH.season.toLowerCase()} groups open in{' '}
        {NEXT_LAUNCH.month}.
      </p>
      <div className='mt-2 flex w-full flex-col gap-3'>
        <Link
          to='/group-finder'
          onClick={onDone}
          className='flex h-14 items-center justify-center gap-2 rounded-xl bg-[#0092bc] text-lg font-bold text-white transition-colors hover:bg-[#007da3]'
        >
          Browse groups now
          <Icon name='arrowRight' size={20} color='currentColor' />
        </Link>
        <button
          type='button'
          onClick={onDone}
          className='flex h-14 items-center justify-center rounded-xl border-[1.5px] border-[#0092bc] text-lg font-bold text-[#0092bc] hover:bg-[#f3f6f9]'
        >
          Done
        </button>
      </div>
    </div>
  );
}
