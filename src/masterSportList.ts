import { BADMINTON_FEMALE_PAIRS, BADMINTON_MALE_PAIRS } from './badmintonPartners'
import { CARROM_FEMALE_SINGLES, CARROM_MALE_SINGLES } from './carromSingles'
import { CHESS_FEMALE_SINGLES, CHESS_MALE_SINGLES } from './chessSingles'
import type { IndoorPlayer } from './indoorCombinations'
import { PICKLEBALL_FEMALE_PAIRS, PICKLEBALL_MALE_PAIRS } from './pickleballPartners'
import { ALL_SPORT_IDS, sportLabel } from './sports'
import {
  buildSportPartnerReport,
  buildSportSinglesReport,
  collectAssignedMobiles,
  collectSinglesMobiles,
  sportPartnerMatchLabel,
  type AssignedPartnerPair,
  type AssignedSinglesEntry,
  type PartnerPairGender,
  type SportMatchedPerson,
  type SportPartnerMatchKind,
} from './sportPartners'
import { TT_FEMALE_PAIRS, TT_MALE_PAIRS } from './tableTennisPartners'
import type { Registration, SportId } from './types'

/** Same indoor sports as combinations — football ignored. */
const COMBO_SPORT_IDS = ALL_SPORT_IDS.filter((id) => id !== 'football') as Exclude<
  SportId,
  'football'
>[]

type ComboSportId = Exclude<SportId, 'football'>

export type MasterFormat = 'doubles' | 'singles'
export type MasterSportFilter =
  | 'all'
  | 'badminton'
  | 'tt'
  | 'pickleball'
  | 'carrom'
  | 'chess'
export type MasterGenderFilter = 'all' | PartnerPairGender
export type MasterFormatFilter = 'all' | MasterFormat

/** Exact registered sports combo, or special match buckets. */
export type MasterComboFilter =
  | 'all'
  | 'not-found'
  | 'no-sport'
  | string

/** Which person in a doubles row must match the sports combination. */
export type MasterComboSide = 'any' | 'player' | 'partner' | 'both'

export type MasterComboOption = {
  key: string
  label: string
  size: number
  people: number
}

export type MasterListRow = {
  key: string
  sportId: SportId
  sportName: string
  format: MasterFormat
  gender: PartnerPairGender
  id: string
  player: SportMatchedPerson
  partner: SportMatchedPerson | null
}

export type MasterListReport = {
  rows: MasterListRow[]
  unassigned: Array<IndoorPlayer & { sportId: SportId; sportName: string; gender: PartnerPairGender }>
  comboOptions: MasterComboOption[]
  counts: {
    rows: number
    doubles: number
    singles: number
    people: number
    sportOnly: number
    multiSport: number
    noSport: number
    notFound: number
    unassigned: number
  }
}

const MASTER_SPORTS: Array<{
  sportId: SportId
  format: MasterFormat
  male: { pairs?: AssignedPartnerPair[]; singles?: AssignedSinglesEntry[] }
  female: { pairs?: AssignedPartnerPair[]; singles?: AssignedSinglesEntry[] }
}> = [
  {
    sportId: 'badminton',
    format: 'doubles',
    male: { pairs: BADMINTON_MALE_PAIRS as AssignedPartnerPair[] },
    female: { pairs: BADMINTON_FEMALE_PAIRS as AssignedPartnerPair[] },
  },
  {
    sportId: 'tt',
    format: 'doubles',
    male: { pairs: TT_MALE_PAIRS },
    female: { pairs: TT_FEMALE_PAIRS },
  },
  {
    sportId: 'pickleball',
    format: 'doubles',
    male: { pairs: PICKLEBALL_MALE_PAIRS },
    female: { pairs: PICKLEBALL_FEMALE_PAIRS },
  },
  {
    sportId: 'carrom',
    format: 'singles',
    male: { singles: CARROM_MALE_SINGLES },
    female: { singles: CARROM_FEMALE_SINGLES },
  },
  {
    sportId: 'chess',
    format: 'singles',
    male: { singles: CHESS_MALE_SINGLES },
    female: { singles: CHESS_FEMALE_SINGLES },
  },
]

export function sportsComboKey(sports: SportId[]): string {
  return COMBO_SPORT_IDS.filter((id) => sports.includes(id)).join('+')
}

export function sportsComboLabel(sports: SportId[]): string {
  const ordered = COMBO_SPORT_IDS.filter((id) => sports.includes(id))
  if (!ordered.length) return '—'
  const names = ordered.map((id) => sportLabel(id))
  if (ordered.length === 1) return `${names[0]} only`
  return names.join(' + ')
}

function personComboLabel(person: SportMatchedPerson): string {
  if (person.match === 'not-found') return 'Not in registrations'
  if (person.match === 'no-sport') {
    const base = sportsComboLabel(person.sports)
    return base === '—' ? 'Registered, no this sport' : `No this sport · ${base}`
  }
  return sportsComboLabel(person.sports)
}

function isSingleSportCombo(combo: MasterComboFilter): combo is ComboSportId {
  return (COMBO_SPORT_IDS as string[]).includes(combo)
}

