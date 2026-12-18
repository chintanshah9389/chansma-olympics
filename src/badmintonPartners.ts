import { collectIndoorPlayers, type IndoorPlayer } from './indoorCombinations'
import { sportLabel } from './sports'
import type { Registration, SportId } from './types'

export type BadmintonAssignedPerson = {
  name: string
  mobile: string
  age: number
}

export type BadmintonAssignedPair = {
  id: string
  player1: BadmintonAssignedPerson
  player2: BadmintonAssignedPerson
}

export type BadmintonMatchKind = 'badminton-only' | 'multi-sport' | 'no-badminton' | 'not-found'

export type BadmintonMatchedPerson = BadmintonAssignedPerson & {
  match: BadmintonMatchKind
  registeredName: string
  sports: SportId[]
  sportsLabel: string
}

export type BadmintonMatchedPair = {
  id: string
  player1: BadmintonMatchedPerson
  player2: BadmintonMatchedPerson
}

export type BadmintonPartnerReport = {
  pairs: BadmintonMatchedPair[]
  assignedMobiles: Set<string>
  badmintonOnlyUnassigned: IndoorPlayer[]
  counts: {
    pairs: number
    people: number
    badmintonOnly: number
    multiSport: number
    noBadminton: number
    notFound: number
    unassignedBadmintonOnly: number
  }
}

export type BadmintonPairGender = 'male' | 'female'

