import type { Registration } from './types'
import {
  buildSportPartnerReport,
  collectAssignedMobiles,
  type AssignedPartnerPair,
  type PartnerPairGender,
  type SportPartnerReport,
} from './sportPartners'

/** Organizer-assigned men's pickleball doubles pairs (PB1–PB15). */
export const PICKLEBALL_MALE_PAIRS: AssignedPartnerPair[] = [
  {
    id: 'PB1',
    player1: { name: 'Darshan Shah', mobile: '9307976005', age: 23 },
    player2: { name: 'Poojan Shah', mobile: '8788941337', age: 25 },
  },
  {
    id: 'PB2',
    player1: { name: 'MIT SHAH', mobile: '9820261136', age: 36 },
    player2: { name: 'Harsh Rupesh Shah', mobile: '9175366700', age: 22 },
  },
  {
    id: 'PB3',
    player1: { name: 'Kaivan shah', mobile: '9821455372', age: 26 },
    player2: { name: 'Moxesh shah', mobile: '9004434183', age: 30 },
  },
  {
    id: 'PB4',
    player1: { name: 'Hitarth Shah', mobile: '7021268136', age: 21 },
    player2: { name: 'Yuveer Shah', mobile: '9321949282', age: 17 },
  },
  {
    id: 'PB5',
    player1: { name: 'Aadish Ritesh Shah', mobile: '8291128388', age: 26 },
    player2: { name: 'Jay Jayesh Shah', mobile: '9920092323', age: 36 },
  },
  {
    id: 'PB6',
    player1: { name: 'Krish Amish Shah', mobile: '8291203939', age: 21 },
    player2: { name: 'Shrey Jignesh Shah', mobile: '9004124108', age: 22 },
  },
  {
    id: 'PB7',
    player1: { name: 'Jainam Uday Shah', mobile: '8108771901', age: 26 },
    player2: { name: 'Harshal Hitesh Shah', mobile: '8355876033', age: 25 },
  },
  {
    id: 'PB8',
    player1: { name: 'Neel Shah', mobile: '8080148950', age: 26 },
    player2: { name: 'Bhagya Shah', mobile: '9321641511', age: 24 },
  },
  {
    id: 'PB9',
    player1: { name: 'Kunal shah', mobile: '9833484999', age: 35 },
    player2: { name: 'Sambhav shah', mobile: '9892741611', age: 18 },
  },
  {
    id: 'PB10',
    player1: { name: 'Mahip Hiren Shah', mobile: '7021452826', age: 13 },
    player2: { name: 'Heth Pratik Suryakant Shah', mobile: '9136024384', age: 19 },
  },
  {
    id: 'PB11',
    player1: { name: 'Vedant Shah', mobile: '9326925030', age: 19 },
    player2: { name: 'Mohit shah', mobile: '8976816690', age: 37 },
  },
  {
    id: 'PB12',
    player1: { name: 'Deepam Shah', mobile: '9594536728', age: 27 },
    player2: { name: 'Harshil Vikram Shah', mobile: '9594536728', age: 36 },
  },
  {
    id: 'PB13',
    player1: { name: 'Yash shah', mobile: '9022376306', age: 30 },
    player2: { name: 'Ayush Hemesh Shah', mobile: '9757244825', age: 31 },
  },
  {
    id: 'PB14',
    player1: { name: 'Ronish Shah', mobile: '9768012012', age: null },
    player2: { name: 'CHINTAN SHAH', mobile: '9773506778', age: null },
  },
  {
    id: 'PB15',
    player1: { name: 'Moksh Shah', mobile: '8657410805', age: null },
    player2: { name: 'Rajveer Shah', mobile: '9322531498', age: null },
  },
]

/** Organizer-assigned women's pickleball doubles pairs (PB1–PB6). */
export const PICKLEBALL_FEMALE_PAIRS: AssignedPartnerPair[] = [
  {
    id: 'PB1',
    player1: { name: 'Rini Tejas shah', mobile: '9768284646', age: 16 },
    player2: { name: 'Pal Tejas Shah', mobile: '8369394159', age: null },
  },
  {
    id: 'PB2',
    player1: { name: 'Yashvi Tushar shah', mobile: '9321801241', age: 18 },
    player2: { name: 'Dhruvi Tushar Shah', mobile: '8369208657', age: null },
  },
  {
    id: 'PB3',
    player1: { name: 'Nishra shah', mobile: '9320020200', age: 18 },
    player2: { name: 'Hiya Shah', mobile: '7977331915', age: null },
  },
  {
    id: 'PB4',
    player1: { name: 'Het Shah', mobile: '9152053561', age: 22 },
    player2: { name: 'Heer Shah', mobile: '9869062728', age: null },
  },
  {
    id: 'PB5',
    player1: { name: 'Kyara Shah', mobile: '7400259272', age: 14 },
    player2: { name: 'Krinal shah', mobile: '7021958451', age: null },
  },
  {
    id: 'PB6',
    player1: { name: 'Sonali Chintan Shah', mobile: '8080583112', age: 32 },
    player2: { name: 'Tanvi', mobile: '8082012012', age: null },
  },
]

function buildPbReport(
  registrations: Registration[],
  pairs: AssignedPartnerPair[],
  gender: PartnerPairGender,
  other: AssignedPartnerPair[],
): SportPartnerReport {
  return buildSportPartnerReport(registrations, {
    sportId: 'pickleball',
    pairs,
    gender,
    alsoAssignedMobiles: collectAssignedMobiles(other),
  })
}

export function buildMalePickleballPartnerReport(
  registrations: Registration[],
): SportPartnerReport {
  return buildPbReport(registrations, PICKLEBALL_MALE_PAIRS, 'male', PICKLEBALL_FEMALE_PAIRS)
}

export function buildFemalePickleballPartnerReport(
  registrations: Registration[],
): SportPartnerReport {
  return buildPbReport(registrations, PICKLEBALL_FEMALE_PAIRS, 'female', PICKLEBALL_MALE_PAIRS)
}
