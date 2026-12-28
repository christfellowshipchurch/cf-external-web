import { MentorshipFooter } from './partials/footer.partial';
import { MentorshipHeader } from './partials/header.partial';
import { MentorshipHero } from './partials/hero.partial';
import { Impact } from './partials/impact.partial';
import { PhotoReel } from './partials/photo-reel.partial';
import { Registration } from './partials/registration.partial';
import { WhatsIncluded } from './partials/whats-included.partial';
import { WhoItsFor } from './partials/who-its-for.partial';

export { meta } from './meta';

export default function MaxwellMentorshipPage() {
  return (
    <div className='overflow-x-clip bg-white pt-20 text-navy md:pt-24'>
      <MentorshipHeader />
      <div className='mx-auto max-w-[1440px]'>
        <MentorshipHero />
        <WhatsIncluded />
        <WhoItsFor />
        <Impact />
      </div>
      <PhotoReel />
      <div className='mx-auto max-w-[1440px]'>
        <Registration />
        <MentorshipFooter />
      </div>
    </div>
  );
}