/** Organizer-assigned men's badminton doubles pairs (BM1–BM27). */
export const BADMINTON_MALE_PAIRS: BadmintonAssignedPair[] = [
  {
    id: 'BM1',
    player1: { name: 'Megh shah', mobile: '9773677086', age: 16 },
    player2: { name: 'Dev shah', mobile: '7021730868', age: 25 },
  },
  {
    id: 'BM2',
    player1: { name: 'Samyak Shah', mobile: '9653357876', age: 16 },
    player2: { name: 'Bhaumik shah', mobile: '9833283657', age: 43 },
  },
  {
    id: 'BM3',
    player1: { name: 'PARVA SHAH', mobile: '8291778858', age: 19 },
    player2: { name: 'APURVA SHAH', mobile: '8108334117', age: 45 },
  },
  {
    id: 'BM4',
    player1: { name: 'Heth Shah', mobile: '9136024384', age: 19 },
    player2: { name: 'Pratik shah', mobile: '9869088801', age: 48 },
  },
  {
    id: 'BM5',
    player1: { name: 'Vihan Parag Shah', mobile: '9867731917', age: 15 },
    player2: { name: 'dev rajesh shah', mobile: '8291759936', age: 16 },
  },
  {
    id: 'BM6',
    player1: { name: 'Tanay Daivesh Shah', mobile: '9987326951', age: 20 },
    player2: { name: 'Mihir Alpesh Shah', mobile: '7400134443', age: 32 },
  },
  {
    id: 'BM7',
    player1: { name: 'Karan Yogesh Shah', mobile: '9321314473', age: 22 },
    player2: { name: 'Harsh Rupesh Shah', mobile: '9175366700', age: 22 },
  },
  {
    id: 'BM8',
    player1: { name: 'Shrey Jignesh Shah', mobile: '9004124108', age: 22 },
    player2: { name: 'Neel Mukesh Shah', mobile: '8080148950', age: 26 },
  },
  {
    id: 'BM9',
    player1: { name: 'Bhavya Hitesh Shah', mobile: '8169804816', age: 23 },
    player2: { name: 'Moxesh Shah', mobile: '9004434183', age: 30 },
  },
  {
    id: 'BM10',
    player1: { name: 'Mihir Shah', mobile: '7977470927', age: 26 },
    player2: { name: 'Rahul Shah', mobile: '7021867539', age: 49 },
  },
  {
    id: 'BM11',
    player1: { name: 'Bhagya Shah', mobile: '9321641511', age: 24 },
    player2: { name: 'Neel Shah', mobile: '8080148950', age: 26 },
  },
  {
    id: 'BM12',
    player1: { name: 'Jainam Uday Shah', mobile: '8108771901', age: 26 },
    player2: { name: 'harshil vikram shah', mobile: '9820874379', age: 38 },
  },
  {
    id: 'BM13',
    player1: { name: 'Shaurya Kalpesh Shah', mobile: '9833345750', age: 13 },
    player2: { name: 'Mahip Hiren Shah', mobile: '7021452826', age: 13 },
  },
  {
    id: 'BM14',
    player1: { name: 'Hiyan shah', mobile: '8850859879', age: 17 },
    player2: { name: 'raj shah', mobile: '8356060265', age: 28 },
  },
  {
    id: 'BM15',
    player1: { name: 'Krish Amish Shah', mobile: '8291203939', age: 21 },
    player2: { name: 'naman shah', mobile: '8850253557', age: 25 },
  },
  {
    id: 'BM16',
    player1: { name: 'Henil shah', mobile: '9324056171', age: 21 },
    player2: { name: 'Deeip shahh', mobile: '8104765077', age: 24 },
  },
  {
    id: 'BM17',
    player1: { name: 'Harshal Shah', mobile: '8355876033', age: 26 },
    player2: { name: 'Kashish Shah', mobile: '9167652811', age: 30 },
  },
  {
    id: 'BM18',
    player1: { name: 'Rushabh Shah', mobile: '9819235140', age: 28 },
    player2: { name: 'akshit paresh shah', mobile: '8369205912', age: 28 },
  },
  {
    id: 'BM19',
    player1: { name: 'Kavin shah', mobile: '9167454350', age: 30 },
    player2: { name: 'gaurav dinesh shah', mobile: '8080853220', age: 35 },
  },
  {
    id: 'BM20',
    player1: { name: 'Nihar shah', mobile: '7977563236', age: 31 },
    player2: { name: 'sahil shah', mobile: '8779102310', age: 26 },
  },
  {
    id: 'BM21',
    player1: { name: 'Virag KIRANBHAI Shah', mobile: '9768284645', age: 31 },
    player2: { name: 'arnish kamlesh shah', mobile: '8291709046', age: 36 },
  },
  {
    id: 'BM22',
    player1: { name: 'Kunal Pankaj shah', mobile: '7738821020', age: 41 },
    player2: { name: 'virag RAJNIKANT BHAI shah', mobile: '9821753118', age: 48 },
  },
  {
    id: 'BM23',
    player1: { name: 'Kahan Shah', mobile: '9820890952', age: 13 },
    player2: { name: 'Kavya Shah', mobile: '9175366700', age: 15 },
  },
  {
    id: 'BM24',
    player1: { name: 'Ayush Hemesh Shah', mobile: '9757244825', age: 28 },
    player2: { name: 'Utsav Shah', mobile: '9930510297', age: 24 },
  },
  {
    id: 'BM25',
    player1: { name: 'Deep Uday Shah', mobile: '9152399709', age: 32 },
    player2: { name: 'Kunal Minesh Shah', mobile: '9833484999', age: 32 },
  },
  {
    id: 'BM26',
    player1: { name: 'Aman piyush shah', mobile: '7208272709', age: 29 },
    player2: { name: 'Nihir ketan shah', mobile: '9324110437', age: 30 },
  },
  {
    id: 'BM27',
    player1: { name: 'Rahul shah', mobile: '9821454326', age: 31 },
    player2: { name: 'Bhavik Shah', mobile: '7506071565', age: 34 },
  },
]

/** @deprecated Use BADMINTON_MALE_PAIRS */
export const BADMINTON_ASSIGNED_PAIRS = BADMINTON_MALE_PAIRS

