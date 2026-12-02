import { ContentBlockData } from '~/routes/page-builder/types';
import { getKidsServiceTime, hasTheMix } from '../../location-single-data';

const KIDS_BLOCK_ID = '19038';
const THE_MIX_BLOCK_IDS = ['19047', '19048'];

/** English Families tab, adjusted for campuses with one kids service or no Mix. */
export const getFamiliesChildren = (campusUrl?: string): ContentBlockData[] => {
  const kidsServiceTime = getKidsServiceTime(campusUrl);
  const showTheMix = hasTheMix(campusUrl);

  return familiesMappedChildren
    .filter((block) => showTheMix || !THE_MIX_BLOCK_IDS.includes(block.id))
    .map((block) =>
      block.id === KIDS_BLOCK_ID && kidsServiceTime
        ? { ...block, subtitle: `During the ${kidsServiceTime} Service` }
        : block,
    );
};

export const familiesMappedChildren: ContentBlockData[] = [
  {
    id: '19038',
    type: 'CONTENT_BLOCK',
    name: 'A Place for Every Kid',
    content:
      '<div style="color: #222222">Kids enjoy worship, group time lead by caring leaders, and a teaching designed to help your child love Jesus, love others, and love life.\u003Cdiv\u003E\u003Cbr\u003E\u003C/div\u003E\u003Cdiv\u003E\u003Cb\u003EBabies &amp; Preschool: God\'s Big Backyard\u003C/b\u003E\u003C/div\u003E\u003Cdiv\u003EOur prayer is that every preschool child would understand that God made them, He loves them, and Jesus wants to be their friend forever.\u003C/div\u003E\u003Cdiv\u003E\u003Cbr\u003E\u003C/div\u003E\u003Cdiv\u003E\u003Cb\u003EKindergarten - 5th Grade: The Studio&nbsp;\u003C/b\u003E\u003C/div\u003E\u003Cdiv\u003EWhere kids discover how God\'s Word relates to their lives, how to pray, and how to build lasting friendships.\u003C/div\u003E\u003Cdiv\u003E\u003Cbr\u003E\u003C/div\u003E\u003Cdiv\u003E\u003Cb\u003ESpecial Needs\u003C/b\u003E\u003C/div\u003E\u003Cdiv\u003EWe offer families the opportunity to pair their child with a volunteer "Buddy" while their child participates in the Christ Fellowship Kids environment.&nbsp;\u003C/div\u003E\u003Cdiv\u003E\u003Ca href="https://rock.christfellowship.church/page/2207" target="_blank"\u003ELEARN MORE HERE\u003C/a\u003E\u003C/div\u003E</div>',
    layoutType: 'FEATURE',
    subtitle: 'During ALL Sunday Services',
    callsToAction: '',
    coverImage:
      'https://cloudfront.christfellowship.church/GetImage.ashx/GetImage.ashx?id=3190351',
    featureVideo: undefined,
    aspectRatio: '4by5',
    imageLayout: 'RIGHT',
    backgroundColor: 'OCEAN',
    className: 'pb-6! lg:pb-16!',
  },
  {
    id: '19039',
    type: 'CONTENT_BLOCK',
    name: 'Speed up the Kids check-in process',
    content:
      "Plan your visit to let us know you're coming and to help speed up the check-in process. ",
    layoutType: 'CARD',
    subtitle: '',
    callsToAction:
      'Plan your first Visit^https://rock.christfellowship.church/CFKidsPlanaVisit',
    coverImage: undefined,
    featureVideo: undefined,
    aspectRatio: '16by9',
    imageLayout: 'LEFT',
    backgroundColor: 'OCEAN',
    className: 'pt-6! lg:pt-16!',
  },
  {
    id: '19047',
    type: 'CONTENT_BLOCK',
    name: 'The Mix Banner',
    content: '',
    layoutType: 'BANNER',
    subtitle: '',
    callsToAction: '',
    coverImage: '/assets/images/locations/mix-banner.webp',
    featureVideo: undefined,
    aspectRatio: '16by9',
    imageLayout: 'LEFT',
    backgroundColor: 'OCEAN',
  },
  {
    id: '19048',
    type: 'CONTENT_BLOCK',
    name: 'The MIX (5th & 6th Grade)',
    content:
      '5th and 6th grade is a time of transition—which is why it’s the perfect time to build a foundation of faith. The MIX meets every weekend at several campus locations.',
    layoutType: 'FULLSCREEN',
    subtitle: '',
    callsToAction: 'Times and Information ^#info',
    coverImage: undefined,
    featureVideo: undefined,
    aspectRatio: '16by9',
    imageLayout: 'LEFT',
    backgroundColor: 'NAVY',
  },
  {
    id: '19046',
    type: 'CONTENT_BLOCK',
    name: 'For Students',
    content:
      '<div style="color: #222222">If you\'re a middle or high school student, we\'d love to see you on <b>Wednesday nights at 6:30PM</b>. Our worship services, caring group leaders, and biblical teachings exist to help you know God personally as you make your faith your own. If you can\'t join us in person, we\'d love for you to join online.<div><br></div><div><b>CFStudents En Español meet on Thursdays.</b></div><div><br></div><div><b>Special Needs</b> </div><div>We offer families the opportunity to pair their student with a volunteer "Buddy" while they participate in the CFStudents environment.</div><div><a href="https://rock.christfellowship.church/page/2207" target="_blank" style="color: #0092BC; text-decoration: underline;">LEARN MORE HERE</a></div><div><br></div></div>',
    layoutType: 'FEATURE',
    subtitle: '',
    callsToAction: '',
    coverImage:
      'https://cloudfront.christfellowship.church/GetImage.ashx/GetImage.ashx?guid=21ec2053-0e07-4530-a35e-80069decee34',
    featureVideo: undefined,
    aspectRatio: '16by9',
    imageLayout: 'RIGHT',
    backgroundColor: 'OCEAN',
    className: 'pb-6! lg:pb-16!',
  },
  {
    id: '19045',
    type: 'CONTENT_BLOCK',
    name: 'Middle or High School Student',
    content:
      'If you’re a middle or high school student, we’d love to see you on Wednesday nights at 6:30PM.',
    layoutType: 'CARD',
    subtitle: '',
    callsToAction:
      'Times and Info^/ministries/students|Join Online^https://www.youtube.com/@cfstudentsfl',
    coverImage: undefined,
    featureVideo: undefined,
    aspectRatio: '16by9',
    imageLayout: 'LEFT',
    backgroundColor: 'OCEAN',
    className: 'pt-6! lg:pt-16!',
  },
];

