import { createContext, useContext } from 'react';

import {
  INTEREST_MESSAGES,
  type ContactPreference,
} from '~/routes/group-single/v2/interest-form';

/**
 * Groups Finder 2.0 text in English and Spanish (CFDP-4638). `?lang=es` shows
 * the finder in Spanish; group names and descriptions stay as the leader
 * wrote them. The Spanish is a draft for Comms to approve or edit later.
 * Facet values sent to Algolia stay English; only their labels change.
 */
export type GroupFinderLang = 'en' | 'es';

/** Algolia analytics tags on Spanish finder searches. */
export const GROUP_FINDER_SPANISH_TAGS = ['lang:es'];

/** Card tag labels in English: the `language` facet stores Spanish, the card reads Español. */
const EN_TAG_LABELS: Record<string, string> = { Spanish: 'Español' };

/** Filter option and card tag labels for facet values (and popular searches). */
const ES_VALUE_LABELS: Record<string, string> = {
  // A group for
  Men: 'Hombres',
  Women: 'Mujeres',
  Anyone: 'Todos',
  Couples: 'Parejas',
  // People who are
  Single: 'Solteros',
  Engaged: 'Comprometidos',
  Married: 'Casados',
  Parents: 'Padres',
  Divorced: 'Divorciados',
  'New Believers': 'Nuevos creyentes',
  Professionals: 'Profesionales',
  'Young Adults': 'Adultos jóvenes',
  'Empty Nesters': 'Con el nido vacío',
  // Language filter
  English: 'Inglés',
  Spanish: 'Español',
  Other: 'Otro',
  // Child care (`adultsOnly`)
  False: 'Niños bienvenidos',
  True: 'Solo adultos',
  // Meeting day
  Monday: 'Lunes',
  Tuesday: 'Martes',
  Wednesday: 'Miércoles',
  Thursday: 'Jueves',
  Friday: 'Viernes',
  Saturday: 'Sábado',
  Sunday: 'Domingo',
  // How often
  Weekly: 'Semanal',
  'Bi-Weekly': 'Dos veces al mes',
  Monthly: 'Mensual',
  // Time of day
  Morning: 'Mañana',
  Afternoon: 'Tarde',
  Evening: 'Noche',
  // Interests
  'Bible Study': 'Estudio bíblico',
  Prayer: 'Oración',
  'Message Discussion': 'Conversación del mensaje',
  Marriage: 'Matrimonio',
  Parenting: 'Crianza',
  Finances: 'Finanzas',
  Friendship: 'Amistad',
  'Activity/Hobby': 'Actividad/Pasatiempo',
  'Book Club': 'Club de lectura',
  Sports: 'Deportes',
  Podcast: 'Podcast',
  'Watch Party': 'Ver juntos',
  Moms: 'Mamás',
  // Interest bands
  'Spiritual growth': 'Crecimiento espiritual',
  'Life & support': 'Vida y apoyo',
  'Community & fun': 'Comunidad y diversión',
};

/** A group's own language on its card: "En español" (Figma 3672-7088). */
const ES_TAG_LABELS: Record<string, string> = {
  ...ES_VALUE_LABELS,
  English: 'En inglés',
  Spanish: 'En español',
  Other: 'Otro idioma',
};

const ES_DAY_PLURALS: Record<string, string> = {
  Saturday: 'Sábados',
  Sunday: 'Domingos',
};