/** Organizer-assigned women's badminton doubles pairs (BM1–BM15). */
export const BADMINTON_FEMALE_PAIRS: BadmintonAssignedPair[] = [
  {
    id: 'BM1',
    player1: { name: 'Diya Nipam Shah', mobile: '7977313651', age: 13 },
    player2: { name: 'Jiya Nipam Shah', mobile: '7977185251', age: 17 },
  },
  {
    id: 'BM2',
    player1: { name: 'Kyara Shah', mobile: '7400259272', age: 14 },
    player2: { name: 'Hetsi shah', mobile: '9372765856', age: 13 },
  },
  {
    id: 'BM3',
    player1: { name: 'Rini Tejas Shah', mobile: '9768284646', age: 16 },
    player2: { name: 'Komal Shah', mobile: '7666234861', age: 31 },
  },
  {
    id: 'BM4',
    player1: { name: 'Urja Shah', mobile: '8657433288', age: 24 },
    player2: { name: 'maitri shah', mobile: '8879148090', age: 29 },
  },
  {
    id: 'BM5',
    player1: { name: 'Yashvi Tushar Shah', mobile: '9321801241', age: 18 },
    player2: { name: 'vanshika bhavin zaveri', mobile: '9082460641', age: 20 },
  },
  {
    id: 'BM6',
    player1: { name: 'Kriti Shah', mobile: '7208395654', age: 18 },
    player2: { name: 'Deepal Shah', mobile: '9819565750', age: 44 },
  },
  {
    id: 'BM7',
    player1: { name: 'Nishra Kalpesh Shah', mobile: '9320020200', age: 19 },
    player2: { name: 'parshvi shah', mobile: '8355934515', age: 21 },
  },
  {
    id: 'BM8',
    player1: { name: 'Pal shah', mobile: '8369394159', age: 20 },
    player2: { name: 'Heer Shah', mobile: '9869062728', age: 20 },
  },
  {
    id: 'BM9',
    player1: { name: 'Heta Jay Shah', mobile: '9619714320', age: 29 },
    player2: { name: 'Lajja Premal Shah', mobile: '9979455361', age: 40 },
  },
  {
    id: 'BM10',
    player1: { name: 'Anjali Kunal Shah', mobile: '9022896516', age: 32 },
    player2: { name: 'archie shah', mobile: '8850647779', age: 33 },
  },
  {
    id: 'BM11',
    player1: { name: 'Sonali Chintan Shah', mobile: '8080583112', age: 32 },
    player2: { name: 'Vidhee Monik Shah', mobile: '9699135099', age: 35 },
  },
  {
    id: 'BM12',
    player1: { name: 'JAYNA KIRTIBHAI SHAH', mobile: '9619378988', age: 32 },
    player2: { name: 'ROSHANI PRASHAM SHAH', mobile: '9960217435', age: 32 },
  },
  {
    id: 'BM13',
    player1: { name: 'Tanvi', mobile: '8082012012', age: 36 },
    player2: { name: 'rima kalpesh shah', mobile: '8369593978', age: 41 },
  },
  {
    id: 'BM14',
    player1: { name: 'Foram shah', mobile: '8850481233', age: 43 },
    player2: { name: 'pooja shah', mobile: '9869027175', age: 53 },
  },
  {
    id: 'BM15',
    player1: { name: 'Krisha Shah', mobile: '8591856421', age: 20 },
    player2: { name: 'NAKSHI MEHUL SHAH', mobile: '932176229', age: 21 },
  },
]

function digits(value: string | undefined): string {
  const mobile = String(value || '').replace(/\D/g, '')
  return mobile.length === 10 ? mobile : ''
}

function sportsLabel(sports: SportId[]): string {
  return sports.map((id) => sportLabel(id)).join(' + ') || '—'
}

function matchPerson(
  person: BadmintonAssignedPerson,
  byMobile: Map<string, IndoorPlayer>,
): BadmintonMatchedPerson {
  const mobile = digits(person.mobile)
  const found = mobile ? byMobile.get(mobile) : undefined
  if (!found) {
    return {
      ...person,
      mobile,
      match: 'not-found',
      registeredName: '',
      sports: [],
      sportsLabel: '—',
    }
  }
  const hasBadminton = found.sports.includes('badminton')
  const match: BadmintonMatchKind = !hasBadminton
    ? 'no-badminton'
    : found.sports.length === 1
      ? 'badminton-only'
      : 'multi-sport'
  return {
    ...person,
    mobile,
    match,
    registeredName: found.name,
    sports: found.sports,
    sportsLabel: sportsLabel(found.sports),
  }
}

export function badmintonMatchLabel(match: BadmintonMatchKind): string {
  if (match === 'badminton-only') return 'Badminton only'
  if (match === 'multi-sport') return 'Also other sports'
  if (match === 'no-badminton') return 'Registered, no badminton'
  return 'Not in registrations'
}