function personMatchesCombo(
  person: SportMatchedPerson | null,
  combo: MasterComboFilter,
  listSportId?: SportId,
): boolean {
  if (!person) return false
  if (combo === 'all') return true
  if (combo === 'not-found') return person.match === 'not-found'
  if (combo === 'no-sport') return person.match === 'no-sport'
  // Exact registered combo, e.g. carrom / badminton+chess
  if (sportsComboKey(person.sports) === combo && person.match !== 'not-found') return true
  // On that sport's assigned list but missing from registrations (no/invalid mobile)
  if (
    isSingleSportCombo(combo) &&
    listSportId === combo &&
    person.match === 'not-found'
  ) {
    return true
  }
  return false
}

function rowMatchesCombo(
  row: MasterListRow,
  combo: MasterComboFilter,
  side: MasterComboSide = 'any',
): boolean {
  if (combo === 'all') return true
  const playerOk = personMatchesCombo(row.player, combo, row.sportId)
  const partnerOk = personMatchesCombo(row.partner, combo, row.sportId)
  if (row.format === 'singles' || !row.partner) return playerOk
  if (side === 'player') return playerOk
  if (side === 'partner') return partnerOk
  if (side === 'both') return playerOk && partnerOk
  return playerOk || partnerOk
}

export function personMatchesMasterCombo(
  person: SportMatchedPerson | null,
  combo: MasterComboFilter,
  listSportId?: SportId,
): boolean {
  return personMatchesCombo(person, combo, listSportId)
}

function rowMatchesQuery(row: MasterListRow, query: string): boolean {
  const needle = query.trim().toLowerCase()
  if (!needle) return true
  const parts = [
    row.key,
    row.id,
    row.sportName,
    row.format,
    row.gender,
    row.player.name,
    row.player.mobile,
    row.player.registeredName,
    row.player.sportsLabel,
    personComboLabel(row.player),
    sportPartnerMatchLabel(row.player.match, row.sportName),
  ]
  if (row.partner) {
    parts.push(
      row.partner.name,
      row.partner.mobile,
      row.partner.registeredName,
      row.partner.sportsLabel,
      personComboLabel(row.partner),
      sportPartnerMatchLabel(row.partner.match, row.sportName),
    )
  }
  return parts.join(' ').toLowerCase().includes(needle)
}

function countPeople(rows: MasterListRow[]): {
  people: number
  sportOnly: number
  multiSport: number
  noSport: number
  notFound: number
} {
  const people = rows.flatMap((row) => (row.partner ? [row.player, row.partner] : [row.player]))
  return {
    people: people.length,
    sportOnly: people.filter((p) => p.match === 'sport-only').length,
    multiSport: people.filter((p) => p.match === 'multi-sport').length,
    noSport: people.filter((p) => p.match === 'no-sport').length,
    notFound: people.filter((p) => p.match === 'not-found').length,
  }
}

function uniquePeople(rows: MasterListRow[]): SportMatchedPerson[] {
  const byMobile = new Map<string, SportMatchedPerson>()
  for (const row of rows) {
    const list = row.partner ? [row.player, row.partner] : [row.player]
    for (const person of list) {
      const key = person.mobile || `name:${person.name.toLowerCase()}:${person.match}`
      if (!byMobile.has(key)) byMobile.set(key, person)
    }
  }
  return [...byMobile.values()]
}

function bumpCombo(
  counts: Map<string, { label: string; size: number; people: number }>,
  key: string,
  label: string,
  size: number,
): void {
  const existing = counts.get(key)
  if (existing) existing.people += 1
  else counts.set(key, { label, size, people: 1 })
}

export function buildMasterComboOptions(rows: MasterListRow[]): MasterComboOption[] {
  const people = uniquePeople(rows)
  const counts = new Map<string, { label: string; size: number; people: number }>()
  const seenNotFoundOnList = new Set<string>()

  let notFound = 0
  let noSport = 0
  for (const person of people) {
    if (person.match === 'not-found') {
      notFound += 1
      continue
    }
    if (person.match === 'no-sport') {
      noSport += 1
      continue
    }
    const key = sportsComboKey(person.sports)
    if (!key) continue
    bumpCombo(counts, key, sportsComboLabel(person.sports), person.sports.length)
  }

  // Missing mobiles on an assigned list also count under that sport's "X only" filter
  for (const row of rows) {
    const list = row.partner ? [row.player, row.partner] : [row.player]
    for (const person of list) {
      if (person.match !== 'not-found') continue
      const dedupe = `${row.sportId}:${person.mobile || person.name.toLowerCase()}`
      if (seenNotFoundOnList.has(dedupe)) continue
      seenNotFoundOnList.add(dedupe)
      bumpCombo(
        counts,
        row.sportId,
        sportsComboLabel([row.sportId]),
        1,
      )
    }
  }

  const combos = [...counts.entries()]
    .map(([key, value]) => ({ key, ...value }))
    .sort(
      (a, b) =>
        a.size - b.size || b.people - a.people || a.label.localeCompare(b.label),
    )

  const special: MasterComboOption[] = []
  if (notFound) {
    special.push({
      key: 'not-found',
      label: 'Not in registrations',
      size: 0,
      people: notFound,
    })
  }
  if (noSport) {
    special.push({
      key: 'no-sport',
      label: 'Registered, no this list sport',
      size: 0,
      people: noSport,
    })
  }

  return [...combos, ...special]
}

