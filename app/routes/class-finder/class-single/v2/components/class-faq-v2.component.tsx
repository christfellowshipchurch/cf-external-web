import { Link } from 'react-router';

import Icon from '~/primitives/icon';
import { talkToTeamHref } from '~/routes/groups_.talk-to-our-team/talk-to-team-form';

import { faqData } from '../../components/faq.component';

/** The answer is the approved line from the About Classes design (Figma 4305-2). */
const WORKSHOP_FAQ = {
  question: 'What Is a Workshop?',
  answer: 'Workshops are classes that meet just once or twice.',
};

/** Class FAQs (CFDP-4699): today's four questions, after one about workshops. */
export function ClassFAQV2({
  isWorkshop,
  finderUrl,
}: {
  isWorkshop: boolean;
  /** Where Back on the Contact page goes. It only accepts finder URLs. */
  finderUrl: string;
}) {
  return (
    <section className='bg-[#f3f6f9] px-4 py-8 min-[900px]:px-12 min-[900px]:py-20'>
      <div className='mx-auto flex max-w-[860px] flex-col'>
        <h2 className='text-[28px] font-extrabold leading-[1.2] tracking-[-0.01em] min-[900px]:text-center min-[900px]:text-[40px]'>
          Class FAQs
        </h2>
        <p className='mt-4 leading-[1.55] text-[#5e6670] min-[900px]:text-center'>
          Find answers to common questions about this class.
        </p>
        <div className='mt-3 flex flex-col gap-2.5'>
          {(isWorkshop ? [WORKSHOP_FAQ, ...faqData] : faqData).map(
            ({ question, answer }) => (
              <details
                key={question}
                className='group rounded-2xl bg-white px-[18px]'
              >
                <summary className='flex cursor-pointer list-none items-center justify-between gap-3 py-4 font-bold leading-[1.25] [&::-webkit-details-marker]:hidden'>
                  {question}
                  <Icon
                    name='chevronDown'
                    size={20}
                    color='currentColor'
                    className='shrink-0 transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none'
                  />
                </summary>
                <p className='pb-4 text-[15px] leading-[1.5] text-[#5e6670]'>
                  {answer}
                </p>
              </details>
            ),
          )}
        </div>
        <div className='mt-6 flex items-center justify-between gap-2.5 px-1'>
          <p className='font-bold leading-[1.2]'>
            Need Help Finding a Group or Class?
          </p>
          <Link
            to={talkToTeamHref(finderUrl)}
            className='flex h-[50px] shrink-0 items-center rounded-full border border-ocean bg-white px-[22px] font-bold text-ocean transition-colors hover:bg-[#e6f4fa]'
          >
            Contact
          </Link>
        </div>
      </div>
    </section>
  );
}