function collectAssignedMobiles(assigned: BadmintonAssignedPair[]): Set<string> {
  const mobiles = new Set<string>()
  for (const pair of assigned) {
    const m1 = digits(pair.player1.mobile)
    const m2 = digits(pair.player2.mobile)
    if (m1) mobiles.add(m1)
    if (m2) mobiles.add(m2)
  }
  return mobiles
}

export function buildBadmintonPartnerReport(
  registrations: Registration[],
  options: {
    pairs: BadmintonAssignedPair[]
    gender: BadmintonPairGender
    /** Mobiles already assigned in the other gender list (excluded from unassigned). */
    alsoAssignedMobiles?: Set<string>
  },
): BadmintonPartnerReport {
  const indoor = collectIndoorPlayers(registrations)
  const byMobile = new Map(indoor.map((player) => [player.mobile, player]))
  const pairs = options.pairs.map((pair) => ({
    id: pair.id,
    player1: matchPerson(pair.player1, byMobile),
    player2: matchPerson(pair.player2, byMobile),
  }))

  const assignedMobiles = collectAssignedMobiles(options.pairs)
  const blocked = new Set(assignedMobiles)
  for (const mobile of options.alsoAssignedMobiles ?? []) blocked.add(mobile)

  const badmintonOnlyUnassigned = indoor
    .filter(
      (player) =>
        player.gender === options.gender &&
        player.sports.length === 1 &&
        player.sports[0] === 'badminton' &&
        !blocked.has(player.mobile),
    )
    .sort(
      (a, b) =>
        a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }) ||
        a.mobile.localeCompare(b.mobile),
    )

  const people = pairs.flatMap((pair) => [pair.player1, pair.player2])
  return {
    pairs,
    assignedMobiles,
    badmintonOnlyUnassigned,
    counts: {
      pairs: pairs.length,
      people: people.length,
      badmintonOnly: people.filter((p) => p.match === 'badminton-only').length,
      multiSport: people.filter((p) => p.match === 'multi-sport').length,
      noBadminton: people.filter((p) => p.match === 'no-badminton').length,
      notFound: people.filter((p) => p.match === 'not-found').length,
      unassignedBadmintonOnly: badmintonOnlyUnassigned.length,
    },
  }
}

export function buildMaleBadmintonPartnerReport(
  registrations: Registration[],
): BadmintonPartnerReport {
  return buildBadmintonPartnerReport(registrations, {
    pairs: BADMINTON_MALE_PAIRS,
    gender: 'male',
    alsoAssignedMobiles: collectAssignedMobiles(BADMINTON_FEMALE_PAIRS),
  })
}

export function buildFemaleBadmintonPartnerReport(
  registrations: Registration[],
): BadmintonPartnerReport {
  return buildBadmintonPartnerReport(registrations, {
    pairs: BADMINTON_FEMALE_PAIRS,
    gender: 'female',
    alsoAssignedMobiles: collectAssignedMobiles(BADMINTON_MALE_PAIRS),
  })
}

export function filterBadmintonPairs(
  pairs: BadmintonMatchedPair[],
  query: string,
): BadmintonMatchedPair[] {
  const needle = query.trim().toLowerCase()
  if (!needle) return pairs
  return pairs.filter((pair) => {
    const hay = [
      pair.id,
      pair.player1.name,
      pair.player1.mobile,
      pair.player1.registeredName,
      pair.player1.sportsLabel,
      badmintonMatchLabel(pair.player1.match),
      pair.player2.name,
      pair.player2.mobile,
      pair.player2.registeredName,
      pair.player2.sportsLabel,
      badmintonMatchLabel(pair.player2.match),
    ]
      .join(' ')
      .toLowerCase()
    return hay.includes(needle)
  })
}

export function filterIndoorPlayersByQuery(
  players: IndoorPlayer[],
  query: string,
): IndoorPlayer[] {
  const needle = query.trim().toLowerCase()
  if (!needle) return players
  return players.filter(
    (player) =>
      player.name.toLowerCase().includes(needle) ||
      player.mobile.includes(needle) ||
      player.sports.some((id) => sportLabel(id).toLowerCase().includes(needle)),
  )
}
