import restaurantPlaceholder from './restaurant-placeholder.svg';
import { optimizeImageUrl } from '../../utils/imageUrl';

export default function RestaurantImage({
  src,
  alt,
  width = 900,
  ...props
}) {
  const imageSrc = optimizeImageUrl(src, width) || restaurantPlaceholder;

  return (
    <img
      {...props}
      src={imageSrc}
      alt={alt}
      onError={(event) => {
        event.currentTarget.onerror = null;
        event.currentTarget.src = restaurantPlaceholder;
      }}
    />
  );
}
