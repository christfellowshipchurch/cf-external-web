import { useState } from 'react';
import { useActionData, useLoaderData } from 'react-router';

import { TalkToTeamForm } from './components/talk-to-team-form.component';
import { TalkToTeamSent } from './components/talk-to-team-sent.component';
import type { action } from './action';
import type { LoaderReturnType } from './loader';

export { action } from './action';
export { loader } from './loader';
export { meta } from './meta';

/** Talk to our team (CFDP-4633). The loader redirects to the finder while GROUP_FINDER_V2 is off. */
export default function TalkToOurTeamRoute() {
  const { formStartedAt, searchChips, backHref, backLabel } =
    useLoaderData<LoaderReturnType>();
  const [sentTo, setSentTo] = useState<string | null>(null);
  // A send made before the page hydrated arrives as a document POST.
  const actionData = useActionData<typeof action>();
  const contact =
    sentTo ??
    (actionData && 'success' in actionData ? actionData.contact : null);

  if (contact !== null) {
    return (
      <TalkToTeamSent
        contact={contact}
        backHref={backHref}
        backLabel={backLabel}
      />
    );
  }
  return (
    <TalkToTeamForm
      formStartedAt={formStartedAt}
      searchChips={searchChips}
      backHref={backHref}
      backLabel={backLabel}
      onSent={(contact) => {
        window.scrollTo({ top: 0 });
        setSentTo(contact);
      }}
    />
  );
}
