import type { LoaderFunction } from 'react-router';
import { fetchCampuses } from '~/lib/.server/rock-campuses';
import { readFormOptions } from '~/lib/.server/form-options';

export type GroupFinderNotifyCampus = {
  id: number;
  guid: string;
  name: string;
};

export type GroupFinderNotifyLoaderData = {
  campuses: GroupFinderNotifyCampus[];
};

export const loader: LoaderFunction = async () => {
  const campuses = await readFormOptions('campuses', () =>
    fetchCampuses<GroupFinderNotifyCampus>({ active: true }, [
      'Id',
      'Name',
      'Guid',
    ]),
  );

  return {
    campuses,
  } satisfies GroupFinderNotifyLoaderData;
};
