import type { Registration } from './types'
import {
  buildSportSinglesReport,
  collectSinglesMobiles,
  type AssignedSinglesEntry,
  type PartnerPairGender,
  type SportSinglesReport,
} from './sportPartners'

/** Organizer-assigned men's carrom singles (CR1–CR32). */
export const CARROM_MALE_SINGLES: AssignedSinglesEntry[] = [
  { id: 'CR1', name: 'Dev Rajesh shah', mobile: '8291759936', age: 16 },
  { id: 'CR2', name: 'Megh shah', mobile: '9773677086', age: 16 },
  { id: 'CR3', name: 'Heth Shah', mobile: '9136024384', age: 19 },
  { id: 'CR4', name: 'Karan Shah', mobile: '9321314473', age: 22 },
  { id: 'CR5', name: 'Harsh Rupesh Shah', mobile: '9175366700', age: 22 },
  { id: 'CR6', name: 'Dev Shah', mobile: '7021730868', age: 24 },
  { id: 'CR7', name: 'Naman Shah', mobile: '8850253557', age: 25 },
  { id: 'CR8', name: 'Kaivan shah', mobile: '9821455372', age: 26 },
  { id: 'CR9', name: 'Nihar shah', mobile: '7977563236', age: 31 },
  { id: 'CR10', name: 'Bhavik jatin shah', mobile: '9028630066', age: 31 },
  { id: 'CR11', name: 'Jay Shah', mobile: '8369483352', age: 32 },
  { id: 'CR12', name: 'Mit Shah', mobile: '9820261136', age: 33 },
  { id: 'CR13', name: 'Raj shah', mobile: '9987171716', age: 33 },
  { id: 'CR14', name: 'Gaurav dinesh shah', mobile: '8080853220', age: 35 },
  { id: 'CR15', name: 'Monik Shah', mobile: '9004246993', age: 37 },
  { id: 'CR16', name: 'Harshil Vikram Shah', mobile: '9820874379', age: 38 },
  { id: 'CR17', name: 'Bhavin Pravin Shah', mobile: '9833303266', age: 42 },
  { id: 'CR18', name: 'Ankur R Shah', mobile: '9322853309', age: 42 },
  { id: 'CR19', name: 'Premal shah', mobile: '9820372537', age: 45 },
  { id: 'CR20', name: 'Parag Shah', mobile: '9867731917', age: 47 },
  { id: 'CR21', name: 'Pratik shah', mobile: '9869088801', age: 48 },
  { id: 'CR22', name: 'Vipul Shah', mobile: '9324208152', age: 50 },
  { id: 'CR23', name: 'PINAL SHAH', mobile: '9322230719', age: 50 },
  { id: 'CR24', name: 'Bhavesh Shah', mobile: '9821357105', age: 52 },
  { id: 'CR25', name: 'Anil Shah', mobile: '9890377366', age: 56 },
  { id: 'CR26', name: 'SANJAY M SHAH', mobile: '9322215209', age: 63 },
  { id: 'CR27', name: 'RUPESH SHAH', mobile: '9320033118', age: 50 },
  { id: 'CR28', name: 'Apurv Dharmesh shah', mobile: '9323997397', age: 36 },
  { id: 'CR29', name: 'Utsav Shah', mobile: '9930510297', age: 24 },
  { id: 'CR30', name: 'Sunny shah', mobile: '9773578741', age: 35 },
  { id: 'CR31', name: 'yogesh shah', mobile: '-', age: 47 },
  { id: 'CR32', name: 'chintan shah', mobile: '9773506778', age: 36 },
]

/** Organizer-assigned women's carrom singles (CR1–CR12). */
export const CARROM_FEMALE_SINGLES: AssignedSinglesEntry[] = [
  { id: 'CR1', name: 'Kashvi Ankur Shah', mobile: '9930371070', age: 14 },
  { id: 'CR2', name: 'Nakshi Mehul Shah', mobile: '8104580317', age: 20 },
  { id: 'CR3', name: 'Hetvi gajendra sanghvi', mobile: '8652315157', age: 21 },
  { id: 'CR4', name: 'Maitri Shah', mobile: '8879148090', age: 29 },
  { id: 'CR5', name: 'Sonali Chintan Shah', mobile: '8080583112', age: 32 },
  { id: 'CR6', name: 'Vidhee Shah', mobile: '9699135099', age: 35 },
  { id: 'CR7', name: 'Tanvi', mobile: '8082012012', age: 36 },
  { id: 'CR8', name: 'Rima Kalpesh Shah', mobile: '8369593978', age: 41 },
  { id: 'CR9', name: 'Vaibhavi Gaurav shah', mobile: '9869720006', age: 44 },
  { id: 'CR10', name: 'Nipa Anil Shah', mobile: '9860923990', age: 50 },
  { id: 'CR11', name: 'Hetal hitesh shah', mobile: '9892330554', age: 52 },
  { id: 'CR12', name: 'NEHA RUPESH SHAH', mobile: '9833224507', age: 45 },
]

function buildCrReport(
  registrations: Registration[],
  players: AssignedSinglesEntry[],
  gender: PartnerPairGender,
  other: AssignedSinglesEntry[],
): SportSinglesReport {
  return buildSportSinglesReport(registrations, {
    sportId: 'carrom',
    players,
    gender,
    alsoAssignedMobiles: collectSinglesMobiles(other),
  })
}

export function buildMaleCarromSinglesReport(
  registrations: Registration[],
): SportSinglesReport {
  return buildCrReport(registrations, CARROM_MALE_SINGLES, 'male', CARROM_FEMALE_SINGLES)
}

export function buildFemaleCarromSinglesReport(
  registrations: Registration[],
): SportSinglesReport {
  return buildCrReport(registrations, CARROM_FEMALE_SINGLES, 'female', CARROM_MALE_SINGLES)
}
