import * as Dialog from '@radix-ui/react-dialog';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import {
  useFetcher,
  useLocation,
  useSearchParams,
  type FetcherWithComponents,
} from 'react-router';

import { pushFormEvent } from '~/lib/gtm';
import { cn } from '~/lib/utils';
import Icon from '~/primitives/icon';
import {
  CampusSelect,
  ContactPreferenceTabs,
  FORM_ERROR as ERROR,
  FORM_INK as INK,
  FORM_MUTED as MUTED,
  FormErrorSummary,
  FormField,
  formFieldErrorId,
  formFieldHintId,
  formInputClass,
} from '~/components/form-fields';
import { HoneypotFields } from '~/primitives/inputs/honeypot-fields';

import {
  INTEREST_FIELDS,
  INTEREST_NOTE_MAX_LENGTH,
  NO_CAMPUS,
  validateInterestField,
  validateInterestForm,
  type ContactPreference,
  type InterestErrors,
  type InterestField,
  type InterestValues,
} from '../interest-form';
import { formatCampusLabel } from '../group-detail-v2';
import { useGroupFinderCopy } from '~/routes/group-finder/v2/group-finder-copy';
import { parseGroupFinderUrlState } from '~/routes/group-finder/group-finder-url-state';

export type InterestSent = {
  email: string;
  phoneNumber: string;
  contactPreference: ContactPreference;
};

type SendResult = { success?: boolean; error?: string };

type InterestSheetProps = {
  groupId: string;
  /** The group's campus, for the heads-up when someone picks another. */
  campus: string;
  /** "Nina & Jo", or '' when the group lists no leaders. */
  leaderNames: string;
  leaderCount: number;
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
 * `?lang=es` changes only the text (CFDP-4660); Rock gets the same fields.
 */
export function GroupInterestSheet({
  groupId,
  campus,
  leaderNames,
  leaderCount,
  faces,
  online,
  formStartedAt,
  triggerClassName,
  onSent,
}: InterestSheetProps) {
  const copy = useGroupFinderCopy().interest;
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
          {copy.open}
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
            leaderCount={leaderCount}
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
  leaderCount,
  faces,
  online,
  formStartedAt,
  onSent,
  fetcher,
}: Omit<InterestSheetProps, 'triggerClassName'> & {
  fetcher: FetcherWithComponents<SendResult>;
}) {
  const copy = useGroupFinderCopy().interest;
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const formRef = useRef<HTMLFormElement>(null);
  // Starts empty unless the finder search they came from picked a campus (CFDP-4691).
  const [filteredCampus] = useState(
    () =>
      parseGroupFinderUrlState(
        new URLSearchParams(searchParams.get('from') ?? ''),
      ).refinementList?.campusName?.[0] ?? '',
  );

  const [values, setValues] = useState<InterestValues>({
    firstName: '',
    lastName: '',
    phoneNumber: '',
    email: '',
    campus: filteredCampus,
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
  const errorCount = Object.keys(errors).length;

  useEffect(() => {
    if (fetcher.state !== 'idle' || !fetcher.data) return;
    if (fetcher.data.success) {
      pushFormEvent('form_complete', 'group_signup', 'Group/Class Signup');
      if (sentRef.current) onSent(sentRef.current);
    } else {
      setSendError(copy.sendFailed);
    }
    // Only react to a finished submission.
  }, [fetcher.state, fetcher.data]);

  const update = (field: InterestField, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (triedToSend) {
      setErrors((prev) => {
        const next = { ...prev };
        const error = validateInterestField(field, value, copy.errors);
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

    const nextErrors = validateInterestForm(values, copy.errors);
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
    'aria-describedby': errors[field]
      ? formFieldErrorId(`interest-${field}`)
      : undefined,
  });

  return (
    <>
      <div className='flex items-start gap-3'>
        {faces}
        <Dialog.Title className='flex-1 self-center text-[22px] font-extrabold leading-[1.2] md:text-xl'>
          {copy.title(leaderNames, leaderCount)}
        </Dialog.Title>
        <Dialog.Close
          aria-label={copy.close}
          className='flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-[#f3f6f9]'
        >
          <Icon name='x' size={26} color='currentColor' />
        </Dialog.Close>
      </div>

      <FormErrorSummary
        count={triedToSend ? errorCount : 0}
        title={copy.errorSummary(errorCount)}
        body={copy.errorSummaryBody}
        className='mt-4'
      />

      <p className={cn('mt-4 leading-[1.45]', MUTED)}>
        {copy.intro(online, leaderCount)}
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
          <FormField
            label={copy.firstName}
            id='interest-firstName'
            error={errors.firstName}
          >
            <input
              {...fieldProps('firstName')}
              type='text'
              autoComplete='given-name'
              placeholder={copy.firstName}
              className={formInputClass(!!errors.firstName)}
            />
          </FormField>
          <FormField
            label={copy.lastName}
            id='interest-lastName'
            error={errors.lastName}
          >
            <input
              {...fieldProps('lastName')}
              type='text'
              autoComplete='family-name'
              placeholder={copy.lastName}
              className={formInputClass(!!errors.lastName)}
            />
          </FormField>
        </div>
        <FormField
          label={copy.phone}
          id='interest-phoneNumber'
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
        <FormField
          label={copy.email}
          id='interest-email'
          error={errors.email}
          icon='envelope'
        >
          <input
            {...fieldProps('email')}
            type='email'
            autoComplete='email'
            placeholder={copy.emailPlaceholder}
            className={formInputClass(!!errors.email, true)}
          />
        </FormField>
        <ContactPreferenceTabs
          legend={copy.contactLegend}
          labels={copy.contactOptions}
          value={contactPreference}
          onChange={setContactPreference}
        />
        <FormField
          label={copy.campus}
          hint={copy.campusHint}
          id='interest-campus'
          error={errors.campus}
          icon='usersSolid'
        >
          {/* Names, as the current form sends; Rock looks the campus up by name. */}
          {/* The filtered campus stays an option even before the list loads. */}
          <CampusSelect
            {...fieldProps('campus')}
            aria-describedby={[
              formFieldHintId('interest-campus'),
              errors.campus && formFieldErrorId('interest-campus'),
            ]
              .filter(Boolean)
              .join(' ')}
            valueKey='name'
            presetOption={
              filteredCampus
                ? { value: filteredCampus, name: filteredCampus }
                : undefined
            }
            noCampusOption={{ value: NO_CAMPUS, label: copy.noCampus }}
            invalid={!!errors.campus}
            placeholder={copy.campusPlaceholder}
          />
          {campus &&
          values.campus &&
          values.campus !== NO_CAMPUS &&
          values.campus !== campus ? (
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
              {copy.otherCampus(formatCampusLabel(campus))}
            </p>
          ) : null}
        </FormField>

        <div className='flex flex-col gap-2'>
          <label htmlFor='interest-note' className='font-bold'>
            {copy.note}{' '}
            <span className={cn('text-sm font-normal', MUTED)}>
              {copy.optional}
            </span>
          </label>
          <textarea
            id='interest-note'
            name='interestNote'
            rows={3}
            maxLength={INTEREST_NOTE_MAX_LENGTH}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className={cn(
              formInputClass(false),
              'h-auto min-h-[88px] resize-y py-3 leading-[1.4]',
            )}
          />
        </div>

        <p className={cn('flex items-center gap-2 text-[13px]', MUTED)}>
          <Icon name='lockAlt' size={16} color='currentColor' />
          {copy.privacy(leaderNames)}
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
          {sending ? copy.sending : copy.send(leaderNames)}
        </button>
      </form>
    </>
  );
}
