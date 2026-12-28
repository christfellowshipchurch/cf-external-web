import { RegisterLink } from '../components/register-link.component';
import { REGISTRATION_URL } from '../maxwell-mentorship.data';

export function Registration() {
  return (
    <section
      id='register'
      className='px-3 pb-10 pt-14 md:px-8 md:pb-16 md:pt-18'
    >
      <div className='relative flex flex-wrap items-center justify-between gap-10 overflow-hidden rounded-[28px] bg-navy px-6 py-10 text-center text-white md:rounded-[40px] md:px-14 md:py-16 md:text-left'>
        <div
          aria-hidden='true'
          className='absolute -right-[30px] -top-10 hidden size-40 -rotate-6 rounded-[40px] bg-ocean md:block'
        />
        <div className='relative flex min-w-0 flex-[1_1_420px] flex-col items-center gap-3.5 md:items-start'>
          <h2 className='text-3xl font-extrabold leading-[1.1] tracking-[-.5px] md:text-[40px]'>
            Registration fee: $10,000
          </h2>
          <p className='text-xl font-bold text-lemon'>Space is limited.</p>
          <p className='max-w-[560px] leading-[1.55] text-[#E6F4F8]'>
            A portion of your registration fee may be tax-deductible as a
            charitable contribution. See the registration form for details.
          </p>
        </div>
        <RegisterLink
          href={REGISTRATION_URL}
          className='relative w-full px-12 py-5 text-xl shadow-[0_12px_28px_rgba(0,0,0,.2)] md:w-auto'
        />
      </div>
    </section>
  );
}