export function buildMasterSportList(registrations: Registration[]): MasterListReport {
  const rows: MasterListRow[] = []
  const unassigned: MasterListReport['unassigned'] = []

  for (const sport of MASTER_SPORTS) {
    const name = sportLabel(sport.sportId)
    const genders: PartnerPairGender[] = ['male', 'female']
    for (const gender of genders) {
      const side = sport[gender]
      if (sport.format === 'doubles' && side.pairs) {
        const other = sport[gender === 'male' ? 'female' : 'male'].pairs ?? []
        const report = buildSportPartnerReport(registrations, {
          sportId: sport.sportId,
          pairs: side.pairs,
          gender,
          alsoAssignedMobiles: collectAssignedMobiles(other),
        })
        for (const pair of report.pairs) {
          rows.push({
            key: `${sport.sportId}-${gender}-${pair.id}`,
            sportId: sport.sportId,
            sportName: name,
            format: 'doubles',
            gender,
            id: pair.id,
            player: pair.player1,
            partner: pair.player2,
          })
        }
        for (const player of report.sportOnlyUnassigned) {
          unassigned.push({
            ...player,
            sportId: sport.sportId,
            sportName: name,
            gender,
          })
        }
      }
      if (sport.format === 'singles' && side.singles) {
        const other = sport[gender === 'male' ? 'female' : 'male'].singles ?? []
        const report = buildSportSinglesReport(registrations, {
          sportId: sport.sportId,
          players: side.singles,
          gender,
          alsoAssignedMobiles: collectSinglesMobiles(other),
        })
        for (const person of report.players) {
          rows.push({
            key: `${sport.sportId}-${gender}-${person.id}`,
            sportId: sport.sportId,
            sportName: name,
            format: 'singles',
            gender,
            id: person.id,
            player: person,
            partner: null,
          })
        }
        for (const player of report.sportOnlyUnassigned) {
          unassigned.push({
            ...player,
            sportId: sport.sportId,
            sportName: name,
            gender,
          })
        }
      }
    }
  }

  const people = countPeople(rows)
  return {
    rows,
    unassigned,
    comboOptions: buildMasterComboOptions(rows),
    counts: {
      rows: rows.length,
      doubles: rows.filter((r) => r.format === 'doubles').length,
      singles: rows.filter((r) => r.format === 'singles').length,
      ...people,
      unassigned: unassigned.length,
    },
  }
}

export function filterMasterSportList(
  report: MasterListReport,
  filters: {
    sport: MasterSportFilter
    gender: MasterGenderFilter
    format: MasterFormatFilter
    combo: MasterComboFilter
    side?: MasterComboSide
    query: string
  },
): MasterListReport {
  const side = filters.side ?? 'any'
  const rows = report.rows.filter((row) => {
    if (filters.sport !== 'all' && row.sportId !== filters.sport) return false
    if (filters.gender !== 'all' && row.gender !== filters.gender) return false
    if (filters.format !== 'all' && row.format !== filters.format) return false
    if (!rowMatchesCombo(row, filters.combo, side)) return false
    if (!rowMatchesQuery(row, filters.query)) return false
    return true
  })

  const unassigned = report.unassigned.filter((player) => {
    if (filters.sport !== 'all' && player.sportId !== filters.sport) return false
    if (filters.gender !== 'all' && player.gender !== filters.gender) return false
    if (filters.format === 'doubles') {
      if (player.sportId === 'carrom' || player.sportId === 'chess') return false
    }
    if (filters.format === 'singles') {
      if (player.sportId !== 'carrom' && player.sportId !== 'chess') return false
    }
    // Unassigned people are always sport-only for their list sport
    if (filters.combo !== 'all' && filters.combo !== player.sportId) return false
    const needle = filters.query.trim().toLowerCase()
    if (!needle) return true
    return (
      player.name.toLowerCase().includes(needle) ||
      player.mobile.includes(needle) ||
      player.sportName.toLowerCase().includes(needle) ||
      `${player.sportName} only`.toLowerCase().includes(needle)
    )
  })

  const people = countPeople(rows)
  return {
    rows,
    unassigned,
    comboOptions: buildMasterComboOptions(rows),
    counts: {
      rows: rows.length,
      doubles: rows.filter((r) => r.format === 'doubles').length,
      singles: rows.filter((r) => r.format === 'singles').length,
      ...people,
      unassigned: unassigned.length,
    },
  }
}

export function masterStatusLabel(match: SportPartnerMatchKind, sportName: string): string {
  return sportPartnerMatchLabel(match, sportName)
}

export function masterPersonSportsDisplay(person: SportMatchedPerson): string {
  return personComboLabel(person)
}
