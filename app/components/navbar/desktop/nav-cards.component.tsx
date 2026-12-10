/**
 * todo : find a way to load iamges server side and have them cached so we're not loading on every page load
 */

import { useState } from 'react';
import { cn } from '~/lib/utils';
import Icon from '~/primitives/icon';
import { ImageLoader } from '~/primitives/loading-states/image-loader.primitive';
import type { FeatureCard } from '../types';
import { Link } from 'react-router';

interface NavCardBaseProps extends Partial<FeatureCard> {
  variant?: 'mobile' | 'desktop';
  title: string;
  subtitle: string;
  image: string;
  callToAction?: {
    title: string;
    url: string;
  };
}

export function HeroNavCard({
  title,
  subtitle,
  callToAction = { title: 'Learn More', url: '#' },
  image,
  theme,
  variant = 'desktop',
}: NavCardBaseProps) {
  const [loaded, setLoaded] = useState(false);

  return (
    <a
      href={callToAction?.url}
      className={cn(
        'bg-white p-4 rounded-[8px] shadow-sm hover:text-ocean transition-colors max-w-[320px]',
        variant === 'mobile' && 'p-3',
      )}
    >
      <div className='relative w-[282px] h-[216px]'>
        {!loaded && (
          <div className='absolute inset-0'>
            <ImageLoader height={216} />
          </div>
        )}
        <img
          src={image}
          alt=''
          className={`size-full object-cover rounded-[8px] ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
          onLoad={() => setLoaded(true)}
        />
      </div>
      <div className='flex flex-col gap-0.5 mt-[18px] max-w-[267px]'>
        <h3 className='text-lg leading-[1.4] font-extrabold text-neutral-darker'>
          {title}
        </h3>
        {/* min-h keeps two subtitle lines so the CTA sits at the same height */}
        <p className='font-medium text-xs leading-[18px] min-h-9 text-neutral-default'>
          {subtitle}
        </p>
      </div>
      <div
        className={cn(
          'mt-[17px] text-sm font-semibold flex w-full items-center justify-between transition-colors duration-300',
          theme === 'christmas'
            ? 'text-[#9d1f15] hover:text-[#7a1810]'
            : 'text-ocean hover:text-navy',
        )}
      >
        <span>{callToAction?.title}</span>
        <Icon name='arrowRight' size={20} />
      </div>
    </a>
  );
}

export function NavCard({
  title,
  subtitle,
  callToAction = { title: 'Learn More', url: '#' },
  image,
}: NavCardBaseProps) {
  const [loaded, setLoaded] = useState(false);
  return (
    <Link
      to={callToAction?.url}
      prefetch='intent'
      className='bg-white p-2 rounded-lg shadow-medium text-text-secondary w-full grid grid-cols-5 gap-4 hover:shadow-lg transition-all duration-300 group/nav-card max-w-[420px]'
    >
      <div className='col-span-2 relative pb-9/16 overflow-hidden rounded-lg'>
        {!loaded && <ImageLoader height={90} />}
        <img
          src={image}
          alt={title}
          className={`absolute inset-0 w-full h-full object-cover rounded-lg transition-transform duration-300 ${
            loaded ? 'opacity-100' : 'opacity-0'
          } group-hover/nav-card:scale-110`}
          onLoad={() => setLoaded(true)}
        />
      </div>
      <div className='col-span-3 flex flex-col justify-between h-24'>
        <div>
          <h5 className='font-medium text-text-secondary text-xs mt-2 uppercase group-hover/nav-card:text-ocean transition-colors'>
            {subtitle}
          </h5>
          <h3 className='font-semibold text-text-primary line-clamp-2 leading-tight group-hover/nav-card:text-ocean transition-colors'>
            {title}
          </h3>
        </div>
        <div className='font-semibold flex text-sm w-full justify-between group-hover/nav-card:text-ocean transition-colors'>
          <span>{callToAction?.title}</span>
          <Icon name='arrowRight' />
        </div>
      </div>
    </Link>
  );
}