const en = {
  lang: 'en' as GroupFinderLang,
  /**
   * Label for a filter option. English keeps the option's own label, such as
   * "Parent" for the `Parents` value.
   */
  optionLabel: (option: { value: string; label: string; labelEs?: string }) =>
    option.label,
  /** One-letter meeting day button: M T W T F S S. */
  dayInitial: (day: string) => day[0],
  /** Label for a facet value on a card tag. */
  tagLabel: (value: string) => EN_TAG_LABELS[value] ?? value,
  /** A facet value as a word in a sentence or detail page tile: "Spanish". */
  valueLabel: (value: string) => value,
  header: {
    title: 'Groups',
    subtitle: 'Find people to do life with, near you or online.',
    back: 'Back',
    searchGroups: 'Search groups',
    filters: 'Filters',
    filtersApplied: (count: number) => `Filters, ${count} applied`,
    languageSwitch: 'Language',
  },
  searchField: {
    placeholderHero: 'Search groups, leaders, or topics',
    placeholder: 'Search groups or leaders',
    current: (query: string) => `Search groups: ${query}`,
    clear: 'Clear search',
  },
  filtersBar: {
    hint: 'Day, place, people, interests',
    clearAll: 'Clear all',
    remove: (label: string) => `Remove ${label}`,
  },
  searchScreen: {
    cancel: 'Cancel',
    recent: 'Recent',
    removeRecent: (item: string) => `Remove ${item} from recent searches`,
    popular: 'Popular searches',
    hint: 'Search by group name, leader, topic, or neighborhood.',
  },
  results: {
    groupCount: (count: number) =>
      `${count.toLocaleString()} ${count === 1 ? 'group' : 'groups'}`,
    exactMatches: (count: number) =>
      `${count.toLocaleString()} ${count === 1 ? 'matches' : 'match'} everything you picked`,
    noExactMatches: 'none match everything you picked',
    whatAreGroups: 'What are groups?',
    spanishFirst: 'Showing Spanish groups first',
    showMore: 'Show more groups',
    showing: (shown: number, total: number) =>
      `Showing ${shown.toLocaleString()} of ${total.toLocaleString()}`,
    closestMatch: 'Closest match',
    closestMatchBody:
      'No group has everything you picked yet. These are the closest ones.',
    adjustFilters: 'Adjust filters',
    loading: 'Loading groups',
    loadingMore: 'Loading more groups',
    remindMe: 'Remind me',
    moreAtLaunch: 'More groups available at our next launch.',
    moreAtLaunchShort: 'More available at our next groups launch.',
  },
  noResults: {
    forQuery: (query: string) => `No groups match “${query}”`,
    forFilters: 'No groups match your filters',
    checkSpelling:
      'Check the spelling, or try a topic like Sports, Friendship, or Bible Study.',
    tryAnother: 'Try another word, or adjust your filters.',
    letUsHelp: 'We can help you look',
    letUsHelpBody:
      'Tell us what you’re hoping for and a real person will follow up.',
    team: 'Our groups team',
    replies: 'Usually replies within a day',
    talkToTeam: 'Talk to our team',
    talkToTeamBody:
      'Tell us what you’re hoping for. A real person will reach out and help.',
    notFinding: 'Not finding the right fit?',
  },
  loadError: {
    title: 'We couldn’t load groups',
    body: 'Check your connection and try again. Your filters are saved.',
    retry: 'Try again',
    talkToTeam: 'Or talk to our groups team',
  },
  correction: {
    showingFor: 'Showing results for',
    searchInsteadFor: 'Search instead for',
  },
  card: {
    online: 'Online · meets by video',
    milesAway: (miles: number) => `${miles} mi away`,
    /** "Tuesday" -> "Tuesdays". */
    days: (day: string) => `${day}s`,
    /** Joins a day and a clock time: "Tuesdays at 6 PM". */
    at: (_time: string) => ' at ',
    matchesFilter: 'Matches your filter: ',
    missesFilter: 'Does not match your filter: ',
    matchesSearch: 'Matches your search: ',
    ledBy: (name: string) => `Led by ${name}`,
    topic: (topics: string) => `Topic: ${topics}`,
    newGroup: 'New group',
    justStarting: 'just getting started',
    sizes: {
      'under-8': 'Under 8 members',
      '8-12': '8–12 members',
      '13-20': '13–20 members',
      '20-plus': '20+ members',
    },
  },
  filtersPanel: {
    close: 'Close filters',
    title: 'Group filters',
    applied: (count: number) =>
      `${count} ${count === 1 ? 'filter' : 'filters'} applied`,
    whereItMeets: 'Where it meets',
    whoIsInTheGroup: 'Who’s in the group',
    whoSubtitle: 'Start with your church community.',
    groupFor: 'A group for',
    peopleWhoAre: 'I want to meet people who are',
    language: 'Language',
    yourAge: 'Your age',
    ageHint: 'Optional. Groups list an age range.',
    agePlaceholder: 'Age',
    childCare: 'Child care',
    schedule: 'Schedule',
    scheduleSubtitle: 'Day, rhythm, and time of day.',
    meetingDay: 'Meeting day',
    howOften: 'How often',
    timeOfDay: 'Time of day',
    interests: 'Interests',
    interestsSubtitle: 'What you’d like to do together.',
    showGroups: 'Show groups',
    showGroupCount: (count: number) =>
      `Show ${count.toLocaleString()} ${count === 1 ? 'group' : 'groups'}`,
    seeClosestMatch: 'See closest match',
  },
  chips: {
    onlineOnly: 'Online only',
    yourLocation: 'your location',
    anyDistance: (place: string) => `Any distance from ${place}`,
    within: (radius: number, place: string) =>
      `Within ${radius} mi of ${place}`,
    onlyCampus: (campus: string) => `Only ${campus}`,
    age: (age: string) => `Age ${age}`,
  },
  campus: {
    yourCampus: 'Your campus',
    choose: 'Choose your campus',
    onlyThisCampus: 'Only groups from this campus',
    differs: 'A group’s campus can differ from where it meets.',
    search: 'Search campuses',
    online: 'Meets by video · any location',
    noMatch: (search: string) => `No campus matches “${search}”.`,
    clear: 'Clear campus',
  },
  distance: {
    groupsWithin: 'Groups within',
    of: 'of',
    yourLocation: 'Your location',
    removeStartingPoint: 'Remove starting point',
    addLocation: 'Add your location',
    saveFailed: 'We couldn’t update your starting point. Try again.',
    saving: 'Saving your starting point',
    distance: 'Distance',
    addToLimit: 'Add your location to limit groups by distance.',
  },
  /** First-visit location pop-up. */
  locationPrompt: {
    title: 'See groups closest to you',
    body: 'Share your location and we’ll show how far each group is from you. You can also pick a city instead.',
    finding: 'Finding you…',
    chooseCity: 'Choose a city',
    blockedTitle: 'Location is off',
    blockedBody:
      'Your browser is blocking location for this site. You can still choose a starting point.',
    turnOn:
      'To turn it on: click the icon to the left of the web address, find Location, and choose Allow. Then reload the page.',
    chooseStartingPoint: 'Choose a starting point',
  },
  picker: {
    title: 'Starting point',
    close: 'Close',
    placeholder: 'City or ZIP code',
    searchLabel: 'Search for a city or ZIP code',
    useCurrentLocation: 'Use my current location',
    usesDeviceLocation: 'Uses your device’s location',
    currentLocation: 'Your current location',
    zipCode: (zip: string) => `ZIP code ${zip}`,
    searchZip: 'Search this ZIP code',
    selected: 'Selected starting point',
    finding: 'Finding that place…',
    tipZip: 'Tip: you can also type a ZIP code.',
    typeZip: 'Type a 5-digit ZIP code, or use your current location.',
    pinOnMap: 'Pin on the map',
    radiusHint: (miles: number) =>
      `Drag the map to fine-tune. The shaded area is about ${miles} miles around you.`,
    dragHint: 'Drag the map to fine-tune your starting point.',
    mapLoading: 'Loading map…',
    mapUnavailable:
      'The map isn’t available right now. You can still search for a city or ZIP code.',
    set: 'Set starting point',
    backToSearch: 'Back to search',
    useMyLocation: 'Use my location',
    pick: 'Pick a starting point',
    placeNotFound: 'We couldn’t find that place. Try another city or ZIP code.',
    zipNotFound: 'We couldn’t find that ZIP code. Check it and try again.',
    pickFromList: 'Pick a city from the list, or type a 5-digit ZIP code.',
    suggestionZip: 'ZIP code',
    suggestionCity: 'City',
    /** Null keeps the shared English geolocation messages. */
    geolocation: null as null | {
      denied: string;
      unavailable: string;
      timeout: string;
      other: string;
    },
  },
  /**
   * Group detail page (CFDP-4667). The I'm interested form and its sent page
   * are `interest` and `interestSent`. `leaders` is "Nina & Jo", or '' when
   * the group lists none.
   */
  detail: {
    /** Next meeting date: "Tuesday, Dec 8". */
    dateLocale: 'en-US',
    backToResults: 'Back to results',
    share: 'Share',
    linkCopied: 'Link copied',
    /** Label over the link when the browser blocks copying. */
    copyLink: 'Copy this link',
    online: 'Online',
    onlineVideoCall: 'Online · video call',
    ledBy: 'Led by ',
    oneOfTheFirst: 'You’d be one of the first',
    nextMeetingOn: (date: string) => `Next meeting ${date}. `,
    getInAtStart: 'Get in at the start, when everyone’s new.',
    whereAndWho: (online: boolean) =>
      `${online ? 'How' : 'Where'} you’ll meet & who you’ll belong to`,
    whereYoullMeet: 'Where you’ll meet',
    near: (city: string) => `Near ${city}`,
    atCampus: (campus: string) => `At ${campus}`,
    locationAfterConnect: 'Location shared after you connect',
    aboutFromYou: (miles: number) => `About ${miles} mi from you`,
    /** The `place` the group meets decides the first sentence. */
    privacyNote: (
      leaders: string,
      count: number,
      place: 'online' | 'home' | 'public' | 'other',
    ) => {
      const who = leaders || 'The leaders';
      const verb = count === 1 ? 'shares' : 'share';
      if (place === 'online') {
        return `${who} ${verb} the video link once you connect.`;
      }
      const where =
        place === 'home'
          ? 'Meets at a home. '
          : place === 'public'
            ? 'Meets at a public place. '
            : '';
      return `${where}${who} ${verb} the address once you connect.`;
    },
    meetsByVideo: 'Meets by video call',
    joinFromAnywhere: 'Join from anywhere. Camera on or off, your call.',
    noDriveNeeded: 'No drive needed',
    /** In-person group with no meeting location (CFDP-4671). */
    meetsInPerson: 'Meets in person',
    leadersShareWhere: (leaders: string, count: number) =>
      leaders
        ? `${leaders} ${count === 1 ? 'shares' : 'share'} where they meet once you connect.`
        : 'The leaders share where they meet once you connect.',
    partOfCommunityAt: 'Part of the community at',
    whoYoullBelongTo: 'Who you’ll belong to',
    onlineCommunity: 'Our online church community, for people anywhere',
    campusShort: 'Where this group worships and serves together',
    campusLong: (wherever: boolean) =>
      `The church community this group is part of. It’s where you’ll worship and serve together${wherever ? ', wherever the group meets.' : '.'}`,
    aboutThisCampus: 'About this campus',
    atAGlance: 'At a glance',
    glance: {
      when: 'When',
      who: 'Who',
      kids: 'Kids',
      language: 'Language',
      adultsOnly: 'Adults only',
      kidsWelcome: 'Welcome',
      ages: (min: string, max: string) => `Ages ${min}–${max}`,
      frequency: {
        Weekly: 'every week',
        'Bi-Weekly': 'every other week',
        Monthly: 'once a month',
        Daily: 'every day',
        Once: 'one time',
      } as Record<string, string>,
    },
    meetYourLeaders: (count: number): string =>
      count === 1 ? 'Meet your leader' : 'Meet your leaders',
    whatToExpect: 'What to expect',
    yourFirstTime: 'Your first time',
    firstTime: [
      {
        title: 'Come as you are',
        body: 'Casual clothes, no prep needed. Just bring yourself.',
      },
      {
        title: 'We’ll save you a seat',
        body: 'Quick introductions, then we dive in. Nobody puts you on the spot.',
      },
      {
        title: 'No pressure',
        body: 'Try it a couple of times before deciding if it’s your group.',
      },
    ],
    questions: 'Questions',
    /** Null keeps the shared English FAQ (`faqData`). */
    faq: null as null | { question: string; answer: string }[],
    nextMeeting: 'Next meeting',
    /** Under the next meeting's date; '' when there is nothing to say. */
    repeats: (day: string, frequency: string): string => {
      switch (frequency) {
        case 'Weekly':
          return `Then every ${day}`;
        case 'Bi-Weekly':
          return `Then every other ${day}`;
        case 'Monthly':
          return 'Then once a month';
        case 'Daily':
          return 'Then every day';
        default:
          return '';
      }
    },
    when: 'When',
    videoLinkAfterConnect: 'Video link after you connect',
    aboutAway: (miles: number) => `About ${miles} mi away`,
    addressAfterConnect: 'address after you connect',
    campusBelongsTo: 'The church community this group belongs to',
    noSignInNeeded: (leaders: string, _count: number) =>
      `No sign-in needed. ${leaders || 'The leaders'} will reach out to you.`,
    questionsFirst: 'Questions first?',
    talkToGroupsTeam: 'Talk to our groups team',
    youMightAlsoLike: 'You might also like',
    notFound: {
      title: 'Group Not Found',
      // Straight quotes: the flag-off page shares this text.
      body: "We couldn't find the group you're looking for. It may have been removed or renamed.",
      browse: 'Browse All Groups',
    },
  },
  /**
   * The I'm interested form (CFDP-4660). Only what people read changes; the
   * fields and values sent to Rock are the same in both languages. `leaders`
   * is "Nina & Jo", or '' when the group lists none; `count` is how many.
   */
  interest: {
    open: 'I’m interested',
    title: (leaders: string, _count: number) =>
      `Let ${leaders || 'the leaders'} know you’re interested`,
    close: 'Close',
    intro: (online: boolean, _count: number) =>
      `They’ll reach out to say hi, answer questions, and share ${online ? 'how to join' : 'where they meet'}.`,
    errorSummary: (count: number) =>
      `Fix ${count} ${count === 1 ? 'thing' : 'things'} before sending`,
    errorSummaryBody: 'We’ll keep everything else you typed.',
    firstName: 'First name',
    lastName: 'Last name',
    phone: 'Phone',
    email: 'Email',
    emailPlaceholder: 'name@email.com',
    contactLegend: 'How should they reach you?',
    // Labels only; Rock still gets `Text` or `Email` (CFDP-4691).
    contactOptions: { Text: 'Call or text', Email: 'Email' },
    campus: 'Your home campus',
    campusHint: 'The Christ Fellowship campus you usually attend.',
    campusPlaceholder: 'Choose your campus',
    noCampus: 'I don’t have one yet',
    otherCampus: (campus: string) =>
      `This group is part of ${campus}. You can still join it.`,
    note: 'Anything you’d like them to know?',
    optional: 'Optional',
    privacy: (leaders: string) =>
      leaders
        ? `Only ${leaders} and our church staff see this.`
        : 'Only your group leaders and our church staff see this.',
    sendFailed: 'We couldn’t send that just now. Please try again in a moment.',
    sending: 'Sending…',
    send: (leaders: string) => (leaders ? `Send to ${leaders}` : 'Send'),
    errors: INTEREST_MESSAGES,
  },
  /** The "You're all set!" page after I'm interested (CFDP-4660). */
  interestSent: {
    back: (title: string) => `Back to ${title}`,
    allSet: 'You’re all set!',
    reachOut: (
      leaders: string,
      _count: number,
      via: ContactPreference,
      contact: string,
    ) =>
      `${leaders || 'Your group leaders'} will ${via === 'Text' ? 'text' : 'email'} you at ${contact}, usually within a few days. We’ve emailed you a confirmation.`,
    whatHappensNext: 'What happens next',
    sayHi: (_count: number) => 'They’ll say hi and answer any questions.',
    shareWhere: (online: boolean, _count: number) =>
      `Once you connect, they’ll share the ${online ? 'video link' : 'address'}.`,
    /** `schedule` is the card's: "Tuesdays at 6 PM", or ''. */
    showUp: (schedule: string) =>
      schedule
        ? `Show up ${schedule.replace(/^(\w+day)s\b/, '$1')}. We’ll save you a seat.`
        : 'Show up to the next meeting. We’ll save you a seat.',
    haventHeard: 'Haven’t heard back in 3 days?',
    teamWillHelp: 'Our groups team will help you connect.',
    contact: 'Contact',
    backToGroups: 'Back to groups',
    share: 'Share this group',
  },
};

