import { useState } from 'react';

import { cn } from '~/lib/utils';
import Icon from '~/primitives/icon';
import { useGroupFinderCopy } from '~/routes/group-finder/v2/group-finder-copy';

import { faqData } from '../../components/faq.component';

/**
 * The shared FAQ list in the Groups Finder 2.0 style (Figma "FAQ"). On phones
 * each closed row is two lines tall, so one-line and two-line questions match.
 * The flag-off page keeps `GroupFAQ`.
 */
export function GroupFAQV2() {
  const copy = useGroupFinderCopy();
  return (
    <ul className='flex flex-col gap-2.5 md:gap-3'>
      {(copy.detail.faq ?? faqData).map((faq) => (
        <FAQItem key={faq.question} {...faq} />
      ))}
    </ul>
  );
}

function FAQItem({ question, answer }: { question: string; answer: string }) {
  const [open, setOpen] = useState(false);
  return (
    <li className='rounded-[14px] border-[1.5px] border-[#d9e2e8] bg-white'>
      <button
        type='button'
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={cn(
          'flex w-full items-center gap-3 px-[18px] py-4 text-left md:min-h-0 md:px-6 md:py-5',
          // Two lines tall while closed, so the rows match; the answer sits right under an open question.
          !open && 'min-h-[calc(2.7rem+2rem)]',
        )}
      >
        <span className='flex-1 font-bold leading-[1.35] md:text-lg'>
          {question}
        </span>
        <Icon
          name='chevronDown'
          size={20}
          color='currentColor'
          className={cn(
            'shrink-0 transition-transform duration-200',
            open && 'rotate-180',
          )}
        />
      </button>
      <div
        className={cn(
          'grid transition-all duration-200',
          open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
        )}
      >
        <div className='overflow-hidden'>
          <p className='px-[18px] pb-4 text-[15px] leading-[1.5] text-[#5e6670] md:px-6 md:pb-5 md:text-base'>
            {answer}
          </p>
        </div>
      </div>
    </li>
  );
}
