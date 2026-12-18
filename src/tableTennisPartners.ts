import type { Registration } from './types'
import {
  buildSportPartnerReport,
  collectAssignedMobiles,
  type AssignedPartnerPair,
  type PartnerPairGender,
  type SportPartnerReport,
} from './sportPartners'

/** Organizer-assigned men's table tennis doubles pairs (TT1–TT10). */
export const TT_MALE_PAIRS: AssignedPartnerPair[] = [
  {
    id: 'TT1',
    player1: { name: 'Shrey Jignesh Shah', mobile: '9004124108', age: 22 },
    player2: { name: 'Krish Amish Shah', mobile: '8291203939', age: 21 },
  },
  {
    id: 'TT2',
    player1: { name: 'Poojan Shah', mobile: '8788941337', age: 25 },
    player2: { name: 'Darshan Shah', mobile: '9307976005', age: 23 },
  },
  {
    id: 'TT3',
    player1: { name: 'Bhavik Shah', mobile: '9028630066', age: 31 },
    player2: { name: 'Parag Shah', mobile: '9867731917', age: 47 },
  },
  {
    id: 'TT4',
    player1: { name: 'Bhavik Shah', mobile: '9969427470', age: 37 },
    player2: { name: 'Monik Shah', mobile: '9004246993', age: 37 },
  },
  {
    id: 'TT5',
    player1: { name: 'TUSHAR C SHAH', mobile: '9324531208', age: 49 },
    player2: { name: 'Neel Nageshkumar Shah', mobile: '8080148950', age: 26 },
  },
  {
    id: 'TT6',
    player1: { name: 'Vipul Shah', mobile: '9324208152', age: 50 },
    player2: { name: 'Anand Shah', mobile: '8652557595', age: 43 },
  },
  {
    id: 'TT7',
    player1: { name: 'Rahul Shah', mobile: '9819307970', age: 50 },
    player2: { name: 'Rahul shah', mobile: '9820038646', age: 54 },
  },
  {
    id: 'TT8',
    player1: { name: 'Rushabh Shah', mobile: '9819235140', age: 28 },
    player2: { name: 'Mit Shah', mobile: '9820261136', age: 33 },
  },
  {
    id: 'TT9',
    player1: { name: 'Mahip Hiren Shah', mobile: '7021452826', age: 13 },
    player2: { name: 'Kavya shah', mobile: '9175366700', age: 15 },
  },
  {
    id: 'TT10',
    player1: { name: 'Aayush Hemesh', mobile: '9757244825', age: 28 },
    player2: { name: 'Henil Shah', mobile: '9324056171', age: 21 },
  },
]

/** Organizer-assigned women's table tennis doubles pairs (TT1–TT4). */
export const TT_FEMALE_PAIRS: AssignedPartnerPair[] = [
  {
    id: 'TT1',
    player1: { name: 'Nishra Shah', mobile: '9320020200', age: 18 },
    player2: { name: 'Hiya Pinal Shah', mobile: '7977331915', age: null },
  },
  {
    id: 'TT2',
    player1: { name: 'Pal shah', mobile: '8369394159', age: 20 },
    player2: { name: 'Heer Shah', mobile: '9869062728', age: null },
  },
  {
    id: 'TT3',
    player1: { name: 'Honey Shah', mobile: '9920098954', age: 33 },
    player2: { name: 'Kalpana Shah', mobile: '9076749693', age: null },
  },
  {
    id: 'TT4',
    player1: { name: 'Krinal Shah', mobile: '7021958451', age: 22 },
    player2: { name: 'hetsi shah', mobile: '9372765856', age: null },
  },
]

function buildTtReport(
  registrations: Registration[],
  pairs: AssignedPartnerPair[],
  gender: PartnerPairGender,
  other: AssignedPartnerPair[],
): SportPartnerReport {
  return buildSportPartnerReport(registrations, {
    sportId: 'tt',
    pairs,
    gender,
    alsoAssignedMobiles: collectAssignedMobiles(other),
  })
}

export function buildMaleTableTennisPartnerReport(
  registrations: Registration[],
): SportPartnerReport {
  return buildTtReport(registrations, TT_MALE_PAIRS, 'male', TT_FEMALE_PAIRS)
}

export function buildFemaleTableTennisPartnerReport(
  registrations: Registration[],
): SportPartnerReport {
  return buildTtReport(registrations, TT_FEMALE_PAIRS, 'female', TT_MALE_PAIRS)
}
