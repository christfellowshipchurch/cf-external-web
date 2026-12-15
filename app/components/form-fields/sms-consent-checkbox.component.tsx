import { cn } from '~/lib/utils';
import Icon from '~/primitives/icon';

import {
  FORM_ERROR,
  FORM_MUTED,
  formFieldErrorId,
} from './form-field.component';

const linkClass = 'font-semibold underline';

/**
 * The SMS agreement a form shows when someone picks Text me. Same terms as
 * the Contact us form's SMS consent. Ticked, it submits `name` as `value`.
 */
export function SmsConsentCheckbox({
  id,
  name = 'smsConsent',
  value,
  checked,
  onChange,
  error,
}: {
  id: string;
  name?: string;
  value: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  error?: string;
}) {
  return (
    <div className='flex flex-col gap-2'>
      <div className='flex items-start gap-3'>
        <input
          id={id}
          name={name}
          type='checkbox'
          value={value}
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? formFieldErrorId(id) : undefined}
          className={cn(
            'mt-0.5 size-5 shrink-0 cursor-pointer rounded accent-[#0092bc]',
            error && 'outline outline-2 outline-[#c42127]',
          )}
        />
        <label
          htmlFor={id}
          className={cn('text-[13px] leading-[1.45]', FORM_MUTED)}
        >
          I agree to receive text messages from Christ Fellowship Church. Reply
          STOP or REMOVE to opt out, or HELP for more information. Message
          frequency varies. Message and data rates may apply. See our{' '}
          <a
            href='/terms-of-use'
            target='_blank'
            rel='noopener noreferrer'
            className={linkClass}
          >
            Terms of Use
          </a>{' '}
          and{' '}
          <a
            href='/privacy-policy'
            target='_blank'
            rel='noopener noreferrer'
            className={linkClass}
          >
            Privacy Policy
          </a>
          .
        </label>
      </div>
      {error ? (
        <p
          id={formFieldErrorId(id)}
          className={cn(
            'flex items-start gap-1.5 text-[15px] font-semibold',
            FORM_ERROR,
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