export const spanishFamiliesMappedChildren: ContentBlockData[] = [
  {
    id: '19038',
    type: 'CONTENT_BLOCK',
    name: 'Un Lugar para Cada Niño',
    content: `<div class="text-neutral-dark">
        Los niños disfrutan de adoración, tiempo en grupos guiados por líderes atentos y una enseñanza diseñada para ayudar a tu hijo o hija a amar a Jesús, amar a los demás y amar la vida.
        <div class="my-2"></div>

        <br />
        <b>Bebés y Preescolares: God’s Big Backyard</b>
        <p>
          Nuestra oración es que cada niño en edad preescolar entienda que Dios lo creó, que Él lo ama y que Jesús quiere ser su amigo para siempre.
        </p>
        <div class="my-2"></div>

        <br />
        <b>Kinder – 5.º Grado: The Studio</b>
        <p>
          Un espacio donde los niños descubren cómo la Palabra de Dios se relaciona con sus vidas, cómo orar y cómo construir amistades duraderas.
        </p>
        <div class="my-2"></div>


        <br />
        <b>Necesidades Especiales</b>
        <p>
          Ofrecemos a las familias la oportunidad de asignar a su hijo un voluntario <b>“Buddy”</b> mientras participa en el ambiente de <i>Christ Fellowship Kids</i>.
        </p>

        <a href="https://rock.christfellowship.church/page/2207" target="_blank" class="text-primary underline">APRENDE MÁS AQUÍ</a>
      </div>`,
    layoutType: 'FEATURE',
    subtitle: 'Durante TODOS los Servicios Dominicales',
    callsToAction: '',
    coverImage:
      'https://cloudfront.christfellowship.church/GetImage.ashx/GetImage.ashx?guid=950d64f7-96b7-47c4-9f98-5e4df3657a5e',
    featureVideo: undefined,
    aspectRatio: '4by5',
    imageLayout: 'RIGHT',
    backgroundColor: 'OCEAN',
    className: 'pb-6! lg:pb-16!',
  },
  {
    id: '19039',
    type: 'CONTENT_BLOCK',
    name: 'Agiliza el proceso de registro de Niños',
    content:
      'Planifica tu visita para avisarnos que vienes y ayudar a que el proceso de registro sea más rápido.',
    layoutType: 'CARD',
    subtitle: '',
    callsToAction:
      'Planifica tu primera visita^https://rock.christfellowship.church/CFKidsPlanaVisit',
    coverImage: undefined,
    featureVideo: undefined,
    aspectRatio: '16by9',
    imageLayout: 'LEFT',
    backgroundColor: 'OCEAN',
    className: 'pt-6! lg:pt-16!',
  },
  {
    id: '19047',
    type: 'CONTENT_BLOCK',
    name: 'The Mix Banner',
    content: '',
    layoutType: 'BANNER',
    subtitle: '',
    callsToAction: '',
    coverImage: '/assets/images/locations/mix-banner.webp',
    featureVideo: undefined,
    aspectRatio: '16by9',
    imageLayout: 'LEFT',
    backgroundColor: 'OCEAN',
  },
  {
    id: '19048',
    type: 'CONTENT_BLOCK',
    name: 'The MIX (5.º y 6.º Grado)',
    content:
      'Quinto y sexto grado son una etapa de transición, y por eso es el momento perfecto para construir una base sólida de fe. The MIX se reúne todos los fines de semana en el campus de Royal Palm en el servicio de las 5:00 P.M.',
    layoutType: 'FULLSCREEN',
    subtitle: '',
    callsToAction: 'Horarios e información^#info',
    coverImage: undefined,
    featureVideo: undefined,
    aspectRatio: '16by9',
    imageLayout: 'LEFT',
    backgroundColor: 'NAVY',
  },
  {
    id: '19046',
    type: 'CONTENT_BLOCK',
    name: 'Para Estudiantes',
    content:
      '<div style="color: #222222">Si eres un estudiante de escuela media o secundaria, nos encantaría verte los <b>jueves a las 6:30 P.M.</b>. Nuestros servicios de adoración, líderes de grupos de apoyo y enseñanzas bíblicas existen para ayudarte a conocer a Dios personalmente mientras construyes tu propia fe. Si no puedes unirte en persona, nos encantaría que te unieras en línea.<div></div><div><br></div><div><b>Necesidades Especiales</b> </div><div>Ofrecemos a las familias la oportunidad de asignar a su estudiante un voluntario <b>“Buddy”</b> mientras participa en el ambiente de <i>CFStudents</i>.</div><div><a href="https://rock.christfellowship.church/page/2207" target="_blank" style="color: #0092BC; text-decoration: underline;">APRENDE MÁS AQUÍ</a></div><div><br></div></div>',
    layoutType: 'FEATURE',
    subtitle: '',
    callsToAction: '',
    coverImage:
      'https://cloudfront.christfellowship.church/GetImage.ashx/GetImage.ashx?guid=21ec2053-0e07-4530-a35e-80069decee34',
    featureVideo: undefined,
    aspectRatio: '16by9',
    imageLayout: 'RIGHT',
    backgroundColor: 'OCEAN',
    className: 'pb-6! lg:pb-16!',
  },
  {
    id: '19045',
    type: 'CONTENT_BLOCK',
    name: 'Estudiante de Escuela Intermedia o Secundaria',
    content:
      'Si eres estudiante de escuela intermedia o secundaria, nos encantaría verte los jueves por la noche en el campus de Royal Palm Beach a las 6:30 p.m.',
    layoutType: 'CARD',
    subtitle: '',
    callsToAction:
      'Horarios e información^/ministries/students|Únete en Línea^https://www.youtube.com/@cfstudentsfl',
    coverImage: undefined,
    featureVideo: undefined,
    aspectRatio: '16by9',
    imageLayout: 'LEFT',
    backgroundColor: 'OCEAN',
    className: 'pt-6! lg:pt-16!',
  },
];