export type GroupFinderCopy = typeof en;

const es: GroupFinderCopy = {
  lang: 'es',
  optionLabel: (option) =>
    option.labelEs || (ES_VALUE_LABELS[option.value] ?? option.label),
  // L M X J V S D: X for miércoles, so it differs from martes.
  dayInitial: (day) =>
    day === 'Wednesday' ? 'X' : (ES_VALUE_LABELS[day] ?? day)[0],
  tagLabel: (value) => ES_TAG_LABELS[value] ?? value,
  valueLabel: (value) => ES_VALUE_LABELS[value] ?? value,
  header: {
    title: 'Grupos',
    subtitle:
      'Encuentra personas con quienes compartir la vida, cerca de ti o en línea.',
    back: 'Atrás',
    searchGroups: 'Buscar grupos',
    filters: 'Filtros',
    filtersApplied: (count) =>
      `Filtros, ${count} ${count === 1 ? 'aplicado' : 'aplicados'}`,
    languageSwitch: 'Idioma',
  },
  searchField: {
    placeholderHero: 'Busca grupos, líderes o temas',
    placeholder: 'Busca grupos o líderes',
    current: (query) => `Buscar grupos: ${query}`,
    clear: 'Borrar búsqueda',
  },
  filtersBar: {
    hint: 'Día, lugar, personas, intereses',
    clearAll: 'Borrar todo',
    remove: (label) => `Quitar ${label}`,
  },
  searchScreen: {
    cancel: 'Cancelar',
    recent: 'Recientes',
    removeRecent: (item) => `Quitar ${item} de las búsquedas recientes`,
    popular: 'Búsquedas populares',
    hint: 'Busca por nombre del grupo, líder, tema o vecindario.',
  },
  results: {
    groupCount: (count) =>
      `${count.toLocaleString()} ${count === 1 ? 'grupo' : 'grupos'}`,
    exactMatches: (count) =>
      `${count.toLocaleString()} ${count === 1 ? 'cumple' : 'cumplen'} con todo lo que elegiste`,
    noExactMatches: 'ninguno cumple con todo lo que elegiste',
    whatAreGroups: '¿Qué son los grupos?',
    spanishFirst: 'Mostrando primero los grupos en español',
    showMore: 'Ver más grupos',
    showing: (shown, total) =>
      `Mostrando ${shown.toLocaleString()} de ${total.toLocaleString()}`,
    closestMatch: 'Lo más parecido',
    closestMatchBody:
      'Todavía ningún grupo tiene todo lo que elegiste. Estos son los más parecidos.',
    adjustFilters: 'Ajustar filtros',
    loading: 'Cargando grupos',
    loadingMore: 'Cargando más grupos',
    remindMe: 'Recuérdame',
    moreAtLaunch: 'Habrá más grupos en nuestro próximo lanzamiento.',
    moreAtLaunchShort: 'Habrá más en nuestro próximo lanzamiento de grupos.',
  },
  noResults: {
    forQuery: (query) => `Ningún grupo coincide con “${query}”`,
    forFilters: 'Ningún grupo coincide con tus filtros',
    checkSpelling:
      'Revisa la ortografía o prueba un tema como Deportes, Amistad o Estudio bíblico.',
    tryAnother: 'Prueba otra palabra o ajusta tus filtros.',
    letUsHelp: 'Te ayudamos a buscar',
    letUsHelpBody:
      'Cuéntanos qué esperas encontrar y una persona real te dará seguimiento.',
    team: 'Nuestro equipo de grupos',
    replies: 'Suele responder en un día',
    talkToTeam: 'Habla con nuestro equipo',
    talkToTeamBody:
      'Cuéntanos qué estás buscando. Una persona real se comunicará contigo para ayudarte.',
    notFinding: '¿No encuentras el grupo ideal?',
  },
  loadError: {
    title: 'No pudimos cargar los grupos',
    body: 'Revisa tu conexión e inténtalo de nuevo. Tus filtros están guardados.',
    retry: 'Intentar de nuevo',
    talkToTeam: 'O habla con nuestro equipo de grupos',
  },
  correction: {
    showingFor: 'Mostrando resultados para',
    searchInsteadFor: 'Buscar exactamente',
  },
  card: {
    online: 'En línea · por video',
    milesAway: (miles) => `a ${miles} mi`,
    days: (day) => ES_DAY_PLURALS[day] ?? ES_VALUE_LABELS[day] ?? day,
    // "a la 1 PM", but "a las 7 PM".
    at: (time) => (/^1(?:\D|$)/.test(time) ? ' a la ' : ' a las '),
    matchesFilter: 'Coincide con tu filtro: ',
    missesFilter: 'No coincide con tu filtro: ',
    matchesSearch: 'Coincide con tu búsqueda: ',
    ledBy: (name) => `Dirigido por ${name}`,
    topic: (topics) => `Tema: ${topics}`,
    newGroup: 'Grupo nuevo',
    justStarting: 'recién comenzando',
    sizes: {
      'under-8': 'Menos de 8 miembros',
      '8-12': '8–12 miembros',
      '13-20': '13–20 miembros',
      '20-plus': 'Más de 20 miembros',
    },
  },
  filtersPanel: {
    close: 'Cerrar filtros',
    title: 'Filtros de grupos',
    applied: (count) =>
      `${count} ${count === 1 ? 'filtro aplicado' : 'filtros aplicados'}`,
    whereItMeets: 'Dónde se reúne',
    whoIsInTheGroup: 'Quiénes están en el grupo',
    whoSubtitle: 'Empieza con tu comunidad de iglesia.',
    groupFor: 'Un grupo para',
    peopleWhoAre: 'Quiero conocer personas que sean',
    language: 'Idioma',
    yourAge: 'Tu edad',
    ageHint: 'Opcional. Los grupos indican un rango de edad.',
    agePlaceholder: 'Edad',
    childCare: 'Cuidado de niños',
    schedule: 'Horario',
    scheduleSubtitle: 'Día, frecuencia y hora del día.',
    meetingDay: 'Día de reunión',
    howOften: 'Con qué frecuencia',
    timeOfDay: 'Hora del día',
    interests: 'Intereses',
    interestsSubtitle: 'Lo que te gustaría hacer juntos.',
    showGroups: 'Ver grupos',
    showGroupCount: (count) =>
      `Ver ${count.toLocaleString()} ${count === 1 ? 'grupo' : 'grupos'}`,
    seeClosestMatch: 'Ver lo más parecido',
  },
  chips: {
    onlineOnly: 'Solo en línea',
    yourLocation: 'tu ubicación',
    anyDistance: (place) => `A cualquier distancia de ${place}`,
    within: (radius, place) => `A menos de ${radius} mi de ${place}`,
    onlyCampus: (campus) => `Solo ${campus}`,
    age: (age) => `Edad ${age}`,
  },
  campus: {
    yourCampus: 'Tu campus',
    choose: 'Elige tu campus',
    onlyThisCampus: 'Solo grupos de este campus',
    differs:
      'El campus de un grupo puede ser distinto al lugar donde se reúne.',
    search: 'Buscar campus',
    online: 'Por video · desde cualquier lugar',
    noMatch: (search) => `Ningún campus coincide con “${search}”.`,
    clear: 'Quitar campus',
  },
  distance: {
    groupsWithin: 'Grupos a menos de',
    of: 'de',
    yourLocation: 'Tu ubicación',
    removeStartingPoint: 'Quitar punto de partida',
    addLocation: 'Agrega tu ubicación',
    saveFailed:
      'No pudimos actualizar tu punto de partida. Inténtalo de nuevo.',
    saving: 'Guardando tu punto de partida',
    distance: 'Distancia',
    addToLimit: 'Agrega tu ubicación para limitar los grupos por distancia.',
  },
  locationPrompt: {
    title: 'Encuentra los grupos más cercanos',
    body: 'Comparte tu ubicación y te mostraremos a qué distancia está cada grupo. También puedes elegir una ciudad.',
    finding: 'Buscando tu ubicación…',
    chooseCity: 'Elegir una ciudad',
    blockedTitle: 'La ubicación está desactivada',
    blockedBody:
      'Tu navegador está bloqueando la ubicación para este sitio. Aún puedes elegir un punto de partida.',
    turnOn:
      'Para activarla: haz clic en el ícono a la izquierda de la dirección web, busca Ubicación y elige Permitir. Luego recarga la página.',
    chooseStartingPoint: 'Elegir un punto de partida',
  },
  picker: {
    title: 'Punto de partida',
    close: 'Cerrar',
    placeholder: 'Ciudad o código postal',
    searchLabel: 'Busca una ciudad o código postal',
    useCurrentLocation: 'Usar mi ubicación actual',
    usesDeviceLocation: 'Usa la ubicación de tu dispositivo',
    currentLocation: 'Tu ubicación actual',
    zipCode: (zip) => `Código postal ${zip}`,
    searchZip: 'Buscar este código postal',
    selected: 'Punto de partida elegido',
    finding: 'Buscando ese lugar…',
    tipZip: 'Consejo: también puedes escribir un código postal.',
    typeZip: 'Escribe un código postal de 5 dígitos o usa tu ubicación actual.',
    pinOnMap: 'Punto en el mapa',
    radiusHint: (miles) =>
      `Mueve el mapa para ajustar. El área sombreada cubre unas ${miles} millas a tu alrededor.`,
    dragHint: 'Mueve el mapa para ajustar tu punto de partida.',
    mapLoading: 'Cargando el mapa…',
    mapUnavailable:
      'El mapa no está disponible ahora. Aún puedes buscar una ciudad o código postal.',
    set: 'Fijar punto de partida',
    backToSearch: 'Volver a la búsqueda',
    useMyLocation: 'Usar mi ubicación',
    pick: 'Elige un punto de partida',
    placeNotFound:
      'No encontramos ese lugar. Prueba otra ciudad o código postal.',
    zipNotFound:
      'No encontramos ese código postal. Revísalo e inténtalo de nuevo.',
    pickFromList:
      'Elige una ciudad de la lista o escribe un código postal de 5 dígitos.',
    suggestionZip: 'Código postal',
    suggestionCity: 'Ciudad',
    geolocation: {
      denied:
        'No se permitió el acceso a tu ubicación. Actívalo en Configuración e inténtalo de nuevo.',
      unavailable: 'No pudimos determinar tu ubicación.',
      timeout:
        'Se agotó el tiempo para encontrar tu ubicación. Inténtalo de nuevo.',
      other: 'No pudimos obtener tu ubicación.',
    },
  },
  detail: {
    // "martes, 8 de dic"
    dateLocale: 'es-US',
    backToResults: 'Volver a los resultados',
    share: 'Compartir',
    linkCopied: 'Enlace copiado',
    copyLink: 'Copia este enlace',
    online: 'En línea',
    onlineVideoCall: 'En línea · videollamada',
    ledBy: 'Dirigido por ',
    oneOfTheFirst: 'Serías uno de los primeros',
    nextMeetingOn: (date) => `Próxima reunión: ${date}. `,
    getInAtStart: 'Únete desde el principio, cuando todos son nuevos.',
    whereAndWho: (online) =>
      `${online ? 'Cómo' : 'Dónde'} se reúnen y a qué comunidad pertenecerás`,
    whereYoullMeet: 'Dónde se reúnen',
    near: (city) => `Cerca de ${city}`,
    atCampus: (campus) => `En ${campus}`,
    locationAfterConnect: 'La ubicación se comparte cuando te conectes',
    aboutFromYou: (miles) => `A unas ${miles} mi de ti`,
    privacyNote: (leaders, count, place) => {
      const who = leaders || 'Los líderes';
      const verb = count === 1 ? 'comparte' : 'comparten';
      if (place === 'online') {
        return `${who} ${verb} el enlace de la videollamada cuando te conectes.`;
      }
      const where =
        place === 'home'
          ? 'Se reúne en una casa. '
          : place === 'public'
            ? 'Se reúne en un lugar público. '
            : '';
      return `${where}${who} ${verb} la dirección cuando te conectes.`;
    },
    meetsByVideo: 'Se reúne por videollamada',
    joinFromAnywhere:
      'Únete desde cualquier lugar. Con la cámara encendida o apagada, tú decides.',
    noDriveNeeded: 'Sin necesidad de manejar',
    meetsInPerson: 'Se reúne en persona',
    leadersShareWhere: (leaders, count) =>
      leaders
        ? `${leaders} ${count === 1 ? 'comparte' : 'comparten'} dónde se reúnen cuando te conectes.`
        : 'Los líderes comparten dónde se reúnen cuando te conectes.',
    partOfCommunityAt: 'Parte de la comunidad de',
    whoYoullBelongTo: 'A qué comunidad pertenecerás',
    onlineCommunity:
      'Nuestra comunidad de iglesia en línea, para personas en cualquier lugar',
    campusShort: 'Donde este grupo adora y sirve en comunidad',
    campusLong: (wherever) =>
      `La comunidad de iglesia de la que este grupo es parte. Es donde adorarás y servirás junto a otros${wherever ? ', dondequiera que se reúna el grupo.' : '.'}`,
    aboutThisCampus: 'Sobre este campus',
    atAGlance: 'De un vistazo',
    glance: {
      when: 'Cuándo',
      who: 'Quiénes',
      kids: 'Niños',
      language: 'Idioma',
      adultsOnly: 'Solo adultos',
      kidsWelcome: 'Bienvenidos',
      ages: (min, max) => `Edades ${min}–${max}`,
      frequency: {
        Weekly: 'cada semana',
        'Bi-Weekly': 'cada dos semanas',
        Monthly: 'una vez al mes',
        Daily: 'todos los días',
        Once: 'una sola vez',
      },
    },
    meetYourLeaders: (count) =>
      count === 1 ? 'Conoce a tu líder' : 'Conoce a tus líderes',
    whatToExpect: 'Qué esperar',
    yourFirstTime: 'Tu primera vez',
    firstTime: [
      {
        title: 'Ven como eres',
        body: 'Ropa casual y sin preparación. Solo ven.',
      },
      {
        title: 'Te guardamos un lugar',
        body: 'Nos presentamos rápido y empezamos. Nadie te pondrá en aprietos.',
      },
      {
        title: 'Sin presión',
        body: 'Ven un par de veces antes de decidir si es tu grupo.',
      },
    ],
    questions: 'Preguntas',
    faq: [
      {
        question: '¿Qué son los grupos pequeños?',
        answer:
          'Los grupos pequeños son reuniones de tres o más personas que se juntan con regularidad para hablar de la vida, reflexionar sobre el mensaje del fin de semana y crecer juntos en la fe. No hay una fórmula fija: es un círculo de amigos comprometidos a acompañarse en los altibajos de la vida. Creemos que Dios nos diseñó para encontrar libertad y sanidad a través de las relaciones, y los grupos pequeños son una de las mejores maneras de vivirlo.',
      },
      {
        question: '¿Dónde se reúnen los grupos pequeños?',
        answer:
          'La mayoría de los grupos se reúnen en casas, parques, restaurantes o en línea, por lo general según dónde vive el líder y a menudo cerca de un campus de la iglesia.',
      },
      {
        question: '¿Qué tipos de grupos pequeños hay?',
        answer:
          'Ofrecemos grupos de estudio bíblico, de actividades y sociales para hombres, mujeres y matrimonios. Hay grupos para todas las etapas de la vida, con opciones en la mañana y en la noche.',
      },
    ],
    nextMeeting: 'Próxima reunión',
    repeats: (day, frequency) => {
      switch (frequency) {
        case 'Weekly':
          return `Luego, todos los ${(ES_DAY_PLURALS[day] ?? ES_VALUE_LABELS[day] ?? day).toLowerCase()}`;
        case 'Bi-Weekly':
          return 'Luego, cada dos semanas';
        case 'Monthly':
          return 'Luego, una vez al mes';
        case 'Daily':
          return 'Luego, todos los días';
        default:
          return '';
      }
    },
    when: 'Cuándo',
    videoLinkAfterConnect: 'Enlace de video cuando te conectes',
    aboutAway: (miles) => `A unas ${miles} mi`,
    addressAfterConnect: 'dirección cuando te conectes',
    campusBelongsTo: 'La comunidad de iglesia a la que pertenece este grupo',
    noSignInNeeded: (leaders, count) =>
      leaders
        ? `No necesitas iniciar sesión. ${leaders} se ${count === 1 ? 'comunicará' : 'comunicarán'} contigo.`
        : 'No necesitas iniciar sesión. Los líderes se comunicarán contigo.',
    questionsFirst: '¿Tienes preguntas primero?',
    talkToGroupsTeam: 'Habla con nuestro equipo de grupos',
    youMightAlsoLike: 'También te puede interesar',
    notFound: {
      title: 'No encontramos el grupo',
      body: 'No pudimos encontrar el grupo que buscas. Es posible que lo hayan quitado o cambiado de nombre.',
      browse: 'Ver todos los grupos',
    },
  },
  interest: {
    open: 'Me interesa',
    title: (leaders, count) =>
      leaders
        ? `${count === 1 ? 'Avísale' : 'Avísales'} a ${leaders} que te interesa`
        : 'Avísales a los líderes que te interesa',
    close: 'Cerrar',
    intro: (online, count) =>
      `${count === 1 ? 'Se comunicará' : 'Se comunicarán'} contigo para saludarte, responder tus preguntas y contarte ${online ? 'cómo unirte' : 'dónde se reúnen'}.`,
    errorSummary: (count) =>
      `Corrige ${count} ${count === 1 ? 'dato' : 'datos'} antes de enviar`,
    errorSummaryBody: 'Guardaremos todo lo demás que escribiste.',
    firstName: 'Nombre',
    lastName: 'Apellido',
    phone: 'Teléfono',
    email: 'Correo electrónico',
    emailPlaceholder: 'nombre@correo.com',
    contactLegend: '¿Cómo prefieres que te contacten?',
    contactOptions: { Text: 'Llamada o mensaje', Email: 'Correo' },
    campus: 'Tu campus',
    campusHint: 'El campus de Christ Fellowship al que sueles asistir.',
    campusPlaceholder: 'Elige tu campus',
    noCampus: 'Todavía no tengo uno',
    otherCampus: (campus) =>
      `Este grupo es parte de ${campus}. Aun así puedes unirte.`,
    note: '¿Algo que quieras que sepan?',
    optional: 'Opcional',
    privacy: (leaders) =>
      leaders
        ? `Solo ${leaders} y el personal de nuestra iglesia verán esto.`
        : 'Solo los líderes de tu grupo y el personal de nuestra iglesia verán esto.',
    sendFailed:
      'No pudimos enviarlo en este momento. Inténtalo de nuevo en un rato.',
    sending: 'Enviando…',
    send: (leaders) => (leaders ? `Enviar a ${leaders}` : 'Enviar'),
    errors: {
      firstName: 'Escribe tu nombre.',
      lastName: 'Escribe tu apellido.',
      campus: 'Elige un campus.',
      phone: {
        empty: 'Escribe tu número de teléfono.',
        tooShort: 'Ese número parece muy corto. Revísalo e inténtalo de nuevo.',
        tooLong: 'Ese número parece muy largo. Revísalo e inténtalo de nuevo.',
      },
      email: {
        empty: 'Escribe tu correo electrónico.',
        incomplete: 'Completa tu correo electrónico, como nombre@correo.com.',
      },
    },
  },
  interestSent: {
    back: (title) => `Volver a ${title}`,
    allSet: '¡Listo!',
    reachOut: (leaders, count, via, contact) =>
      `${leaders || 'Los líderes de tu grupo'} te ${count === 1 ? 'escribirá' : 'escribirán'} ${via === 'Text' ? 'por mensaje al' : 'por correo a'} ${contact}, por lo general en unos días. Te enviamos un correo de confirmación.`,
    whatHappensNext: 'Qué sigue',
    sayHi: (count) =>
      count === 1
        ? 'Te saludará y responderá tus preguntas.'
        : 'Te saludarán y responderán tus preguntas.',
    shareWhere: (online, count) =>
      `Cuando te conectes, ${count === 1 ? 'te compartirá' : 'te compartirán'} ${online ? 'el enlace de la videollamada' : 'la dirección'}.`,
    // The next meeting, like English: "Sábados a las 10 AM" -> "el sábado a
    // las 10 AM"; "6 PM" -> "a las 6 PM"
    showUp: (schedule) =>
      !schedule
        ? 'Te esperamos en la próxima reunión. Te guardamos un lugar.'
        : /^(Lunes|Martes|Miércoles|Jueves|Viernes|Sábados|Domingos)\b/.test(
              schedule,
            )
          ? `Te esperamos el ${schedule.replace(/^(Sábado|Domingo)s\b/, '$1').replace(/^./, (c) => c.toLowerCase())}. Te guardamos un lugar.`
          : /^1(?:\D|$)/.test(schedule)
            ? `Te esperamos a la ${schedule}. Te guardamos un lugar.`
            : /^\d/.test(schedule)
              ? `Te esperamos a las ${schedule}. Te guardamos un lugar.`
              : `Te esperamos: ${schedule}. Te guardamos un lugar.`,
    haventHeard: '¿No te han contactado en 3 días?',
    teamWillHelp: 'Nuestro equipo de grupos te ayudará a conectarte.',
    contact: 'Contactar',
    backToGroups: 'Volver a los grupos',
    share: 'Compartir este grupo',
  },
};

export const GROUP_FINDER_COPY: Record<GroupFinderLang, GroupFinderCopy> = {
  en,
  es,
};

/** English unless `GroupSearch` provides the Spanish copy. */
export const GroupFinderCopyContext = createContext<GroupFinderCopy>(en);

export function useGroupFinderCopy(): GroupFinderCopy {
  return useContext(GroupFinderCopyContext);
}
