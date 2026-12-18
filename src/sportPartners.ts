import { collectIndoorPlayers, type IndoorPlayer } from './indoorCombinations'
import { sportLabel } from './sports'
import type { Registration, SportId } from './types'

export type AssignedPartnerPerson = {
  name: string
  mobile: string
  age: number | null
}

export type AssignedPartnerPair = {
  id: string
  player1: AssignedPartnerPerson
  player2: AssignedPartnerPerson
}

export type SportPartnerMatchKind =
  | 'sport-only'
  | 'multi-sport'
  | 'no-sport'
  | 'not-found'

export type SportMatchedPerson = AssignedPartnerPerson & {
  match: SportPartnerMatchKind
  registeredName: string
  sports: SportId[]
  sportsLabel: string
}

export type SportMatchedPair = {
  id: string
  player1: SportMatchedPerson
  player2: SportMatchedPerson
}

export type SportPartnerReport = {
  pairs: SportMatchedPair[]
  assignedMobiles: Set<string>
  sportOnlyUnassigned: IndoorPlayer[]
  counts: {
    pairs: number
    people: number
    sportOnly: number
    multiSport: number
    noSport: number
    notFound: number
    unassignedSportOnly: number
  }
}

export type PartnerPairGender = 'male' | 'female'

function digits(value: string | undefined): string {
  const mobile = String(value || '').replace(/\D/g, '')
  return mobile.length === 10 ? mobile : ''
}

function sportsLabel(sports: SportId[]): string {
  return sports.map((id) => sportLabel(id)).join(' + ') || '—'
}

function matchPerson(
  person: AssignedPartnerPerson,
  byMobile: Map<string, IndoorPlayer>,
  sportId: SportId,
): SportMatchedPerson {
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
  const hasSport = found.sports.includes(sportId)
  const match: SportPartnerMatchKind = !hasSport
    ? 'no-sport'
    : found.sports.length === 1
      ? 'sport-only'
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

export function collectAssignedMobiles(assigned: AssignedPartnerPair[]): Set<string> {
  const mobiles = new Set<string>()
  for (const pair of assigned) {
    const m1 = digits(pair.player1.mobile)
    const m2 = digits(pair.player2.mobile)
    if (m1) mobiles.add(m1)
    if (m2) mobiles.add(m2)
  }
  return mobiles
}

export function sportPartnerMatchLabel(
  match: SportPartnerMatchKind,
  label: string,
): string {
  if (match === 'sport-only') return `${label} only`
  if (match === 'multi-sport') return 'Also other sports'
  if (match === 'no-sport') return `Registered, no ${label.toLowerCase()}`
  return 'Not in registrations'
}

export function buildSportPartnerReport(
  registrations: Registration[],
  options: {
    sportId: SportId
    pairs: AssignedPartnerPair[]
    gender: PartnerPairGender
    alsoAssignedMobiles?: Set<string>
  },
): SportPartnerReport {
  const indoor = collectIndoorPlayers(registrations)
  const byMobile = new Map(indoor.map((player) => [player.mobile, player]))
  const pairs = options.pairs.map((pair) => ({
    id: pair.id,
    player1: matchPerson(pair.player1, byMobile, options.sportId),
    player2: matchPerson(pair.player2, byMobile, options.sportId),
  }))

  const assignedMobiles = collectAssignedMobiles(options.pairs)
  const blocked = new Set(assignedMobiles)
  for (const mobile of options.alsoAssignedMobiles ?? []) blocked.add(mobile)

  const sportOnlyUnassigned = indoor
    .filter(
      (player) =>
        player.gender === options.gender &&
        player.sports.length === 1 &&
        player.sports[0] === options.sportId &&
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
    sportOnlyUnassigned,
    counts: {
      pairs: pairs.length,
      people: people.length,
      sportOnly: people.filter((p) => p.match === 'sport-only').length,
      multiSport: people.filter((p) => p.match === 'multi-sport').length,
      noSport: people.filter((p) => p.match === 'no-sport').length,
      notFound: people.filter((p) => p.match === 'not-found').length,
      unassignedSportOnly: sportOnlyUnassigned.length,
    },
  }
}

export function filterSportPairs(
  pairs: SportMatchedPair[],
  query: string,
  sportName: string,
): SportMatchedPair[] {
  const needle = query.trim().toLowerCase()
  if (!needle) return pairs
  return pairs.filter((pair) => {
    const hay = [
      pair.id,
      pair.player1.name,
      pair.player1.mobile,
      pair.player1.registeredName,
      pair.player1.sportsLabel,
      sportPartnerMatchLabel(pair.player1.match, sportName),
      pair.player2.name,
      pair.player2.mobile,
      pair.player2.registeredName,
      pair.player2.sportsLabel,
      sportPartnerMatchLabel(pair.player2.match, sportName),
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

export type AssignedSinglesEntry = AssignedPartnerPerson & {
  id: string
}

export type SportMatchedSinglesEntry = SportMatchedPerson & {
  id: string
}

export type SportSinglesReport = {
  players: SportMatchedSinglesEntry[]
  assignedMobiles: Set<string>
  sportOnlyUnassigned: IndoorPlayer[]
  counts: {
    players: number
    sportOnly: number
    multiSport: number
    noSport: number
    notFound: number
    unassignedSportOnly: number
  }
}

export function collectSinglesMobiles(assigned: AssignedSinglesEntry[]): Set<string> {
  const mobiles = new Set<string>()
  for (const person of assigned) {
    const mobile = digits(person.mobile)
    if (mobile) mobiles.add(mobile)
  }
  return mobiles
}

export function buildSportSinglesReport(
  registrations: Registration[],
  options: {
    sportId: SportId
    players: AssignedSinglesEntry[]
    gender: PartnerPairGender
    alsoAssignedMobiles?: Set<string>
  },
): SportSinglesReport {
  const indoor = collectIndoorPlayers(registrations)
  const byMobile = new Map(indoor.map((player) => [player.mobile, player]))
  const players = options.players.map((person) => ({
    id: person.id,
    ...matchPerson(person, byMobile, options.sportId),
  }))

  const assignedMobiles = collectSinglesMobiles(options.players)
  const blocked = new Set(assignedMobiles)
  for (const mobile of options.alsoAssignedMobiles ?? []) blocked.add(mobile)

  const sportOnlyUnassigned = indoor
    .filter(
      (player) =>
        player.gender === options.gender &&
        player.sports.length === 1 &&
        player.sports[0] === options.sportId &&
        !blocked.has(player.mobile),
    )
    .sort(
      (a, b) =>
        a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }) ||
        a.mobile.localeCompare(b.mobile),
    )

  return {
    players,
    assignedMobiles,
    sportOnlyUnassigned,
    counts: {
      players: players.length,
      sportOnly: players.filter((p) => p.match === 'sport-only').length,
      multiSport: players.filter((p) => p.match === 'multi-sport').length,
      noSport: players.filter((p) => p.match === 'no-sport').length,
      notFound: players.filter((p) => p.match === 'not-found').length,
      unassignedSportOnly: sportOnlyUnassigned.length,
    },
  }
}

export function filterSportSingles(
  players: SportMatchedSinglesEntry[],
  query: string,
  sportName: string,
): SportMatchedSinglesEntry[] {
  const needle = query.trim().toLowerCase()
  if (!needle) return players
  return players.filter((person) => {
    const hay = [
      person.id,
      person.name,
      person.mobile,
      person.registeredName,
      person.sportsLabel,
      sportPartnerMatchLabel(person.match, sportName),
    ]
      .join(' ')
      .toLowerCase()
    return hay.includes(needle)
  })
}
