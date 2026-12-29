import { Eyebrow } from '../components/eyebrow.component';
import { RegisterLink } from '../components/register-link.component';
import { IMAGE_BASE, REGISTER_ANCHOR } from '../maxwell-mentorship.data';

export function MentorshipHero() {
  return (
    <section className='relative mx-3 mt-1 overflow-hidden rounded-[28px] bg-navy pb-14 text-white min-[861px]:mx-8 min-[861px]:mt-2 min-[861px]:rounded-[40px] min-[861px]:px-14 min-[861px]:pb-22 min-[861px]:pt-18'>
      <img
        src={`${IMAGE_BASE}/hero.webp`}
        alt='John Maxwell speaking with a group of leaders at a round table discussion'
        fetchPriority='high'
        className='block h-[300px] w-full object-cover object-[88%_45%] min-[861px]:absolute min-[861px]:inset-0 min-[861px]:h-full min-[861px]:object-[62%_62%]'
      />
      <div
        aria-hidden='true'
        className='absolute inset-x-0 top-0 h-[300px] bg-[linear-gradient(180deg,rgba(0,79,113,0)_40%,#004F71_100%)] min-[861px]:h-full min-[861px]:bg-[linear-gradient(90deg,#004F71_0%,rgba(0,79,113,.94)_36%,rgba(0,79,113,.45)_62%,rgba(0,79,113,.05)_85%)]'
      />
      <div className='relative -mt-7 flex flex-col gap-[26px] px-6 min-[861px]:mt-0 min-[861px]:max-w-[620px] min-[861px]:px-0'>
        <Eyebrow className='text-lemon'>
          Virtual · Beginning February 2027
        </Eyebrow>
        <h1 className='text-[38px] font-extrabold leading-[1.04] tracking-[-1px] sm:text-[44px] min-[861px]:text-[68px] min-[861px]:tracking-[-1.5px]'>
          The Maxwell Mentorship <span className='text-lemon'>Roundtable</span>
        </h1>
        <p className='font-serif text-2xl italic leading-[1.45]'>
          A year of virtual mentorship with John C. Maxwell
        </p>
        <p className='max-w-[540px] text-lg leading-[1.6] text-[#E6F4F8]'>
          Beginning in February 2027, join John for 11 monthly one-hour live
          calls. Every call includes live Q&amp;A, giving you the opportunity to
          ask John your most pressing leadership questions. You’ll also have
          access to an archive of the monthly call recordings and notes.
        </p>
        <div className='flex flex-col gap-3.5 text-center min-[861px]:flex-row min-[861px]:items-center min-[861px]:gap-5'>
          <RegisterLink
            href={REGISTER_ANCHOR}
            className='px-9 py-4 text-lg shadow-[0_12px_28px_rgba(0,0,0,.2)]'
          />
          <p className='font-bold'>Space is limited.</p>
        </div>
      </div>
    </section>
  );
}
