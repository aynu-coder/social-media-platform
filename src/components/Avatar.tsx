import React, { useState } from 'react';
import { Shield } from 'lucide-react';
import { safeExternalHref } from '../lib/api';

interface AvatarProps {
  src?: string | null;
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  isAnonymous?: boolean;
  hasStoryRing?: boolean;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-14 h-14 text-base',
  xl: 'w-20 h-20 text-xl',
};

export const Avatar: React.FC<AvatarProps> = ({
  src,
  name,
  size = 'md',
  isAnonymous = false,
  hasStoryRing = false,
}) => {
  const [failed, setFailed] = useState(false);
  const safeSrc = safeExternalHref(src);

  const renderInner = () => {
    if (isAnonymous) {
      return (
        <div
          className={`${SIZE_CLASSES[size]} rounded-full bg-theme-muted border border-theme flex items-center justify-center shrink-0 text-[#2E6F5E]`}
          aria-label="Anonymous member avatar"
        >
          <Shield className="w-4 h-4" />
        </div>
      );
    }

    if (safeSrc && !failed) {
      return (
        <img
          src={safeSrc}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={`${SIZE_CLASSES[size]} rounded-full object-cover border-2 border-white shrink-0 bg-theme-muted`}
        />
      );
    }

    const initials =
      name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase())
        .join('') || 'HC';

    return (
      <div
        className={`${SIZE_CLASSES[size]} rounded-full bg-theme-muted border-2 border-white flex items-center justify-center shrink-0 font-semibold text-theme-primary`}
        aria-label={name}
      >
        {initials}
      </div>
    );
  };

  if (hasStoryRing && !isAnonymous) {
    return <div className="story-ring inline-flex shrink-0">{renderInner()}</div>;
  }

  return renderInner();
};
