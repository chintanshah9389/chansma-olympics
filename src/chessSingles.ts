import type { Registration } from './types'
import {
  buildSportSinglesReport,
  collectSinglesMobiles,
  type AssignedSinglesEntry,
  type PartnerPairGender,
  type SportSinglesReport,
} from './sportPartners'

/** Organizer-assigned men's chess singles (CH1–CH24). */
export const CHESS_MALE_SINGLES: AssignedSinglesEntry[] = [
  { id: 'CH1', name: 'Yash Chintan shah', mobile: '9821834583', age: 13 },
  { id: 'CH2', name: 'Yuven Chintan shah', mobile: '8082392908', age: 13 },
  { id: 'CH3', name: 'Kahan Shah', mobile: '9820890952', age: 13 },
  { id: 'CH4', name: 'Vihan Parag Shah', mobile: '9867731917', age: 15 },
  { id: 'CH5', name: 'Deep gajendra sanghvi', mobile: '7021492978', age: 19 },
  { id: 'CH6', name: 'Tanay Daivesh', mobile: '9987326951', age: 20 },
  { id: 'CH7', name: 'Darshan Shah', mobile: '9307976005', age: 23 },
  { id: 'CH8', name: 'Parshwa Shah', mobile: '9867965857', age: 23 },
  { id: 'CH9', name: 'Poojan Shah', mobile: '8788941337', age: 25 },
  { id: 'CH10', name: 'Bhagya Shah', mobile: '9321641511', age: 25 },
  { id: 'CH11', name: 'Ishan Shah', mobile: '9408827972', age: 26 },
  { id: 'CH12', name: 'Dev Nailesh Shah', mobile: '9819514623', age: 26 },
  { id: 'CH13', name: 'Deepam Shah', mobile: '9594536728', age: 27 },
  { id: 'CH14', name: 'Yash shah', mobile: '9022376306', age: 30 },
  { id: 'CH15', name: 'Rushabh Bhavin Zaveri', mobile: '7977055471', age: 30 },
  { id: 'CH16', name: 'Rikin', mobile: '9821744603', age: 31 },
  { id: 'CH17', name: 'Raj shah', mobile: '9987171716', age: 33 },
  { id: 'CH18', name: 'Rony Shah', mobile: '9930705067', age: 36 },
  { id: 'CH19', name: 'TUSHAR C SHAH', mobile: '9324531208', age: 49 },
  { id: 'CH20', name: 'Ketan shah', mobile: '7021157225', age: 57 },
  { id: 'CH21', name: 'SANJAY M SHAH', mobile: '9322215209', age: 63 },
  { id: 'CH22', name: 'Ujjawal (Sunny Shah)', mobile: '9773578741', age: 35 },
  { id: 'CH23', name: 'Jay Deepak Shah', mobile: '8976006518', age: 31 },
  { id: 'CH24', name: 'Apurv dharmesh shah', mobile: '9323997397', age: 36 },
]

/** Organizer-assigned women's chess singles (CH1–CH5). */
export const CHESS_FEMALE_SINGLES: AssignedSinglesEntry[] = [
  { id: 'CH1', name: 'Kashvi Ankur Shah', mobile: '9930371070', age: 13 },
  { id: 'CH2', name: 'Dhruvi Tushar Shah', mobile: '8369208657', age: 21 },
  { id: 'CH3', name: 'Hetvi gajendra sanghvi', mobile: '8652315157', age: 21 },
  { id: 'CH4', name: 'Aayushi Shah', mobile: '9469106243', age: 29 },
  { id: 'CH5', name: 'Rima Kalpesh Shah', mobile: '8369593978', age: 41 },
]

function buildChReport(
  registrations: Registration[],
  players: AssignedSinglesEntry[],
  gender: PartnerPairGender,
  other: AssignedSinglesEntry[],
): SportSinglesReport {
  return buildSportSinglesReport(registrations, {
    sportId: 'chess',
    players,
    gender,
    alsoAssignedMobiles: collectSinglesMobiles(other),
  })
}

export function buildMaleChessSinglesReport(
  registrations: Registration[],
): SportSinglesReport {
  return buildChReport(registrations, CHESS_MALE_SINGLES, 'male', CHESS_FEMALE_SINGLES)
}

export function buildFemaleChessSinglesReport(
  registrations: Registration[],
): SportSinglesReport {
  return buildChReport(registrations, CHESS_FEMALE_SINGLES, 'female', CHESS_MALE_SINGLES)
}
