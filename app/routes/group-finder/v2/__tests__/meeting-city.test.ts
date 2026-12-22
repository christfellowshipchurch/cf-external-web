import { describe, expect, it } from 'vitest';

import { formatMeetingCity } from '../meeting-city';

describe('formatMeetingCity', () => {
  it.each([
    'Port St. Lucie, FL 34953',
    'Port St Lucie, FL 34953',
    'Port Saint Lucie, FL 34953',
    'PORT SAINT LUCIE, FL 34953',
    'port st.lucie',
    '  Port  St  Lucie , FL',
  ])('reads %j as "Port St. Lucie"', (meetingLocation) => {
    expect(formatMeetingCity(meetingLocation)).toBe('Port St. Lucie');
  });

  it('keeps what was typed after the city', () => {
    expect(formatMeetingCity('Port Saint Lucie/ tradition area, FL')).toBe(
      'Port St. Lucie/ tradition area',
    );
  });

  it.each([
    ['Jupiter, FL 33458', 'Jupiter'],
    ['Fort Pierce', 'Fort Pierce'],
    ['Saint Lucie Village, FL', 'Saint Lucie Village'],
    ['Port Salerno, FL', 'Port Salerno'],
  ])('leaves the city in %j as Rock has it', (meetingLocation, city) => {
    expect(formatMeetingCity(meetingLocation)).toBe(city);
  });

  it.each(['', ' , FL', null, undefined])(
    'gives an empty string for %j, so callers can fall back to the campus',
    (meetingLocation) => {
      expect(formatMeetingCity(meetingLocation)).toBe('');
    },
  );
});
