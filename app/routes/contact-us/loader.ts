import { LoaderFunction } from 'react-router';
import { fetchCampuses, type CampusOption } from '~/lib/.server/rock-campuses';
import { readFormOptions } from '~/lib/.server/form-options';
import { ContactUsLoaderReturnType } from './types';

export const loader: LoaderFunction = async () => {
  const campuses = await readFormOptions('campuses', () =>
    fetchCampuses<CampusOption>({ active: true }, ['Name', 'Guid']),
  );

  const data: ContactUsLoaderReturnType = {
    campuses,
    formStartedAt: Date.now(),
  };

  return <ContactUsLoaderReturnType>data;
};
