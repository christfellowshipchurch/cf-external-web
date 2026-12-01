import type { LoaderFunction } from 'react-router';
import { fetchCampuses } from '~/lib/.server/rock-campuses';
import { readFormOptions } from '~/lib/.server/form-options';

export type ClassInterestCampus = {
  id: number;
  guid: string;
  name: string;
};

export type ClassInterestLoaderData = {
  campuses: ClassInterestCampus[];
};

export const loader: LoaderFunction = async () => {
  const campuses = await readFormOptions('campuses', () =>
    fetchCampuses<ClassInterestCampus>({ active: true }, [
      'Id',
      'Name',
      'Guid',
    ]),
  );

  return {
    campuses,
  } satisfies ClassInterestLoaderData;
};
