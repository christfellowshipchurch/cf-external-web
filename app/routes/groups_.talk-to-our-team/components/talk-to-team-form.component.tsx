import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link, useFetcher } from 'react-router';

import {
  CampusSelect,
  FORM_ERROR,
  FORM_INK,
  FORM_MUTED,
  FormErrorSummary,
  FormField,
  formFieldErrorId,
  formInputClass,
} from '~/components/form-fields';
import { formatPhoneNumber } from '~/lib/contact-fields';
import { pushFormEvent } from '~/lib/gtm';
import { cn } from '~/lib/utils';
import Icon from '~/primitives/icon';
import { HoneypotFields } from '~/primitives/inputs/honeypot-fields';
import { TeamAvatars } from '~/routes/groups/partials/need-a-hand.partial';

import {
  CONTACT_MAX_LENGTH,
  HOPING_FOR_MAX_LENGTH,
  NAME_MAX_LENGTH,
  TALK_TO_TEAM_FIELDS,
  isEmailContact,
  joinSearchContext,
  validateTalkToTeamField,
  validateTalkToTeamForm,
  type TalkToTeamErrors,
  type TalkToTeamField,
  type TalkToTeamValues,
} from '../talk-to-team-form';
import { NextSteps } from './talk-to-team-sent.component';

type SendResult = { success?: boolean; error?: string };

const FORM_NAME = ['talk_to_our_team', 'Talk to our team'] as const;

/**
 * The Talk to our team page (Figma "Team – contact form"): a blue intro and,
 * on desktop, the What happens next list, beside the form card. Validation
 * follows the I'm interested rules: check on Send, then live; focus the first
 * error; keep what was typed.
 */
