import { Eyebrow } from '../components/eyebrow.component';
import { IMAGE_BASE } from '../maxwell-mentorship.data';

export function WhoItsFor() {
  return (
    <section className='mx-3 flex flex-wrap items-center gap-8 rounded-[28px] bg-[#E6F4F8] px-6 py-10 md:mx-8 md:gap-14 md:rounded-[40px] md:px-14 md:py-18'>
      <div className='min-w-0 flex-[1_1_420px] -rotate-[1.5deg] overflow-hidden rounded-[28px] shadow-[0_12px_28px_rgba(0,79,113,.16)]'>
        <img
          src={`${IMAGE_BASE}/leaders.webp`}
          alt='Smiling business leaders posing together at a John Maxwell leadership event'
          loading='lazy'
          className='aspect-[5/4] w-full object-cover object-[62%_50%]'
        />
      </div>
      <div className='flex min-w-0 flex-[1_1_460px] flex-col gap-[22px]'>
        <Eyebrow className='text-[#00658A]' barClassName='bg-ocean'>
          Who it’s for
        </Eyebrow>
        <h2 className='text-[32px] font-extrabold leading-[1.08] tracking-[-1px] md:text-[44px]'>
          Business leaders who want to keep growing.
        </h2>
        <p className='font-serif text-xl leading-[1.6]'>
          This experience is for business leaders who want to keep growing and
          invest more deeply in their leadership.
        </p>
      </div>
    </section>
  );
}
