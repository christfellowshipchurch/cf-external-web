import { LoaderFunction } from 'react-router';
import { fetchCampuses, type CampusOption } from '~/lib/.server/rock-campuses';
import { readFormOptions } from '~/lib/.server/form-options';
import { BaptismSignUpLoaderReturnType } from './types';

export const loader: LoaderFunction = async () => {
  const campuses = await readFormOptions('campuses', () =>
    fetchCampuses<CampusOption>({ active: true }, ['Name', 'Guid']),
  );

  const data: BaptismSignUpLoaderReturnType = {
    campuses: campuses,
  };

  return <BaptismSignUpLoaderReturnType>data;
};