export function TalkToTeamForm({
  formStartedAt,
  searchChips: initialChips,
  backHref,
  backLabel,
  onSent,
}: {
  formStartedAt: number;
  searchChips: string[];
  backHref: string;
  backLabel: string;
  /** Gets the email or formatted phone they gave. */
  onSent: (contact: string) => void;
}) {
  const fetcher = useFetcher<SendResult>();
  const formRef = useRef<HTMLFormElement>(null);
  const sentContactRef = useRef('');

  const [values, setValues] = useState<TalkToTeamValues>({
    firstName: '',
    lastName: '',
    contact: '',
    campus: '',
    hopingFor: '',
  });
  const [searchChips, setSearchChips] = useState(initialChips);
  const [errors, setErrors] = useState<TalkToTeamErrors>({});
  // Validate on Send, then live as each field changes.
  const [triedToSend, setTriedToSend] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const sending = fetcher.state !== 'idle';

  useEffect(() => {
    pushFormEvent('form_start', ...FORM_NAME);
  }, []);

  useEffect(() => {
    if (fetcher.state !== 'idle' || !fetcher.data) return;
    if (fetcher.data.success) {
      pushFormEvent('form_complete', ...FORM_NAME);
      onSent(sentContactRef.current);
    } else {
      setSendError(
        fetcher.data.error ??
          'We couldn’t send that just now. Please try again in a moment.',
      );
    }
    // Only react to a finished submission.
  }, [fetcher.state, fetcher.data]);

  const update = (field: TalkToTeamField, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (triedToSend) {
      setErrors((prev) => {
        const next = { ...prev };
        const error = validateTalkToTeamField(field, value);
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

    const nextErrors = validateTalkToTeamForm(values);
    // Render the errors first, so the focused field already announces its own.
    flushSync(() => setErrors(nextErrors));
    const firstError = TALK_TO_TEAM_FIELDS.find((field) => nextErrors[field]);
    if (firstError) {
      const control = formRef.current?.elements.namedItem(firstError);
      if (control instanceof HTMLElement) control.focus();
      return;
    }

    const formData = new FormData(event.currentTarget);
    for (const field of TALK_TO_TEAM_FIELDS) {
      formData.set(field, values[field].trim());
    }
    // Rock gets no SearchContext at all once every chip is removed.
    if (searchChips.length) {
      formData.set('searchContext', joinSearchContext(searchChips));
    }
    const contact = values.contact.trim();
    sentContactRef.current = isEmailContact(contact)
      ? contact
      : formatPhoneNumber(contact);
    fetcher.submit(formData, { method: 'post' });
  };

  const fieldProps = (field: TalkToTeamField) => ({
    id: `talk-${field}`,
    name: field,
    value: values[field],
    onChange: (e: { target: { value: string } }) =>
      update(field, e.target.value),
    'aria-invalid': errors[field] ? true : undefined,
    'aria-describedby': errors[field]
      ? formFieldErrorId(`talk-${field}`)
      : undefined,
  });

  const errorCount = Object.keys(errors).length;

  // Keep keyboard focus nearby: the next chip, else the previous one, else
  // the hoping-for field once the chip box is gone.
  const removeChip = (chip: string) => {
    const index = searchChips.indexOf(chip);
    const rest = searchChips.filter((c) => c !== chip);
    flushSync(() => setSearchChips(rest));
    const target = rest.length
      ? formRef.current?.querySelectorAll('[data-chip-remove]')[
          Math.min(index, rest.length - 1)
        ]
      : formRef.current?.elements.namedItem('hopingFor');
    if (target instanceof HTMLElement) target.focus();
  };

  return (
    <section className={cn('md:bg-[#e6f4fa]', FORM_INK)}>
      {/* content-padding's desktop margins; it has no md: variant, and phones go edge to edge. */}
      <div className='md:px-12 md:py-16 lg:px-[4.5rem] lg:py-20'>
        <div className='mx-auto grid max-w-screen-content md:grid-cols-[1fr_minmax(0,560px)] md:gap-12 lg:gap-20'>
          <div className='content-padding flex flex-col gap-4 bg-[#e6f4fa] pb-8 pt-5 md:bg-transparent md:px-0 md:pt-0'>
            <Link
              to={backHref}
              className='inline-flex items-center gap-1 self-start font-bold text-[#0092bc] hover:underline'
            >
              <Icon name='chevronLeft' size={18} color='currentColor' />
              {backLabel}
            </Link>
            <div className='flex items-center gap-3'>
              <TeamAvatars />
              <div className='flex flex-col text-sm leading-[1.4]'>
                <p className='font-bold text-[#0092bc]'>Our groups team</p>
                <p className={FORM_MUTED}>Usually replies within a day</p>
              </div>
            </div>
            <h1 className='text-[36px] font-extrabold leading-[1.1] tracking-[-0.5px] md:text-[56px] lg:text-[64px]'>
              Talk to our team
            </h1>
            <p className={cn('leading-[1.5] md:text-xl', FORM_MUTED)}>
              Tell us a little about you. A real person will reach out and help
              you find a group that fits.
            </p>
            <div className='mt-4 hidden flex-col gap-4 md:flex'>
              <h2 className='text-xs font-extrabold uppercase tracking-[0.08em] text-[#7a8791]'>
                What happens next
              </h2>
              <NextSteps />
            </div>
          </div>

          <div className='content-padding bg-white py-6 md:self-start md:rounded-[28px] md:p-9 md:shadow-[0_10px_32px_rgba(0,51,77,0.1)]'>
            <FormErrorSummary
              count={triedToSend ? errorCount : 0}
              className='mb-5'
            />
            {/* method='post' so a Send before hydration never puts the fields in the URL. */}
            <form
              ref={formRef}
              method='post'
              noValidate
              onSubmit={handleSubmit}
              className='relative flex flex-col gap-5'
            >
              <HoneypotFields startedAt={formStartedAt} />

              <div className='grid gap-5 sm:grid-cols-2 sm:gap-4'>
                <FormField
                  id='talk-firstName'
                  label='First name'
                  error={errors.firstName}
                >
                  <input
                    {...fieldProps('firstName')}
                    type='text'
                    autoComplete='given-name'
                    maxLength={NAME_MAX_LENGTH}
                    placeholder='First name'
                    className={formInputClass(!!errors.firstName)}
                  />
                </FormField>
                <FormField
                  id='talk-lastName'
                  label='Last name'
                  error={errors.lastName}
                >
                  <input
                    {...fieldProps('lastName')}
                    type='text'
                    autoComplete='family-name'
                    maxLength={NAME_MAX_LENGTH}
                    placeholder='Last name'
                    className={formInputClass(!!errors.lastName)}
                  />
                </FormField>
              </div>
              <FormField
                id='talk-contact'
                label='Email or phone'
                error={errors.contact}
              >
                <input
                  {...fieldProps('contact')}
                  type='text'
                  inputMode='email'
                  autoComplete='email'
                  maxLength={CONTACT_MAX_LENGTH}
                  placeholder='name@email.com or (561) 555-0142'
                  className={formInputClass(!!errors.contact)}
                />
              </FormField>
              <FormField
                id='talk-campus'
                label='Your campus'
                error={errors.campus}
                icon='church'
              >
                <CampusSelect
                  {...fieldProps('campus')}
                  valueKey='guid'
                  invalid={!!errors.campus}
                />
              </FormField>
              <FormField
                id='talk-hopingFor'
                label={
                  <>
                    What are you hoping for?{' '}
                    <span className={cn('text-sm font-normal', FORM_MUTED)}>
                      Optional
                    </span>
                  </>
                }
                error={errors.hopingFor}
              >
                <textarea
                  {...fieldProps('hopingFor')}
                  rows={4}
                  maxLength={HOPING_FOR_MAX_LENGTH}
                  placeholder='For example: a Bible study on Tuesday or Thursday nights'
                  className={cn(
                    formInputClass(!!errors.hopingFor),
                    'h-auto min-h-[120px] resize-y py-3 leading-[1.4]',
                  )}
                />
              </FormField>

              {searchChips.length ? (
                <div className='flex flex-col gap-3 rounded-2xl bg-[#e6f4fa] p-4'>
                  <p
                    id='talk-search-chips'
                    className='flex items-center gap-2 text-sm font-bold'
                  >
                    <Icon name='slider' size={18} color='currentColor' />
                    We’ll include what you searched for
                  </p>
                  <ul
                    aria-labelledby='talk-search-chips'
                    className='flex flex-wrap gap-2'
                  >
                    {searchChips.map((chip) => (
                      <li
                        key={chip}
                        className='flex items-center gap-1 rounded-full bg-white py-1.5 pl-3 pr-1.5 text-[13px] font-bold'
                      >
                        {chip}
                        <button
                          type='button'
                          aria-label={`Remove ${chip}`}
                          data-chip-remove
                          onClick={() => removeChip(chip)}
                          className='flex size-6 items-center justify-center rounded-full hover:bg-[#f3f6f9]'
                        >
                          <Icon name='x' size={14} color='currentColor' />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <p
                className={cn(
                  'flex items-center gap-2 text-[13px]',
                  FORM_MUTED,
                )}
              >
                <Icon name='lockAlt' size={16} color='currentColor' />
                Only our groups team sees this.
              </p>

              {sendError ? (
                <p
                  role='alert'
                  className={cn('text-center font-semibold', FORM_ERROR)}
                >
                  {sendError}
                </p>
              ) : null}

              <button
                type='submit'
                disabled={sending}
                className='flex h-14 items-center justify-center gap-2 rounded-xl bg-[#0092bc] px-6 text-lg font-bold text-white transition-colors hover:bg-[#007da3] disabled:opacity-60'
              >
                {sending ? (
                  'Sending…'
                ) : (
                  <>
                    Send to our groups team
                    <Icon name='arrowRight' size={20} color='currentColor' />
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
