import { describe, expect, it } from 'vitest';
import { faqData } from '~/lib/faq-data.data';
import {
  expectEnglishItems,
  getKidsServiceTime,
} from '../location-single-data';
import { getFamiliesChildren } from '../partials/tabs/tabs.data';

const kidsCard = (campusUrl: string) =>
  expectEnglishItems('5th', getKidsServiceTime(campusUrl)).find(
    (item) => item.title === 'Fun for the Whole Family!',
  )?.description;

describe('Trinity kids programming', () => {
  it('says kids run only during the 10AM service at Trinity', () => {
    expect(kidsCard('trinity')).toContain('during the 10AM service');
    expect(kidsCard('jupiter')).toContain('5th grade during service.');
  });

  it('drops The Mix from the Trinity Families tab and keeps it elsewhere', () => {
    const names = (campusUrl: string) =>
      getFamiliesChildren(campusUrl).map((block) => block.name);

    expect(names('trinity').some((name) => /mix/i.test(name ?? ''))).toBe(
      false,
    );
    expect(names('jupiter')).toContain('The Mix Banner');
  });

  it('labels the Trinity Families kids block with its one service', () => {
    const kidsSubtitle = (campusUrl: string) =>
      getFamiliesChildren(campusUrl).find(
        (block) => block.name === 'A Place for Every Kid',
      )?.subtitle;

    expect(kidsSubtitle('trinity')).toBe('During the 10AM Service');
    expect(kidsSubtitle('jupiter')).toBe('During ALL Sunday Services');
  });

  it('points the Trinity FAQ at the 10AM service and the CFStudents page', () => {
    const faq = faqData('Trinity', '5th');
    const answer = (title: string) =>
      faq.find((item) => item.title === title)?.content ?? '';

    expect(answer('Is childcare provided?')).toContain(
      'During the 10AM service',
    );
    expect(
      answer('Is there anything available for students and young adults?'),
    ).toContain('href="/ministries/students"');
  });
});
