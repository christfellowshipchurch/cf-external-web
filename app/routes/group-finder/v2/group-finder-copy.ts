import { createContext, useContext } from 'react';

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
  optionLabel: (option: { value: string; label: string }) => option.label,
  /** One-letter meeting day button: M T W T F S S. */
  dayInitial: (day: string) => day[0],
  /** Label for a facet value on a card tag. */
  tagLabel: (value: string) => EN_TAG_LABELS[value] ?? value,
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
    tryAnother: 'Try another word, or adjust your filters.',
    letUsHelp: 'Let us help you find one',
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
    scheduleSubtitle: 'Day and rhythm.',
    meetingDay: 'Meeting day',
    howOften: 'How often',
    interests: 'Interests',
    interestsSubtitle: 'What you’d like to do together.',
    showGroups: 'Show groups',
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
  /** Group detail page; CFDP-4667 moves the rest of its text here. */
  detail: {
    /** In-person group with no meeting location (CFDP-4671). */
    meetsInPerson: 'Meets in person',
    /** `leaders` is "Nina & Jo", or '' when the group lists none. */
    leadersShareWhere: (leaders: string, count: number) =>
      leaders
        ? `${leaders} ${count === 1 ? 'shares' : 'share'} where they meet once you connect.`
        : 'The leaders share where they meet once you connect.',
  },
};

export type GroupFinderCopy = typeof en;

const es: GroupFinderCopy = {
  lang: 'es',
  optionLabel: (option) => ES_VALUE_LABELS[option.value] ?? option.label,
  // L M X J V S D: X for miércoles, so it differs from martes.
  dayInitial: (day) =>
    day === 'Wednesday' ? 'X' : (ES_VALUE_LABELS[day] ?? day)[0],
  tagLabel: (value) => ES_TAG_LABELS[value] ?? value,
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
    tryAnother: 'Prueba otra palabra o ajusta tus filtros.',
    letUsHelp: 'Te ayudamos a encontrar uno',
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
    scheduleSubtitle: 'Día y frecuencia.',
    meetingDay: 'Día de reunión',
    howOften: 'Con qué frecuencia',
    interests: 'Intereses',
    interestsSubtitle: 'Lo que te gustaría hacer juntos.',
    showGroups: 'Ver grupos',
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
    meetsInPerson: 'Se reúne en persona',
    leadersShareWhere: (leaders, count) =>
      leaders
        ? `${leaders} ${count === 1 ? 'comparte' : 'comparten'} dónde se reúnen cuando te conectes.`
        : 'Los líderes comparten dónde se reúnen cuando te conectes.',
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
