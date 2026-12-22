import {
  getGeolocationUserMessage,
  type GeolocationErrorInfo,
} from '~/lib/browser-geolocation';
import type { GroupFinderCopy } from './group-finder-copy';

/** Why the browser gave no location, in the page's language. */
export function getGroupFinderGeolocationMessage(
  error: GeolocationErrorInfo,
  messages: GroupFinderCopy['picker']['geolocation'],
): string {
  if (!messages) return getGeolocationUserMessage(error);
  switch (error.code) {
    case error.PERMISSION_DENIED:
      return messages.denied;
    case error.POSITION_UNAVAILABLE:
      return messages.unavailable;
    case error.TIMEOUT:
      return messages.timeout;
    default:
      return messages.other;
  }
}
