import type { Photo as PhotoData } from '../lib/images';

/** A responsive photo. Decorative photos get empty alt text so screen readers skip them. */
export function Photo({
  photo,
  sizes,
  className,
  eager = false,
  decorative = false,
}: {
  photo: PhotoData;
  /** Rendered width, for picking the right file from srcset. */
  sizes: string;
  className?: string;
  /** Load straight away (photos at the top of the page). */
  eager?: boolean;
  decorative?: boolean;
}) {
  return (
    <img
      src={photo.src}
      srcSet={photo.srcSet}
      sizes={sizes}
      width={photo.width}
      height={photo.height}
      alt={decorative ? '' : photo.alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={eager ? 'high' : undefined}
      className={className}
      style={photo.position ? { objectPosition: photo.position } : undefined}
    />
  );
}
