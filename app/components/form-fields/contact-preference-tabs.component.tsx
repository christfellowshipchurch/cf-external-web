import { cn } from '~/lib/utils';
import Icon from '~/primitives/icon';
import {
  CONTACT_PREFERENCES,
  type ContactPreference,
} from '~/routes/group-single/v2/interest-form';

/**
 * The Text me / Email me choice (Figma), as radio buttons styled as tabs.
 * Submits `contactPreference` as `Text` or `Email`. I'm interested shows the
 * legend; Remind me hides it, since the tabs sit under the sheet's title.
 */
export function ContactPreferenceTabs({
  value,
  onChange,
  legend,
  hideLegend = false,
}: {
  value: ContactPreference;
  onChange: (value: ContactPreference) => void;
  legend: string;
  hideLegend?: boolean;
}) {
  return (
    <fieldset className='flex flex-col gap-2'>
      <legend className={cn('mb-2 font-bold', hideLegend && 'sr-only')}>
        {legend}
      </legend>
      <div className='grid grid-cols-2 gap-1 rounded-2xl bg-[#f3f6f9] p-1'>
        {CONTACT_PREFERENCES.map((option) => (
          <label key={option} className='relative'>
            <input
              type='radio'
              name='contactPreference'
              value={option}
              checked={value === option}
              onChange={() => onChange(option)}
              className='peer sr-only'
            />
            <span
              className={cn(
                'flex h-12 cursor-pointer items-center justify-center gap-2 rounded-xl font-semibold transition-colors',
                'peer-focus-visible:ring-2 peer-focus-visible:ring-[#0092bc]',
                value === option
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
  );
}
