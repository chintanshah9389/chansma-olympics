import {
  adminSessionOk,
  bulkDeleteRegistrations,
  clearAdminToken,
  deleteRegistration,
  getAdminRole,
  getAdminToken,
  getRegistrations,
  getStorageError,
  loginAdmin,
  normalizeMobile,
  parseAge,
  refreshAgeLimits,
  refreshCapacities,
  refreshCricketCapacities,
  refreshFees,
  refreshRegistrations,
  refreshSportAvailability,
  resetRegistrations,
  sanitizeMobileInput,
  saveAgeLimits,
  saveCapacities,
  saveCricketCapacities,
  saveFees,
  saveSportAvailability,
  seatWeight,
  updateRegistration,
} from './storage'
import { AGE_LIMIT_IDS, applyAgeLimits, getAgeLimits, getSportAgeLimit, type SportAgeLimits } from './ageLimits'
import {
  AVAILABILITY_IDS,
  applySportEnabled,
  getSportEnabled,
  type SportEnabledMap,
} from './sportAvailability'
import {
  ALL_SPORT_IDS,
  getCapacities,
  genderLabel,
  sportLabel,
  type SportCapacities,
} from './sports'
import {
  iconArrowLeft,
  iconCricket,
  iconDownload,
  iconEdit,
  iconRefresh,
  iconTrash,
  sportIcon,
  withIcon,
} from './icons'
import {
  eventById,
  EVENTS,
  getCricketCapacities,
  type CricketCapacities,
} from './events'
import { CASH_COLLECTORS, getFees, type FeeId } from './fees'
import type {
  Gender,
  PlayFormat,
  Registration,
  SeatSportId,
  SelectedSport,
  SportId,
  SportSeatStatus,
} from './types'
import { utils, write, type WorkSheet } from 'xlsx'
import { onRealtimeUpdate } from './realtime'
import {
  collectIndoorPlayers,
  filterIndoorPlayers,
  groupIndoorPlayers,
  indoorComboCounts,
  indoorGenderLabel,
} from './indoorCombinations'
import {
  badmintonMatchLabel,
  buildFemaleBadmintonPartnerReport,
  buildMaleBadmintonPartnerReport,
  filterBadmintonPairs,
  filterIndoorPlayersByQuery,
  type BadmintonMatchedPerson,
  type BadmintonPartnerReport,
} from './badmintonPartners'
import {
  filterIndoorPlayersByQuery as filterSportIndoorPlayersByQuery,
  filterSportPairs,
  filterSportSingles,
  sportPartnerMatchLabel,
  type SportMatchedPerson,
  type SportPartnerReport,
  type SportSinglesReport,
} from './sportPartners'
import {
  buildFemaleTableTennisPartnerReport,
  buildMaleTableTennisPartnerReport,
} from './tableTennisPartners'
import {
  buildFemalePickleballPartnerReport,
  buildMalePickleballPartnerReport,
} from './pickleballPartners'
import {
  buildFemaleCarromSinglesReport,
  buildMaleCarromSinglesReport,
} from './carromSingles'
import {
  buildFemaleChessSinglesReport,
  buildMaleChessSinglesReport,
} from './chessSingles'
import {
  buildMasterSportList,
  filterMasterSportList,
  masterPersonSportsDisplay,
  masterStatusLabel,
  personMatchesMasterCombo,
  type MasterComboFilter,
  type MasterComboSide,
  type MasterFormatFilter,
  type MasterGenderFilter,
  type MasterSportFilter,
} from './masterSportList'

type FlatRow = {
  registration: Registration
  sport: SelectedSport | null
  /** 1-based rank within confirmed or waiting for that sport + gender */
  seatNumber: number | null
}

type SportFilter = 'all' | SeatSportId
type GenderFilter = 'all' | Gender
type StatusFilter = 'all' | SportSeatStatus
type PayFilter = 'all' | 'online' | 'cash'

let capacityDraft: SportCapacities | null = null
let capacityMessage = ''
let capacityError = ''
let capacitySaving = false
let cricketDraft: CricketCapacities | null = null
let feeDraft: Record<FeeId, number> | null = null
let feeMessage = ''
let feeError = ''
let feeSaving = false
let ageDraft: SportAgeLimits | null = null
let ageMessage = ''
let ageError = ''
let ageSaving = false
let availabilityDraft: SportEnabledMap | null = null
let availabilityMessage = ''
let availabilityError = ''
let availabilitySaving = false
let tableMessage = ''
let tableError = ''
let tableBusy = false
let selectedKeys = new Set<string>()
let editTarget: { regId: string; sportId: SeatSportId | null } | null = null
let adminAuthed = false
let adminAuthChecked = !getAdminToken()
let loginError = ''
let loginBusy = false
let sessionCheck: Promise<void> | null = null

function isSuperAdmin(): boolean {
  return getAdminRole() === 'superadmin'
}

function rowKey(regId: string, sportId: string | null | undefined): string {
  return `${regId}||${sportId ?? ''}`
}

function parseRowKey(key: string): { regId: string; sportId: SeatSportId | null } {
  const [regId, sportId = ''] = key.split('||')
  return {
    regId,
    sportId: (sportId || null) as SeatSportId | null,
  }
}

const FEE_ROWS: { id: FeeId; label: string }[] = [
  { id: 'football', label: 'Football' },
  { id: 'pickleball', label: 'Pickleball' },
  { id: 'carrom', label: 'Carrom' },
  { id: 'chess', label: 'Chess' },
  { id: 'tt', label: 'Table Tennis' },
  { id: 'badminton', label: 'Badminton' },
  { id: 'turf', label: 'Turf cricket' },
  { id: 'overarm', label: 'Overarm cricket' },
]

function ensureCricketDraft(): CricketCapacities {
  if (!cricketDraft) cricketDraft = getCricketCapacities()
  return cricketDraft
}

function syncCricketDraftFromLive(): void {
  cricketDraft = getCricketCapacities()
}

function ensureFeeDraft(): Record<FeeId, number> {
  if (!feeDraft) feeDraft = getFees()
  return feeDraft
}

function syncFeeDraftFromLive(): void {
  feeDraft = getFees()
}

function ensureAvailabilityDraft(): SportEnabledMap {
  if (!availabilityDraft) availabilityDraft = getSportEnabled()
  return availabilityDraft
}

function syncAvailabilityDraftFromLive(): void {
  availabilityDraft = getSportEnabled()
}

function ensureCapacityDraft(): SportCapacities {
  if (!capacityDraft) {
    capacityDraft = structuredClone(getCapacities())
  }
  return capacityDraft
}

function syncCapacityDraftFromLive(): void {
  capacityDraft = structuredClone(getCapacities())
}

function ensureAgeDraft(): SportAgeLimits {
  if (!ageDraft) ageDraft = structuredClone(getAgeLimits())
  return ageDraft
}

function syncAgeDraftFromLive(): void {
  ageDraft = structuredClone(getAgeLimits())
}

function uploadLink(url: string | undefined, label: string): string {
  if (!url || !url.startsWith('/uploads/')) return ''
  return `<a class="upload-link" href="${escapeHtml(url)}" target="_blank" rel="noopener">${escapeHtml(label)}</a>`
}

type ReceiptStoreItem = {
  key: string
  receiptNo: string
  createdAt: string
  names: string[]
  mobile: string
  payMode: Registration['payMode']
  paidTo: string
  amount: number
  paymentShotUrl: string
  receiptPdfUrl: string
  sports: string[]
}

function receiptStoreItems(regs: Registration[]): ReceiptStoreItem[] {
  const map = new Map<string, ReceiptStoreItem>()
  for (const registration of regs) {
    const key = registration.receiptNo || registration.id
    const sports = registration.sports.map((sport) => sportLabel(sport.sportId))
    const existing = map.get(key)
    if (!existing) {
      map.set(key, {
        key,
        receiptNo: registration.receiptNo || registration.id,
        createdAt: registration.createdAt,
        names: registration.fullName ? [registration.fullName] : [],
        mobile: registration.mobile,
        payMode: registration.payMode,
        paidTo: registration.paidTo || '',
        amount: registration.amount || 0,
        paymentShotUrl: registration.paymentShotUrl || '',
        receiptPdfUrl: registration.receiptPdfUrl || '',
        sports: [...sports],
      })
      continue
    }
    if (registration.fullName && !existing.names.includes(registration.fullName)) {
      existing.names.push(registration.fullName)
    }
    existing.amount += registration.amount || 0
    if (!existing.paymentShotUrl && registration.paymentShotUrl) {
      existing.paymentShotUrl = registration.paymentShotUrl
    }
    if (!existing.receiptPdfUrl && registration.receiptPdfUrl) {
      existing.receiptPdfUrl = registration.receiptPdfUrl
    }
    for (const sport of sports) {
      if (!existing.sports.includes(sport)) existing.sports.push(sport)
    }
    if (createdAtMs(registration.createdAt) < createdAtMs(existing.createdAt)) {
      existing.createdAt = registration.createdAt
    }
  }
  return [...map.values()].sort(
    (left, right) => createdAtMs(right.createdAt) - createdAtMs(left.createdAt),
  )
}

function matchesReceiptQuery(item: ReceiptStoreItem, q: string): boolean {
  if (!q) return true
  return [
    item.receiptNo,
    item.mobile,
    item.paidTo,
    payModeLabel(item.payMode),
    ...item.names,
    ...item.sports,
  ]
    .join(' ')
    .toLowerCase()
    .includes(q)
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function formatWhen(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

function formatLabel(
  format: SelectedSport['format'],
  sportId: SelectedSport['sportId'],
): string {
  if (sportId === 'football' || sportId === 'turf' || sportId === 'overarm') return 'Team'
  if (
    (sportId === 'tt' || sportId === 'badminton' || sportId === 'pickleball') &&
    format !== 'double'
  ) {
    return 'Organizer assigns partner'
  }
  if (format === 'double') return 'Doubles'
  return 'Singles'
}

function statusLabel(row: FlatRow): string {
  const status = row.sport?.status
  if (!status) return '—'
  const rank = row.seatNumber
  const word = status === 'confirmed' ? 'Confirmed' : 'Waiting'
  if (rank == null) return word
  const weight = seatWeight(row.sport?.format)
  if (weight > 1) return `${word} ${rank}–${rank + weight - 1}`
  return `${word} ${rank}`
}

function createdAtMs(iso: string): number {
  const t = new Date(iso).getTime()
  return Number.isNaN(t) ? 0 : t
}

function sportOrderIndex(id: string | undefined): number {
  if (!id) return ALL_SPORT_IDS.length
  if (id === 'turf') return ALL_SPORT_IDS.length
  if (id === 'overarm') return ALL_SPORT_IDS.length + 1
  const idx = ALL_SPORT_IDS.indexOf(id as SportId)
  return idx === -1 ? ALL_SPORT_IDS.length + 2 : idx
}

/** Flatten registrations, then number seat units Confirmed/Waiting per sport+gender (oldest first). Doubles occupy 2 units. */
function flattenRows(regs: Registration[]): FlatRow[] {
  const rows: FlatRow[] = []
  for (const registration of regs) {
    if (!registration.sports.length) {
      rows.push({ registration, sport: null, seatNumber: null })
      continue
    }
    for (const sport of registration.sports) {
      rows.push({ registration, sport, seatNumber: null })
    }
  }

  const buckets = new Map<string, FlatRow[]>()
  for (const row of rows) {
    if (!row.sport) continue
    const key = `${row.registration.event || 'indoor'}|${row.sport.sportId}|${row.registration.gender}|${row.sport.status ?? 'confirmed'}`
    const list = buckets.get(key)
    if (list) list.push(row)
    else buckets.set(key, [row])
  }

  for (const list of buckets.values()) {
    list.sort((a, b) => {
      const byTime =
        createdAtMs(a.registration.createdAt) -
        createdAtMs(b.registration.createdAt)
      if (byTime !== 0) return byTime
      return a.registration.id.localeCompare(b.registration.id)
    })
    let cursor = 1
    for (const row of list) {
      row.seatNumber = cursor
      cursor += seatWeight(row.sport?.format)
    }
  }

  return rows
}

/** Confirmed 1…N then Waiting 1…N within each sport (+ gender when not filtered). */
function sortSeatRows(rows: FlatRow[]): FlatRow[] {
  return [...rows].sort((a, b) => {
    const eventOrder = (id: string | undefined) => {
      const idx = EVENTS.findIndex((event) => event.id === id)
      return idx === -1 ? 1 : idx
    }
    const eventDiff =
      eventOrder(a.registration.event) - eventOrder(b.registration.event)
    if (eventDiff !== 0) return eventDiff

    const sportDiff =
      sportOrderIndex(a.sport?.sportId) - sportOrderIndex(b.sport?.sportId)
    if (sportDiff !== 0) return sportDiff

    const genderDiff = a.registration.gender.localeCompare(
      b.registration.gender,
    )
    if (genderDiff !== 0) return genderDiff

    const statusRank = (s: SportSeatStatus | undefined) =>
      s === 'waiting' ? 1 : s === 'confirmed' ? 0 : 2
    const statusDiff =
      statusRank(a.sport?.status) - statusRank(b.sport?.status)
    if (statusDiff !== 0) return statusDiff

    const seatA = a.seatNumber ?? Number.MAX_SAFE_INTEGER
    const seatB = b.seatNumber ?? Number.MAX_SAFE_INTEGER
    if (seatA !== seatB) return seatA - seatB

    return (
      createdAtMs(a.registration.createdAt) -
      createdAtMs(b.registration.createdAt)
    )
  })
}

function matchesQuery(row: FlatRow, q: string): boolean {
  if (!q) return true
  const r = row.registration
  const s = row.sport
  const hay = [
    r.id,
    r.fullName,
    r.mobile,
    r.location,
    r.gender,
    eventById(r.event).title,
    genderLabel(r.gender),
    s ? sportLabel(s.sportId) : '',
    s?.format ?? '',
    s?.status ?? '',
    statusLabel(row),
    s?.skill ?? '',
    s?.birthDate ?? '',
    r.receiptNo ?? '',
    payModeLabel(r.payMode),
    r.paidTo ?? '',
    s?.player1Name ?? '',
    s?.player1Mobile ?? '',
    s?.player1Age != null ? String(s.player1Age) : '',
    s?.player2Name ?? '',
    s?.player2Mobile ?? '',
    s?.player2Age != null ? String(s.player2Age) : '',
  ]
    .join(' ')
    .toLowerCase()
  return hay.includes(q)
}

function matchesFilters(
  row: FlatRow,
  sport: SportFilter,
  gender: GenderFilter,
  status: StatusFilter,
  pay: PayFilter,
  collector: string,
): boolean {
  if (gender !== 'all' && row.registration.gender !== gender) return false
  if (sport !== 'all' && row.sport?.sportId !== sport) return false
  if (status !== 'all' && row.sport?.status !== status) return false
  if (pay !== 'all' && row.registration.payMode !== pay) return false
  if (pay === 'cash' && collector !== 'all' && collectorName(row) !== collector) {
    return false
  }
  return true
}

function collectorName(row: FlatRow): string {
  return row.registration.paidTo?.trim() || 'Not named'
}

function uniqueRegistrations(rows: FlatRow[]): Registration[] {
  const seen = new Set<string>()
  const list: Registration[] = []
  for (const row of rows) {
    if (seen.has(row.registration.id)) continue
    seen.add(row.registration.id)
    list.push(row.registration)
  }
  return list
}

function inr(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`
}

/** Split a receipt across its sports by current fee weight. Shares stay whole rupees and sum to the receipt. */
function splitReceipt(amount: number, weights: number[]): number[] {
  if (weights.length === 0) return []
  const total = Math.max(0, Math.floor(amount))
  const weightSum = weights.reduce((sum, weight) => sum + weight, 0)
  if (weightSum <= 0) {
    const base = Math.floor(total / weights.length)
    let leftover = total - base * weights.length
    return weights.map(() => {
      const share = base + (leftover > 0 ? 1 : 0)
      if (leftover > 0) leftover -= 1
      return share
    })
  }
  const shares = weights.map((weight) => Math.floor((total * weight) / weightSum))
  let leftover = total - shares.reduce((sum, share) => sum + share, 0)
  const order = weights
    .map((weight, index) => ({ weight, index }))
    .sort((a, b) => b.weight - a.weight || a.index - b.index)
  let cursor = 0
  while (leftover > 0) {
    shares[order[cursor % order.length].index] += 1
    leftover -= 1
    cursor += 1
  }
  return shares
}

function registrationSportShares(registration: Registration): number[] {
  const fees = getFees()
  const weights = registration.sports.map((sport) => {
    const fee = fees[sport.sportId] ?? 0
    if (sport.sportId === 'turf' || sport.sportId === 'overarm') return Math.max(fee, 1)
    return Math.max(0, fee) * seatWeight(sport.format)
  })
  return splitReceipt(registration.amount || 0, weights)
}

type SportMoney = { online: number; cash: number }

function collectBySport(regs: Registration[]): Map<string, SportMoney> {
  const fees = getFees()
  const totals = new Map<string, SportMoney>()
  for (const id of [...ALL_SPORT_IDS, 'turf', 'overarm']) totals.set(id, { online: 0, cash: 0 })
  for (const reg of regs) {
    const mode = reg.payMode === 'online' ? 'online' : reg.payMode === 'cash' ? 'cash' : ''
    if (!mode) continue
    const sports = reg.sports.filter((sport) => totals.has(sport.sportId))
    if (!sports.length) continue
    const weights = sports.map((sport) => {
      const fee = fees[sport.sportId] ?? 0
      if (sport.sportId === 'turf' || sport.sportId === 'overarm') return Math.max(fee, 1)
      return Math.max(0, fee) * seatWeight(sport.format)
    })
    const shares = splitReceipt(reg.amount || 0, weights)
    sports.forEach((sport, index) => {
      const bucket = totals.get(sport.sportId)
      if (bucket) bucket[mode] += shares[index] || 0
    })
  }
  return totals
}

function rowHtml(row: FlatRow, index: number): string {
  const r = row.registration
  const s = row.sport
  const key = rowKey(r.id, s?.sportId)
  const checked = selectedKeys.has(key)
  const status = s?.status ?? ''
  const statusClass =
    status === 'waiting'
      ? 'is-waiting'
      : status === 'confirmed'
        ? 'is-confirmed'
        : ''

  return `
    <tr class="${statusClass ? `row-${status}` : ''}" data-row-key="${escapeHtml(key)}">
      <td class="col-check">
        <input type="checkbox" class="admin-check" data-select-row="${escapeHtml(key)}" ${checked ? 'checked' : ''} aria-label="Select row" />
      </td>
      <td class="col-num">${index + 1}</td>
      <td class="col-seat"><span class="status-pill ${statusClass}">${escapeHtml(statusLabel(row))}</span></td>
      <td class="col-sport">
        <div class="stack-cell">
          <strong>${s ? escapeHtml(s.skill ? `${sportLabel(s.sportId)} · ${s.skill}` : sportLabel(s.sportId)) : '—'}</strong>
          <span class="cell-meta">${escapeHtml([eventById(r.event).title, genderLabel(r.gender), s ? formatLabel(s.format, s.sportId) : ''].filter(Boolean).join(' · '))}</span>
        </div>
      </td>
      <td>
        <div class="stack-cell">
          <strong>${escapeHtml(r.fullName || '—')}</strong>
          <span class="cell-meta">${escapeHtml([r.mobile, r.location].filter(Boolean).join(' · ') || '—')}</span>
        </div>
      </td>
      <td>${playerDetailCell(row, 'player1')}</td>
      <td>${playerDetailCell(row, 'player2')}</td>
      <td class="col-ref">
        <div class="ref-line">
          <code>${escapeHtml(r.receiptNo || r.id)}</code>
          <button type="button" class="btn btn-ghost btn-compact" data-preview-receipt="${escapeHtml(r.receiptNo || r.id)}">View PDF</button>
        </div>
        ${uploadLink(s?.photoUrl, 'Player photo')}
        ${uploadLink(r.paymentShotUrl, 'Payment screenshot')}
      </td>
      <td>
        <div class="stack-cell">
          <strong>${escapeHtml(payModeLabel(r.payMode) || '—')}</strong>
          ${r.payMode === 'cash' ? `<span class="cell-meta">${escapeHtml(collectorName(row))}</span>` : ''}
        </div>
      </td>
      <td class="col-when">${escapeHtml(formatWhen(r.createdAt))}</td>
      <td class="col-actions">
        <button type="button" class="btn btn-ghost btn-table" data-edit-row="${escapeHtml(key)}" ${tableBusy ? 'disabled' : ''}>${withIcon(iconEdit(), 'Edit')}</button>
        <button type="button" class="btn btn-ghost btn-table btn-danger" data-delete-row="${escapeHtml(key)}" ${tableBusy ? 'disabled' : ''}>${withIcon(iconTrash(), 'Delete')}</button>
      </td>
    </tr>
  `
}

function editModalHtml(): string {
  if (!editTarget) return ''
  const reg = getRegistrations().find((r) => r.id === editTarget!.regId)
  if (!reg) return ''
  const sport =
    editTarget.sportId != null
      ? reg.sports.find((s) => s.sportId === editTarget!.sportId) ?? null
      : null

  return `
    <div class="admin-modal-backdrop" data-close-edit-backdrop>
      <div class="admin-modal" role="dialog" aria-modal="true" aria-labelledby="admin-edit-title">
        <div class="admin-modal-head">
          <h3 id="admin-edit-title">Edit registration</h3>
          <button type="button" class="btn btn-ghost" data-admin="close-edit">Close</button>
        </div>
        <form class="admin-edit-form" data-edit-form>
          <input type="hidden" name="regId" value="${escapeHtml(reg.id)}" />
          <input type="hidden" name="sportId" value="${escapeHtml(sport?.sportId ?? '')}" />
          <div class="admin-edit-grid">
            <label>Full name
              <input name="fullName" type="text" required value="${escapeHtml(reg.fullName)}" />
            </label>
            <label>Contact mobile
              <input name="mobile" type="tel" value="${escapeHtml(reg.mobile)}" />
            </label>
            <label>Location
              <input name="location" type="text" value="${escapeHtml(reg.location)}" />
            </label>
            <label>Gender
              <select name="gender">
                <option value="male" ${reg.gender === 'male' ? 'selected' : ''}>Male</option>
                <option value="female" ${reg.gender === 'female' ? 'selected' : ''}>Female</option>
              </select>
            </label>
            ${
              sport
                ? `
            <label>Sport
              <input type="text" value="${escapeHtml(sportLabel(sport.sportId))}" disabled />
            </label>
            <label>Format
              ${
                sport.sportId === 'turf' || sport.sportId === 'overarm'
                  ? `<input type="text" value="Team" disabled />`
                  : `<select name="format">
                <option value="single" ${sport.format !== 'double' ? 'selected' : ''}>Singles / Team</option>
                <option value="double" ${sport.format === 'double' ? 'selected' : ''}>Doubles</option>
              </select>`
              }
            </label>
            ${
              sport.sportId === 'turf' || sport.sportId === 'overarm'
                ? `<label>Skill
              <select name="skill">
                <option value="batsman" ${sport.skill === 'batsman' ? 'selected' : ''}>Batsman</option>
                <option value="bowler" ${sport.skill === 'bowler' ? 'selected' : ''}>Bowler</option>
                <option value="allrounder" ${sport.skill === 'allrounder' ? 'selected' : ''}>All Rounder</option>
              </select>
            </label>`
                : ''
            }
            <label>Player 1 name
              <input name="player1Name" type="text" value="${escapeHtml(sport.player1Name ?? '')}" />
            </label>
            <label>Player 1 mobile
              <input name="player1Mobile" type="tel" maxlength="10" value="${escapeHtml(sport.player1Mobile ?? '')}" />
            </label>
            <label>Player 1 age
              <input name="player1Age" type="number" min="${getSportAgeLimit(sport.sportId).minAge}" max="${getSportAgeLimit(sport.sportId).maxAge}" value="${escapeHtml(sport.player1Age != null ? String(sport.player1Age) : '')}" />
            </label>
            <label>Player 2 name
              <input name="player2Name" type="text" value="${escapeHtml(sport.player2Name ?? '')}" />
            </label>
            <label>Player 2 mobile
              <input name="player2Mobile" type="tel" maxlength="10" value="${escapeHtml(sport.player2Mobile ?? '')}" />
            </label>
            <label>Player 2 age
              <input name="player2Age" type="number" min="${getSportAgeLimit(sport.sportId).minAge}" max="${getSportAgeLimit(sport.sportId).maxAge}" value="${escapeHtml(sport.player2Age != null ? String(sport.player2Age) : '')}" />
            </label>
            `
                : ''
            }
          </div>
          <div class="admin-modal-actions">
            <button type="button" class="btn btn-ghost" data-admin="close-edit">Cancel</button>
            <button type="submit" class="btn btn-gold" ${tableBusy ? 'disabled' : ''}>Save changes</button>
          </div>
        </form>
      </div>
    </div>
  `
}

async function removeSportOrRegistration(
  regId: string,
  sportId: SeatSportId | null,
): Promise<void> {
  const reg = getRegistrations().find((r) => r.id === regId)
  if (!reg) return

  if (!sportId || reg.sports.length <= 1) {
    await deleteRegistration(regId)
    return
  }

  const nextSports = reg.sports.filter((s) => s.sportId !== sportId)
  if (!nextSports.length) {
    await deleteRegistration(regId)
    return
  }

  await updateRegistration({ ...reg, sports: nextSports })
}

async function afterTableChange(
  root: HTMLElement,
  message: string,
): Promise<void> {
  await Promise.all([
    refreshRegistrations(),
    refreshCapacities(),
    refreshCricketCapacities(),
    refreshAgeLimits(),
    refreshFees(),
    refreshSportAvailability(),
  ])
  syncCapacityDraftFromLive()
  syncCricketDraftFromLive()
  syncAgeDraftFromLive()
  syncFeeDraftFromLive()
  syncAvailabilityDraftFromLive()
  tableMessage = message
  tableError = ''
  tableBusy = false
  renderAdmin(root)
}

function playerDetailCell(row: FlatRow, slot: 'player1' | 'player2'): string {
  const sport = row.sport
  const name =
    slot === 'player1' ? sport?.player1Name?.trim() : sport?.player2Name?.trim()
  const mobile =
    slot === 'player1' ? sport?.player1Mobile?.trim() : sport?.player2Mobile?.trim()
  const age = slot === 'player1' ? sport?.player1Age : sport?.player2Age
  if (!name && !mobile && age == null) return '<span class="cell-muted">—</span>'
  const meta = [mobile, age != null ? `${age} yrs` : ''].filter(Boolean).join(' · ')
  const remove =
    sport?.format === 'double' && name
      ? `<button type="button" class="btn btn-ghost btn-table btn-danger" data-drop-player="${slot}" data-drop-row="${escapeHtml(rowKey(row.registration.id, sport.sportId))}">Remove</button>`
      : ''
  return `<div class="player-cell"><strong>${escapeHtml(name || '—')}</strong>${meta ? `<span class="cell-meta">${escapeHtml(meta)}</span>` : ''}${remove}</div>`
}

async function dropDoublesPlayer(
  regId: string,
  sportId: SeatSportId,
  slot: 'player1' | 'player2',
): Promise<string> {
  const reg = getRegistrations().find((item) => item.id === regId)
  const sport = reg?.sports.find((item) => item.sportId === sportId)
  if (!reg || !sport || sport.format !== 'double') {
    throw new Error('This entry is not a doubles pair')
  }
  const removed =
    (slot === 'player1' ? sport.player1Name : sport.player2Name)?.trim() ||
    (slot === 'player1' ? 'Player 1' : 'Player 2')
  const kept =
    slot === 'player1'
      ? {
          player1Name: sport.player2Name,
          player1Mobile: sport.player2Mobile,
          player1Age: sport.player2Age,
        }
      : {
          player1Name: sport.player1Name,
          player1Mobile: sport.player1Mobile,
          player1Age: sport.player1Age,
        }
  const nextSport: SelectedSport = {
    ...sport,
    format: 'single',
    player1Name: kept.player1Name,
    player1Mobile: kept.player1Mobile,
    player1Age: kept.player1Age,
    player2Name: undefined,
    player2Mobile: undefined,
    player2Age: undefined,
  }
  await updateRegistration({
    ...reg,
    sports: reg.sports.map((item) => (item.sportId === sportId ? nextSport : item)),
  })
  return removed
}

function skillLabel(skill: string | undefined): string {
  if (skill === 'batsman') return 'Batsman'
  if (skill === 'bowler') return 'Bowler'
  if (skill === 'allrounder') return 'All Rounder'
  return skill ?? ''
}

function payModeLabel(mode: Registration['payMode']): string {
  if (mode === 'online') return 'Online'
  if (mode === 'cash') return 'Cash'
  return ''
}

type ExcelCell = string | { text: string; href?: string; money?: boolean }

const PRODUCTION_ORIGIN = 'https://chansma-olympics-production.up.railway.app'

function publicOrigin(): string {
  const origin = window.location.origin
  if (!origin || /localhost|127\.0\.0\.1/i.test(origin)) return PRODUCTION_ORIGIN
  return origin.replace(/\/$/, '')
}

function absoluteUploadUrl(url: string | undefined): string {
  if (!url) return ''
  if (/^https?:\/\//i.test(url)) return url
  if (url.startsWith('/')) return `${publicOrigin()}${url}`
  return url
}

function fileLink(url: string | undefined): ExcelCell {
  const href = absoluteUploadUrl(url)
  if (!href) return ''
  return { text: href, href }
}

function buildExcelSheet(headers: string[], body: ExcelCell[][], widths: number[]): WorkSheet {
  const grid: (string | number)[][] = [headers]
  for (const line of body) {
    grid.push(
      line.map((cell) => {
        if (typeof cell === 'string') return cell
        if (cell.money) return Number(cell.text) || 0
        return cell.text
      }),
    )
  }
  const sheet = utils.aoa_to_sheet(grid)
  body.forEach((line, rowIndex) => {
    line.forEach((cell, colIndex) => {
      if (typeof cell === 'string') return
      const ref = utils.encode_cell({ r: rowIndex + 1, c: colIndex })
      const target = sheet[ref]
      if (!target) return
      if (cell.money) target.z = '#,##0'
      if (cell.href) target.l = { Target: cell.href }
    })
  })
  sheet['!cols'] = widths.map((width) => ({ wch: Math.max(12, Math.round(width / 7)) }))
  if (headers.length > 0) {
    const lastCol = utils.encode_col(headers.length - 1)
    const lastRow = Math.max(1, body.length + 1)
    sheet['!autofilter'] = { ref: `A1:${lastCol}${lastRow}` }
  }
  return sheet
}

function playerExportLine(
  row: FlatRow,
  player: { name: string; mobile: string; age: string; partner: string; seat: string },
  amount: ExcelCell,
): ExcelCell[] {
  const registration = row.registration
  const sport = row.sport
  const statusWord =
    sport?.status === 'waiting' ? 'Waiting' : sport?.status === 'confirmed' ? 'Confirmed' : ''
  return [
    sport ? sportLabel(sport.sportId) : '',
    skillLabel(sport?.skill),
    eventById(registration.event).title,
    genderLabel(registration.gender),
    statusWord,
    player.seat,
    sport ? formatLabel(sport.format, sport.sportId) : '',
    player.name,
    player.mobile,
    player.age,
    player.partner,
    registration.fullName,
    registration.mobile,
    registration.location,
    sport?.fatherName ?? '',
    sport?.grandfatherName ?? '',
    sport?.surname ?? '',
    sport?.birthDate ?? '',
    registration.receiptNo || registration.id,
    payModeLabel(registration.payMode),
    registration.payMode === 'cash' ? registration.paidTo?.trim() || 'Not named' : '',
    amount,
    fileLink(sport?.photoUrl),
    fileLink(registration.paymentShotUrl),
    fileLink(registration.receiptPdfUrl),
    formatWhen(registration.createdAt),
    registration.id,
  ]
}

function playerExportRows(rows: FlatRow[]): ExcelCell[][] {
  const lines: ExcelCell[][] = []
  for (const row of rows) {
    const registration = row.registration
    const sport = row.sport
    const seatStart = row.seatNumber
    const sportIndex = sport ? registration.sports.indexOf(sport) : -1
    const share = sportIndex >= 0 ? registrationSportShares(registration)[sportIndex] || 0 : 0
    const amount: ExcelCell = { text: String(share), money: true }
    if (sport?.format === 'double') {
      const first = sport.player1Name?.trim() || registration.fullName
      const second = sport.player2Name?.trim() || ''
      lines.push(
        playerExportLine(row, {
          name: first,
          mobile: sport.player1Mobile?.trim() || registration.mobile,
          age: sport.player1Age != null ? String(sport.player1Age) : '',
          partner: second,
          seat: seatStart != null ? String(seatStart) : '',
        }, amount),
      )
      if (second) {
        lines.push(
          playerExportLine(row, {
            name: second,
            mobile: sport.player2Mobile?.trim() || '',
            age: sport.player2Age != null ? String(sport.player2Age) : '',
            partner: first,
            seat: seatStart != null ? String(seatStart + 1) : '',
          }, ''),
        )
      }
      continue
    }
    lines.push(
      playerExportLine(row, {
        name: sport?.player1Name?.trim() || registration.fullName,
        mobile: sport?.player1Mobile?.trim() || registration.mobile,
        age: sport?.player1Age != null ? String(sport.player1Age) : '',
        partner: '',
        seat: seatStart != null ? String(seatStart) : '',
      }, amount),
    )
  }
  return lines
}

function paymentExportRows(rows: FlatRow[]): ExcelCell[][] {
  const seen = new Set<string>()
  const lines: ExcelCell[][] = []
  for (const row of rows) {
    const registration = row.registration
    if (seen.has(registration.id)) continue
    seen.add(registration.id)
    const sports = registration.sports.map((sport) => sportLabel(sport.sportId)).join(', ')
    const photos = registration.sports
      .map((sport) => absoluteUploadUrl(sport.photoUrl))
      .filter(Boolean)
      .join(' | ')
    lines.push([
      registration.receiptNo || registration.id,
      registration.fullName,
      registration.mobile,
      registration.location,
      genderLabel(registration.gender),
      sports,
      payModeLabel(registration.payMode),
      registration.payMode === 'cash' ? registration.paidTo?.trim() || 'Not named' : '',
      registration.amount != null ? { text: String(registration.amount), money: true } : '',
      photos,
      fileLink(registration.paymentShotUrl),
      fileLink(registration.receiptPdfUrl),
      formatWhen(registration.createdAt),
      registration.id,
    ])
  }
  return lines
}

function receivedExportRows(rows: FlatRow[]): ExcelCell[][] {
  const regs = uniqueRegistrations(rows)
  const online = regs.filter((reg) => reg.payMode === 'online')
  const cash = regs.filter((reg) => reg.payMode === 'cash')
  const onlineAmount = online.reduce((sum, reg) => sum + (reg.amount || 0), 0)
  const cashAmount = cash.reduce((sum, reg) => sum + (reg.amount || 0), 0)
  const money = (amount: number): ExcelCell => ({ text: String(amount), money: true })
  return [
    ['Online', String(online.length), money(onlineAmount)],
    ['Cash', String(cash.length), money(cashAmount)],
    ['Total', String(online.length + cash.length), money(onlineAmount + cashAmount)],
  ]
}

async function downloadExcel(rows: FlatRow[]): Promise<void> {
  const playerHeaders = [
    'Sport',
    'Skill',
    'Event',
    'Gender',
    'Status',
    'Seat',
    'Format',
    'Player',
    'Mobile',
    'Age',
    'Partner',
    'Contact name',
    'Contact mobile',
    'Location',
    'Father / Spouse',
    'Grandfather',
    'Surname',
    'Birth date',
    'Receipt',
    'Payment',
    'Collected by',
    'Amount',
    'Player photo',
    'Payment screenshot',
    'Receipt PDF',
    'Registered',
    'Registration ID',
  ]
  const paymentHeaders = [
    'Receipt',
    'Name',
    'Mobile',
    'Location',
    'Gender',
    'Sports',
    'Payment',
    'Collected by',
    'Amount',
    'Player photos',
    'Payment screenshot',
    'Receipt PDF',
    'Registered',
    'Registration ID',
  ]
  const workbook = utils.book_new()
  utils.book_append_sheet(
    workbook,
    buildExcelSheet(['Payment', 'Entries', 'Amount'], receivedExportRows(rows), [140, 90, 120]),
    'Received',
  )
  utils.book_append_sheet(
    workbook,
    buildExcelSheet(
      playerHeaders,
      playerExportRows(rows),
      [110, 90, 120, 70, 90, 55, 150, 160, 110, 50, 160, 160, 110, 130, 140, 140, 110, 100, 140, 80, 150, 100, 340, 360, 340, 150, 180],
    ),
    'Players',
  )
  utils.book_append_sheet(
    workbook,
    buildExcelSheet(
      paymentHeaders,
      paymentExportRows(rows),
      [140, 160, 110, 130, 70, 220, 80, 150, 80, 340, 360, 340, 150, 180],
    ),
    'Payments',
  )
  downloadWorkbook(workbook, `chansma-registrations-${new Date().toISOString().slice(0, 10)}.xlsx`)
}

function downloadWorkbook(
  workbook: ReturnType<typeof utils.book_new>,
  filename: string,
): void {
  const output = write(workbook, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer | Uint8Array | number[]
  const bytes =
    output instanceof Uint8Array
      ? new Uint8Array(output.buffer, output.byteOffset, output.byteLength)
      : output instanceof ArrayBuffer
        ? new Uint8Array(output)
        : Uint8Array.from(output)
  const copy = new ArrayBuffer(bytes.byteLength)
  new Uint8Array(copy).set(bytes)
  const blob = new Blob([copy], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

function downloadMasterExcel(registrations: Registration[]): void {
  const full = buildMasterSportList(registrations)
  const report = filterMasterSportList(full, {
    sport: masterSportFilter,
    gender: masterGenderFilter,
    format: masterFormatFilter,
    combo: masterComboFilter,
    side: masterComboSide,
    query: masterSearchQuery,
  })
  const workbook = utils.book_new()
  utils.book_append_sheet(
    workbook,
    buildExcelSheet(
      [
        'Assigned list',
        'Format',
        'Gender',
        'Sr. no',
        'Player',
        'Player mobile',
        'Player age',
        'Player list status',
        'Player registered sports',
        'Partner',
        'Partner mobile',
        'Partner age',
        'Partner list status',
        'Partner registered sports',
      ],
      report.rows.map((row) => [
        row.sportName,
        row.format === 'doubles' ? 'Doubles' : 'Singles',
        row.gender === 'male' ? 'Male' : 'Female',
        row.id,
        row.player.name,
        row.player.mobile || '',
        row.player.age != null ? String(row.player.age) : '',
        masterStatusLabel(row.player.match, row.sportName),
        masterPersonSportsDisplay(row.player),
        row.partner?.name ?? '',
        row.partner?.mobile ?? '',
        row.partner?.age != null ? String(row.partner.age) : '',
        row.partner ? masterStatusLabel(row.partner.match, row.sportName) : '',
        row.partner ? masterPersonSportsDisplay(row.partner) : '',
      ]),
      [110, 80, 70, 70, 160, 110, 60, 140, 180, 160, 110, 60, 140, 180],
    ),
    'Master list',
  )
  utils.book_append_sheet(
    workbook,
    buildExcelSheet(
      ['Registered sports combination', 'People', 'Sports count'],
      report.comboOptions.map((item) => [
        item.label,
        String(item.people),
        item.size ? String(item.size) : '',
      ]),
      [220, 80, 90],
    ),
    'Combinations',
  )
  utils.book_append_sheet(
    workbook,
    buildExcelSheet(
      ['Sport', 'Gender', 'Name', 'Mobile'],
      report.unassigned.map((player) => [
        player.sportName,
        player.gender === 'male' ? 'Male' : 'Female',
        player.name,
        player.mobile,
      ]),
      [110, 70, 180, 110],
    ),
    'Unassigned sport only',
  )
  const stamp = new Date().toISOString().slice(0, 10)
  downloadWorkbook(workbook, `chansma-master-list-${stamp}.xlsx`)
}

function downloadCombinationsExcel(registrations: Registration[], query: string): void {
  const allPlayers = collectIndoorPlayers(registrations)
  const players = filterIndoorPlayers(allPlayers, query)
  const report = groupIndoorPlayers(players)
  const workbook = utils.book_new()
  const summaryRows: ExcelCell[][] = report.sizes.map((size) => {
    const counts = indoorComboCounts(size.combos.flatMap((combo) => combo.players))
    return [
      size.word,
      String(counts.players),
      String(counts.male),
      String(counts.female),
      String(counts.mixed),
      String(size.combos.length),
    ]
  })
  const all = indoorComboCounts(players)
  summaryRows.push([
    'All indoor players',
    String(all.players),
    String(all.male),
    String(all.female),
    String(all.mixed),
    String(report.sizes.reduce((sum, size) => sum + size.combos.length, 0)),
  ])
  utils.book_append_sheet(
    workbook,
    buildExcelSheet(
      ['Group', 'Players', 'Male', 'Female', 'Male and female', 'Combinations'],
      summaryRows,
      [140, 80, 70, 70, 110, 100],
    ),
    'Summary',
  )
  utils.book_append_sheet(
    workbook,
    buildExcelSheet(
      ['Sports combination', 'Sports count', 'Players', 'Male', 'Female', 'Male and female'],
      report.sizes.flatMap((size) =>
        size.combos.map((combo) => {
          const counts = indoorComboCounts(combo.players)
          return [
            combo.label,
            String(combo.sports.length),
            String(counts.players),
            String(counts.male),
            String(counts.female),
            String(counts.mixed),
          ]
        }),
      ),
      [240, 90, 80, 70, 70, 110],
    ),
    'By combination',
  )
  utils.book_append_sheet(
    workbook,
    buildExcelSheet(
      ['Sports combination', 'Sports count', 'Name', 'Mobile', 'Gender'],
      report.sizes.flatMap((size) =>
        size.combos.flatMap((combo) =>
          combo.players.map((player) => [
            combo.label,
            String(combo.sports.length),
            player.name,
            player.mobile,
            indoorGenderLabel(player.gender),
          ]),
        ),
      ),
      [240, 90, 180, 110, 90],
    ),
    'Players',
  )
  const stamp = new Date().toISOString().slice(0, 10)
  downloadWorkbook(workbook, `chansma-combinations-${stamp}.xlsx`)
}

function filterChip(
  label: string,
  active: boolean,
  attrs: string,
): string {
  return `<button type="button" class="filter-chip${active ? ' is-active' : ''}" ${attrs}>${escapeHtml(label)}</button>`
}

function receiptsStoreHtml(items: ReceiptStoreItem[]): string {
  if (items.length === 0) {
    return `<p class="admin-empty-copy">No saved receipts yet. After a player downloads their PDF, it is stored here for preview and download.</p>`
  }
  return `
    <div class="receipt-store">
      ${items
        .map((item) => {
          const paid =
            item.payMode === 'cash'
              ? `Cash · ${item.paidTo || '—'}`
              : item.payMode === 'online'
                ? `Online${item.amount ? ` · ₹${item.amount}` : ''}`
                : item.amount
                  ? `₹${item.amount}`
                  : '—'
          const thumb = item.paymentShotUrl
            ? `<img src="${escapeHtml(item.paymentShotUrl)}" alt="" />`
            : `<span class="receipt-store-blank">${item.receiptPdfUrl ? 'PDF' : 'No file'}</span>`
          return `
            <article class="receipt-store-card">
              <button type="button" class="receipt-store-thumb" data-preview-receipt="${escapeHtml(item.key)}" aria-label="Open receipt ${escapeHtml(item.receiptNo)}">
                ${thumb}
              </button>
              <div class="receipt-store-copy">
                <p class="receipt-store-no">${escapeHtml(item.receiptNo)}</p>
                <p>${escapeHtml(item.names.join(' · ') || '—')}</p>
                <p>${escapeHtml(item.sports.join(', ') || '—')}</p>
                <p>${escapeHtml(paid)} · ${escapeHtml(formatWhen(item.createdAt))}</p>
                <div class="receipt-store-actions">
                  <button type="button" class="btn btn-ghost btn-compact" data-preview-receipt="${escapeHtml(item.key)}">View full</button>
                  ${
                    item.receiptPdfUrl
                      ? `<a class="btn btn-gold btn-compact" href="${escapeHtml(item.receiptPdfUrl)}" download="${escapeHtml(item.receiptNo)}.pdf">Download PDF</a>`
                      : `<span class="receipt-store-missing">PDF not stored</span>`
                  }
                </div>
              </div>
            </article>`
        })
        .join('')}
    </div>`
}

function receiptPreviewHtml(item: ReceiptStoreItem | null): string {
  if (!item) return ''
  const paid =
    item.payMode === 'cash'
      ? `Cash · ${item.paidTo || '—'}`
      : item.payMode === 'online'
        ? 'Online · UPI / bank'
        : '—'
  return `
    <div class="admin-preview-backdrop" data-close-preview-backdrop>
      <div class="admin-preview" role="dialog" aria-modal="true" aria-labelledby="admin-preview-title">
        <div class="admin-preview-head">
          <div>
            <h3 id="admin-preview-title">Receipt ${escapeHtml(item.receiptNo)}</h3>
            <p>${escapeHtml(item.names.join(' · ') || '—')} · ${escapeHtml(paid)} · ${escapeHtml(formatWhen(item.createdAt))}</p>
          </div>
          <div class="admin-preview-tools">
            ${
              item.receiptPdfUrl
                ? `<a class="btn btn-gold" href="${escapeHtml(item.receiptPdfUrl)}" download="${escapeHtml(item.receiptNo)}.pdf">${withIcon(iconDownload(), 'Download PDF')}</a>`
                : ''
            }
            <button type="button" class="btn btn-ghost" data-admin="close-preview">Close</button>
          </div>
        </div>
        <div class="admin-preview-body">
          ${
            item.receiptPdfUrl
              ? `<iframe class="admin-preview-pdf" title="Receipt PDF" src="${escapeHtml(item.receiptPdfUrl)}"></iframe>`
              : `<p class="admin-empty-copy">This registration was saved before receipt PDFs were stored. The payment screenshot is below if one was uploaded.</p>`
          }
          ${
            item.paymentShotUrl
              ? `<figure class="admin-preview-shot"><img src="${escapeHtml(item.paymentShotUrl)}" alt="Payment screenshot" /><figcaption>Payment screenshot</figcaption></figure>`
              : ''
          }
        </div>
      </div>
    </div>`
}

function adminAccordion(
  id: AdminFoldId,
  title: string,
  sub: string,
  inner: string,
  extraClass = '',
): string {
  return `
    <details class="capacity-panel admin-fold ${extraClass}" data-admin-fold="${id}"${adminFolds.has(id) ? ' open' : ''}>
      <summary class="admin-fold-summary">
        <div class="capacity-intro">
          <p class="capacity-kicker">Live settings</p>
          <h2 class="capacity-title">${title}</h2>
          <p class="capacity-sub">${sub}</p>
        </div>
      </summary>
      <div class="admin-fold-body">
        ${inner}
      </div>
    </details>`
}
let searchQuery = ''
let sportFilter: SportFilter = 'all'
let genderFilter: GenderFilter = 'all'
let statusFilter: StatusFilter = 'all'
let payFilter: PayFilter = 'all'
let collectorFilter = 'all'
let adminView:
  | 'registrations'
  | 'receipts'
  | 'combinations'
  | 'badminton-pairs'
  | 'badminton-pairs-female'
  | 'tt-pairs'
  | 'tt-pairs-female'
  | 'pb-pairs'
  | 'pb-pairs-female'
  | 'carrom-singles'
  | 'carrom-singles-female'
  | 'chess-singles'
  | 'chess-singles-female'
  | 'master-list' = 'registrations'
let masterSportFilter: MasterSportFilter = 'all'
let masterGenderFilter: MasterGenderFilter = 'all'
let masterFormatFilter: MasterFormatFilter = 'all'
let masterComboFilter: MasterComboFilter = 'all'
let masterComboSide: MasterComboSide = 'any'
let masterSearchQuery = ''
let masterSearchCaret: number | null = null
let previewReceiptKey: string | null = null
type AdminFoldId = 'availability' | 'slots' | 'ages' | 'fees'
const adminFolds = new Set<AdminFoldId>()
let unsubRealtime: (() => void) | null = null
let adminRoot: HTMLElement | null = null
let realtimeRefreshTimer: number | null = null

function scheduleAdminRealtimeRefresh(): void {
  if (realtimeRefreshTimer !== null) return
  realtimeRefreshTimer = window.setTimeout(() => {
    realtimeRefreshTimer = null
    if (!adminRoot || !isAdminRoute()) return
    const editingCap = adminRoot.querySelector('[data-cap-sport]:focus')
    const editingAge = adminRoot.querySelector('[data-age-sport]:focus')
    if (!editingCap) syncCapacityDraftFromLive()
    if (!editingAge) syncAgeDraftFromLive()
    renderAdmin(adminRoot)
  }, 100)
}

function ensureAdminRealtime(root: HTMLElement): void {
  adminRoot = root
  if (unsubRealtime) return
  unsubRealtime = onRealtimeUpdate(() => {
    scheduleAdminRealtimeRefresh()
  })
}

export function destroyAdmin(): void {
  if (realtimeRefreshTimer !== null) {
    window.clearTimeout(realtimeRefreshTimer)
    realtimeRefreshTimer = null
  }
  unsubRealtime?.()
  unsubRealtime = null
  adminRoot = null
}

function renderLogin(root: HTMLElement): void {
  root.innerHTML = `
    <a class="nav-corner nav-corner-left" href="#/">${iconArrowLeft()} Form</a>
    <div class="shell">
      <header class="brand">
        <img class="brand-logo" src="/chanasma-logo.png" alt="શ્રી ચાણસ્મા જૈન યુવા યુથ" />
        <h1><span class="brand-place">CHANASMA</span><span class="brand-olympic">OLYMPIC</span></h1>
        <div class="olympic-rings" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span></div>
        <p>Admin sign in</p>
        <div class="brand-sponsor"><span>Event partner</span><span class="sponsor-lockup"><span class="sponsor-mark"><img class="sponsor-logo" src="/rayson-mark.png" alt="" /></span><strong class="sponsor-name">RAYSON JEWELS LLP<small>(MATUSHREE KANTABEN NAROTTAMDAS SHAH PARIVAR)</small></strong></span></div>
      </header>
      <main class="panel">
        <div class="panel-body">
          <form class="admin-login" data-admin-login>
            <h2 class="step-title">Admin login</h2>
            <p class="step-sub">Enter the username and password to open the dashboard.</p>
            ${
              !adminAuthChecked
                ? `<p class="step-sub">Checking your session…</p>`
                : ''
            }
            ${
              loginError
                ? `<div class="alert is-error">${escapeHtml(loginError)}</div>`
                : ''
            }
            <div class="field">
              <label for="admin-username">Username</label>
              <input id="admin-username" name="username" type="text" autocomplete="username" required ${loginBusy ? 'disabled' : ''} />
            </div>
            <div class="field">
              <label for="admin-password">Password</label>
              <input id="admin-password" name="password" type="password" autocomplete="current-password" required ${loginBusy ? 'disabled' : ''} />
            </div>
            <div class="actions">
              <button type="submit" class="btn btn-gold" ${loginBusy || !adminAuthChecked ? 'disabled' : ''}>
                ${loginBusy ? 'Signing in…' : 'Sign in'}
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  `

  root.querySelector<HTMLFormElement>('[data-admin-login]')?.addEventListener('submit', (event) => {
    event.preventDefault()
    const form = event.currentTarget
    if (!(form instanceof HTMLFormElement)) return
    const data = new FormData(form)
    const username = String(data.get('username') || '').trim()
    const password = String(data.get('password') || '')
    loginBusy = true
    loginError = ''
    renderLogin(root)
    void loginAdmin(username, password)
      .then(async () => {
        adminAuthed = true
        adminAuthChecked = true
        loginBusy = false
        await Promise.all([
          refreshRegistrations(),
          refreshCapacities(),
          refreshAgeLimits(),
          refreshSportAvailability(),
        ])
        syncAvailabilityDraftFromLive()
        renderAdmin(root)
      })
      .catch((error) => {
        adminAuthed = false
        loginBusy = false
        loginError =
          error instanceof Error ? error.message : 'Incorrect username or password'
        renderLogin(root)
      })
  })
}

function ensureAdminSession(root: HTMLElement): void {
  if (adminAuthed || sessionCheck || !getAdminToken()) return
  sessionCheck = adminSessionOk()
    .then((ok) => {
      adminAuthed = ok
      adminAuthChecked = true
      sessionCheck = null
      if (isAdminRoute()) renderAdmin(root)
    })
    .catch(() => {
      adminAuthed = false
      adminAuthChecked = true
      sessionCheck = null
      clearAdminToken()
      if (isAdminRoute()) renderLogin(root)
    })
}

function combinationsHtml(registrations: Registration[], query: string): string {
  const allPlayers = collectIndoorPlayers(registrations)
  const players = filterIndoorPlayers(allPlayers, query)
  const report = groupIndoorPlayers(players)
  const all = indoorComboCounts(players)
  const summaryRows = report.sizes.map((size) => {
    const counts = indoorComboCounts(size.combos.flatMap((combo) => combo.players))
    return { label: size.word, counts, combos: size.combos.length }
  })
  const countCells = (counts: ReturnType<typeof indoorComboCounts>): string =>
    `<td>${counts.players}</td><td>${counts.male}</td><td>${counts.female}</td><td>${counts.mixed}</td>`

  return `
        <section class="summary-panel combo-panel">
          <div class="summary-head">
            <h2>Indoor combinations</h2>
            <p>Each player is the mobile number on player 1 or player 2. The contact number on the entry is not used. A doubles partner is a separate player. Football, turf cricket, and overarm cricket are not included.</p>
            ${
              query.trim()
                ? `<p>Showing ${players.length} of ${allPlayers.length} players.</p>`
                : ''
            }
          </div>
          ${
            players.length
              ? `
          <div class="collector-table-wrap summary-table-wrap">
            <table class="collector-table summary-table">
              <thead>
                <tr>
                  <th scope="col">Group</th>
                  <th scope="col">Players</th>
                  <th scope="col">Male</th>
                  <th scope="col">Female</th>
                  <th scope="col">Male and female</th>
                  <th scope="col">Combinations</th>
                </tr>
              </thead>
              <tbody>
                ${summaryRows
                  .map(
                    (row) => `
                <tr>
                  <th scope="row">${escapeHtml(row.label)}</th>
                  ${countCells(row.counts)}
                  <td>${row.combos}</td>
                </tr>`,
                  )
                  .join('')}
                <tr class="summary-total">
                  <th scope="row">All indoor players</th>
                  ${countCells(all)}
                  <td>${report.sizes.reduce((sum, size) => sum + size.combos.length, 0)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          ${report.sizes
            .map((size) => {
              const sizeCounts = indoorComboCounts(size.combos.flatMap((combo) => combo.players))
              return `
          <section class="combo-size">
            <h3>${escapeHtml(size.title)}</h3>
            <div class="collector-table-wrap summary-table-wrap">
              <table class="collector-table summary-table">
                <thead>
                  <tr>
                    <th scope="col">Sports</th>
                    <th scope="col">Players</th>
                    <th scope="col">Male</th>
                    <th scope="col">Female</th>
                    <th scope="col">Male and female</th>
                  </tr>
                </thead>
                <tbody>
                  ${size.combos
                    .map((combo) => {
                      const counts = indoorComboCounts(combo.players)
                      return `
                  <tr>
                    <th scope="row">${escapeHtml(combo.label)}</th>
                    ${countCells(counts)}
                  </tr>`
                    })
                    .join('')}
                  <tr class="summary-total">
                    <th scope="row">${escapeHtml(size.title)}</th>
                    ${countCells(sizeCounts)}
                  </tr>
                </tbody>
              </table>
            </div>
            ${size.combos
              .map((combo) => {
                const counts = indoorComboCounts(combo.players)
                return `
            <div class="combo-player-block">
              <h4>${escapeHtml(combo.label)} (${counts.players} · male ${counts.male} · female ${counts.female}${counts.mixed ? ` · male and female ${counts.mixed}` : ''})</h4>
              <div class="collector-table-wrap summary-table-wrap combo-players">
                <table class="collector-table summary-table">
                  <thead>
                    <tr>
                      <th scope="col">Name</th>
                      <th scope="col">Mobile</th>
                      <th scope="col">Gender</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${combo.players
                      .map(
                        (player) => `
                    <tr>
                      <th scope="row">${escapeHtml(player.name)}</th>
                      <td>${escapeHtml(player.mobile)}</td>
                      <td>${escapeHtml(indoorGenderLabel(player.gender))}</td>
                    </tr>`,
                      )
                      .join('')}
                  </tbody>
                </table>
              </div>
            </div>`
              })
              .join('')}
          </section>`
            })
            .join('')}`
              : `<p class="filter-hint">No indoor players match this search.</p>`
          }
        </section>`
}

function badmintonPersonCells(person: BadmintonMatchedPerson): string {
  const matchClass =
    person.match === 'badminton-only'
      ? 'bm-match-only'
      : person.match === 'multi-sport'
        ? 'bm-match-multi'
        : person.match === 'not-found'
          ? 'bm-match-missing'
          : 'bm-match-other'
  return `
                      <td>${escapeHtml(person.name)}</td>
                      <td>${escapeHtml(person.mobile || '—')}</td>
                      <td>${person.age}</td>
                      <td class="${matchClass}">${escapeHtml(badmintonMatchLabel(person.match))}</td>
                      <td>${escapeHtml(person.sportsLabel)}</td>`
}

function badmintonPairsSectionHtml(
  report: BadmintonPartnerReport,
  query: string,
  opts: { title: string; rangeLabel: string; genderWord: string },
): string {
  const pairs = filterBadmintonPairs(report.pairs, query)
  const unassigned = filterIndoorPlayersByQuery(report.badmintonOnlyUnassigned, query)
  const searching = Boolean(query.trim())

  return `
        <section class="summary-panel combo-panel badminton-pairs-panel">
          <div class="summary-head">
            <h2>${escapeHtml(opts.title)}</h2>
            <p>Organizer-assigned ${escapeHtml(opts.genderWord)} doubles partners (${escapeHtml(opts.rangeLabel)}). Status is checked against indoor registrations by mobile. Badminton-only means that mobile is registered for badminton and no other indoor sport.</p>
            ${
              searching
                ? `<p>Showing ${pairs.length} of ${report.counts.pairs} pairs.</p>`
                : ''
            }
          </div>
          <div class="collector-table-wrap summary-table-wrap">
            <table class="collector-table summary-table">
              <thead>
                <tr>
                  <th scope="col">Group</th>
                  <th scope="col">Count</th>
                </tr>
              </thead>
              <tbody>
                <tr><th scope="row">Assigned pairs</th><td>${report.counts.pairs}</td></tr>
                <tr><th scope="row">Assigned people</th><td>${report.counts.people}</td></tr>
                <tr><th scope="row">Badminton only</th><td>${report.counts.badmintonOnly}</td></tr>
                <tr><th scope="row">Also other sports</th><td>${report.counts.multiSport}</td></tr>
                <tr><th scope="row">Registered, no badminton</th><td>${report.counts.noBadminton}</td></tr>
                <tr><th scope="row">Not in registrations</th><td>${report.counts.notFound}</td></tr>
                <tr class="summary-total"><th scope="row">${escapeHtml(opts.genderWord)} badminton-only not in this list</th><td>${report.counts.unassignedBadmintonOnly}</td></tr>
              </tbody>
            </table>
          </div>

          <div class="collector-table-wrap summary-table-wrap combo-players">
            <table class="collector-table summary-table">
              <thead>
                <tr>
                  <th scope="col">Sr. no</th>
                  <th scope="col">Player 1</th>
                  <th scope="col">Contact</th>
                  <th scope="col">Age</th>
                  <th scope="col">Status</th>
                  <th scope="col">Sports</th>
                  <th scope="col">Partner</th>
                  <th scope="col">Contact</th>
                  <th scope="col">Age</th>
                  <th scope="col">Status</th>
                  <th scope="col">Sports</th>
                </tr>
              </thead>
              <tbody>
                ${
                  pairs.length
                    ? pairs
                        .map(
                          (pair) => `
                <tr>
                  <th scope="row">${escapeHtml(pair.id)}</th>
                  ${badmintonPersonCells(pair.player1)}
                  ${badmintonPersonCells(pair.player2)}
                </tr>`,
                        )
                        .join('')
                    : `<tr><td colspan="11" class="cell-muted">No pairs match this search.</td></tr>`
                }
              </tbody>
            </table>
          </div>

          <section class="combo-size">
            <h3>${escapeHtml(opts.genderWord)} badminton only — not assigned yet (${unassigned.length}${
              searching ? ` of ${report.counts.unassignedBadmintonOnly}` : ''
            })</h3>
            <p>These ${escapeHtml(opts.genderWord.toLowerCase())} indoor players are registered for badminton only and are not in ${escapeHtml(opts.rangeLabel)}.</p>
            ${
              unassigned.length
                ? `
            <div class="collector-table-wrap summary-table-wrap combo-players">
              <table class="collector-table summary-table">
                <thead>
                  <tr>
                    <th scope="col">Name</th>
                    <th scope="col">Mobile</th>
                    <th scope="col">Gender</th>
                  </tr>
                </thead>
                <tbody>
                  ${unassigned
                    .map(
                      (player) => `
                  <tr>
                    <th scope="row">${escapeHtml(player.name)}</th>
                    <td>${escapeHtml(player.mobile)}</td>
                    <td>${escapeHtml(indoorGenderLabel(player.gender))}</td>
                  </tr>`,
                    )
                    .join('')}
                </tbody>
              </table>
            </div>`
                : `<p class="filter-hint">${searching ? 'No unassigned badminton-only players match this search.' : `Every ${opts.genderWord.toLowerCase()} badminton-only player is already in the assigned list.`}</p>`
            }
          </section>
        </section>`
}

function badmintonPairsHtml(registrations: Registration[], query: string): string {
  return badmintonPairsSectionHtml(buildMaleBadmintonPartnerReport(registrations), query, {
    title: 'Badminton pairs — Male',
    rangeLabel: 'BM1–BM27',
    genderWord: 'Male',
  })
}

function badmintonFemalePairsHtml(registrations: Registration[], query: string): string {
  return badmintonPairsSectionHtml(buildFemaleBadmintonPartnerReport(registrations), query, {
    title: 'Badminton pairs — Female',
    rangeLabel: 'BM1–BM15',
    genderWord: 'Female',
  })
}

function sportPartnerPersonCells(person: SportMatchedPerson, sportName: string): string {
  const matchClass =
    person.match === 'sport-only'
      ? 'bm-match-only'
      : person.match === 'multi-sport'
        ? 'bm-match-multi'
        : person.match === 'not-found'
          ? 'bm-match-missing'
          : 'bm-match-other'
  return `
                      <td>${escapeHtml(person.name)}</td>
                      <td>${escapeHtml(person.mobile || '—')}</td>
                      <td>${person.age != null ? person.age : '—'}</td>
                      <td class="${matchClass}">${escapeHtml(sportPartnerMatchLabel(person.match, sportName))}</td>
                      <td>${escapeHtml(person.sportsLabel)}</td>`
}

function sportPartnerPairsSectionHtml(
  report: SportPartnerReport,
  query: string,
  opts: {
    title: string
    rangeLabel: string
    genderWord: string
    sportName: string
  },
): string {
  const pairs = filterSportPairs(report.pairs, query, opts.sportName)
  const unassigned = filterSportIndoorPlayersByQuery(report.sportOnlyUnassigned, query)
  const searching = Boolean(query.trim())
  const sportLower = opts.sportName.toLowerCase()

  return `
        <section class="summary-panel combo-panel badminton-pairs-panel">
          <div class="summary-head">
            <h2>${escapeHtml(opts.title)}</h2>
            <p>Organizer-assigned ${escapeHtml(opts.genderWord)} doubles partners (${escapeHtml(opts.rangeLabel)}). Status is checked against indoor registrations by mobile. ${escapeHtml(opts.sportName)}-only means that mobile is registered for ${escapeHtml(sportLower)} and no other indoor sport (football ignored).</p>
            ${
              searching
                ? `<p>Showing ${pairs.length} of ${report.counts.pairs} pairs.</p>`
                : ''
            }
          </div>
          <div class="collector-table-wrap summary-table-wrap">
            <table class="collector-table summary-table">
              <thead>
                <tr>
                  <th scope="col">Group</th>
                  <th scope="col">Count</th>
                </tr>
              </thead>
              <tbody>
                <tr><th scope="row">Assigned pairs</th><td>${report.counts.pairs}</td></tr>
                <tr><th scope="row">Assigned people</th><td>${report.counts.people}</td></tr>
                <tr><th scope="row">${escapeHtml(opts.sportName)} only</th><td>${report.counts.sportOnly}</td></tr>
                <tr><th scope="row">Also other sports</th><td>${report.counts.multiSport}</td></tr>
                <tr><th scope="row">Registered, no ${escapeHtml(sportLower)}</th><td>${report.counts.noSport}</td></tr>
                <tr><th scope="row">Not in registrations</th><td>${report.counts.notFound}</td></tr>
                <tr class="summary-total"><th scope="row">${escapeHtml(opts.genderWord)} ${escapeHtml(sportLower)}-only not in this list</th><td>${report.counts.unassignedSportOnly}</td></tr>
              </tbody>
            </table>
          </div>

          <div class="collector-table-wrap summary-table-wrap combo-players">
            <table class="collector-table summary-table">
              <thead>
                <tr>
                  <th scope="col">Sr. no</th>
                  <th scope="col">Player 1</th>
                  <th scope="col">Contact</th>
                  <th scope="col">Age</th>
                  <th scope="col">Status</th>
                  <th scope="col">Sports</th>
                  <th scope="col">Partner</th>
                  <th scope="col">Contact</th>
                  <th scope="col">Age</th>
                  <th scope="col">Status</th>
                  <th scope="col">Sports</th>
                </tr>
              </thead>
              <tbody>
                ${
                  pairs.length
                    ? pairs
                        .map(
                          (pair) => `
                <tr>
                  <th scope="row">${escapeHtml(pair.id)}</th>
                  ${sportPartnerPersonCells(pair.player1, opts.sportName)}
                  ${sportPartnerPersonCells(pair.player2, opts.sportName)}
                </tr>`,
                        )
                        .join('')
                    : `<tr><td colspan="11" class="cell-muted">No pairs match this search.</td></tr>`
                }
              </tbody>
            </table>
          </div>

          <section class="combo-size">
            <h3>${escapeHtml(opts.genderWord)} ${escapeHtml(sportLower)} only — not assigned yet (${unassigned.length}${
              searching ? ` of ${report.counts.unassignedSportOnly}` : ''
            })</h3>
            <p>These ${escapeHtml(opts.genderWord.toLowerCase())} indoor players are registered for ${escapeHtml(sportLower)} only and are not in ${escapeHtml(opts.rangeLabel)}.</p>
            ${
              unassigned.length
                ? `
            <div class="collector-table-wrap summary-table-wrap combo-players">
              <table class="collector-table summary-table">
                <thead>
                  <tr>
                    <th scope="col">Name</th>
                    <th scope="col">Mobile</th>
                    <th scope="col">Gender</th>
                  </tr>
                </thead>
                <tbody>
                  ${unassigned
                    .map(
                      (player) => `
                  <tr>
                    <th scope="row">${escapeHtml(player.name)}</th>
                    <td>${escapeHtml(player.mobile)}</td>
                    <td>${escapeHtml(indoorGenderLabel(player.gender))}</td>
                  </tr>`,
                    )
                    .join('')}
                </tbody>
              </table>
            </div>`
                : `<p class="filter-hint">${searching ? `No unassigned ${sportLower}-only players match this search.` : `Every ${opts.genderWord.toLowerCase()} ${sportLower}-only player is already in the assigned list.`}</p>`
            }
          </section>
        </section>`
}

function tableTennisPairsHtml(registrations: Registration[], query: string): string {
  return sportPartnerPairsSectionHtml(buildMaleTableTennisPartnerReport(registrations), query, {
    title: 'Table Tennis pairs — Male',
    rangeLabel: 'TT1–TT10',
    genderWord: 'Male',
    sportName: 'Table Tennis',
  })
}

function tableTennisFemalePairsHtml(registrations: Registration[], query: string): string {
  return sportPartnerPairsSectionHtml(buildFemaleTableTennisPartnerReport(registrations), query, {
    title: 'Table Tennis pairs — Female',
    rangeLabel: 'TT1–TT4',
    genderWord: 'Female',
    sportName: 'Table Tennis',
  })
}

function pickleballPairsHtml(registrations: Registration[], query: string): string {
  return sportPartnerPairsSectionHtml(buildMalePickleballPartnerReport(registrations), query, {
    title: 'Pickleball pairs — Male',
    rangeLabel: 'PB1–PB15',
    genderWord: 'Male',
    sportName: 'Pickleball',
  })
}

function pickleballFemalePairsHtml(registrations: Registration[], query: string): string {
  return sportPartnerPairsSectionHtml(buildFemalePickleballPartnerReport(registrations), query, {
    title: 'Pickleball pairs — Female',
    rangeLabel: 'PB1–PB6',
    genderWord: 'Female',
    sportName: 'Pickleball',
  })
}

function sportSinglesSectionHtml(
  report: SportSinglesReport,
  query: string,
  opts: {
    title: string
    rangeLabel: string
    genderWord: string
    sportName: string
  },
): string {
  const players = filterSportSingles(report.players, query, opts.sportName)
  const unassigned = filterSportIndoorPlayersByQuery(report.sportOnlyUnassigned, query)
  const searching = Boolean(query.trim())
  const sportLower = opts.sportName.toLowerCase()

  return `
        <section class="summary-panel combo-panel badminton-pairs-panel">
          <div class="summary-head">
            <h2>${escapeHtml(opts.title)}</h2>
            <p>Organizer-assigned ${escapeHtml(opts.genderWord)} singles (${escapeHtml(opts.rangeLabel)}). Status is checked against indoor registrations by mobile. ${escapeHtml(opts.sportName)}-only means that mobile is registered for ${escapeHtml(sportLower)} and no other indoor sport (football ignored).</p>
            ${
              searching
                ? `<p>Showing ${players.length} of ${report.counts.players} players.</p>`
                : ''
            }
          </div>
          <div class="collector-table-wrap summary-table-wrap">
            <table class="collector-table summary-table">
              <thead>
                <tr>
                  <th scope="col">Group</th>
                  <th scope="col">Count</th>
                </tr>
              </thead>
              <tbody>
                <tr><th scope="row">Assigned players</th><td>${report.counts.players}</td></tr>
                <tr><th scope="row">${escapeHtml(opts.sportName)} only</th><td>${report.counts.sportOnly}</td></tr>
                <tr><th scope="row">Also other sports</th><td>${report.counts.multiSport}</td></tr>
                <tr><th scope="row">Registered, no ${escapeHtml(sportLower)}</th><td>${report.counts.noSport}</td></tr>
                <tr><th scope="row">Not in registrations</th><td>${report.counts.notFound}</td></tr>
                <tr class="summary-total"><th scope="row">${escapeHtml(opts.genderWord)} ${escapeHtml(sportLower)}-only not in this list</th><td>${report.counts.unassignedSportOnly}</td></tr>
              </tbody>
            </table>
          </div>

          <div class="collector-table-wrap summary-table-wrap combo-players">
            <table class="collector-table summary-table">
              <thead>
                <tr>
                  <th scope="col">Sr. no</th>
                  <th scope="col">Player</th>
                  <th scope="col">Mobile</th>
                  <th scope="col">Age</th>
                  <th scope="col">Status</th>
                  <th scope="col">Sports</th>
                </tr>
              </thead>
              <tbody>
                ${
                  players.length
                    ? players
                        .map(
                          (person) => `
                <tr>
                  <th scope="row">${escapeHtml(person.id)}</th>
                  ${sportPartnerPersonCells(person, opts.sportName)}
                </tr>`,
                        )
                        .join('')
                    : `<tr><td colspan="6" class="cell-muted">No players match this search.</td></tr>`
                }
              </tbody>
            </table>
          </div>

          <section class="combo-size">
            <h3>${escapeHtml(opts.genderWord)} ${escapeHtml(sportLower)} only — not assigned yet (${unassigned.length}${
              searching ? ` of ${report.counts.unassignedSportOnly}` : ''
            })</h3>
            <p>These ${escapeHtml(opts.genderWord.toLowerCase())} indoor players are registered for ${escapeHtml(sportLower)} only and are not in ${escapeHtml(opts.rangeLabel)}.</p>
            ${
              unassigned.length
                ? `
            <div class="collector-table-wrap summary-table-wrap combo-players">
              <table class="collector-table summary-table">
                <thead>
                  <tr>
                    <th scope="col">Name</th>
                    <th scope="col">Mobile</th>
                    <th scope="col">Gender</th>
                  </tr>
                </thead>
                <tbody>
                  ${unassigned
                    .map(
                      (player) => `
                  <tr>
                    <th scope="row">${escapeHtml(player.name)}</th>
                    <td>${escapeHtml(player.mobile)}</td>
                    <td>${escapeHtml(indoorGenderLabel(player.gender))}</td>
                  </tr>`,
                    )
                    .join('')}
                </tbody>
              </table>
            </div>`
                : `<p class="filter-hint">${searching ? `No unassigned ${sportLower}-only players match this search.` : `Every ${opts.genderWord.toLowerCase()} ${sportLower}-only player is already in the assigned list.`}</p>`
            }
          </section>
        </section>`
}

function carromSinglesHtml(registrations: Registration[], query: string): string {
  return sportSinglesSectionHtml(buildMaleCarromSinglesReport(registrations), query, {
    title: 'Carrom singles — Male',
    rangeLabel: 'CR1–CR32',
    genderWord: 'Male',
    sportName: 'Carrom',
  })
}

function carromFemaleSinglesHtml(registrations: Registration[], query: string): string {
  return sportSinglesSectionHtml(buildFemaleCarromSinglesReport(registrations), query, {
    title: 'Carrom singles — Female',
    rangeLabel: 'CR1–CR12',
    genderWord: 'Female',
    sportName: 'Carrom',
  })
}

function chessSinglesHtml(registrations: Registration[], query: string): string {
  return sportSinglesSectionHtml(buildMaleChessSinglesReport(registrations), query, {
    title: 'Chess singles — Male',
    rangeLabel: 'CH1–CH24',
    genderWord: 'Male',
    sportName: 'Chess',
  })
}

function chessFemaleSinglesHtml(registrations: Registration[], query: string): string {
  return sportSinglesSectionHtml(buildFemaleChessSinglesReport(registrations), query, {
    title: 'Chess singles — Female',
    rangeLabel: 'CH1–CH5',
    genderWord: 'Female',
    sportName: 'Chess',
  })
}

function masterPersonCells(
  person: SportMatchedPerson,
  sportName: string,
  highlight = false,
): string {
  const matchClass =
    person.match === 'sport-only'
      ? 'bm-match-only'
      : person.match === 'multi-sport'
        ? 'bm-match-multi'
        : person.match === 'not-found'
          ? 'bm-match-missing'
          : 'bm-match-other'
  const name = highlight
    ? `${escapeHtml(person.name)} <span class="master-hit">match</span>`
    : escapeHtml(person.name)
  return `
                      <td>${name}</td>
                      <td>${escapeHtml(person.mobile || '—')}</td>
                      <td>${person.age != null ? person.age : '—'}</td>
                      <td class="${matchClass}">${escapeHtml(masterStatusLabel(person.match, sportName))}</td>
                      <td class="${matchClass}">${escapeHtml(masterPersonSportsDisplay(person))}</td>`
}

function masterListHtml(registrations: Registration[]): string {
  const query = masterSearchQuery
  const full = buildMasterSportList(registrations)
  const report = filterMasterSportList(full, {
    sport: masterSportFilter,
    gender: masterGenderFilter,
    format: masterFormatFilter,
    combo: masterComboFilter,
    side: masterComboSide,
    query,
  })
  const filtered =
    masterSportFilter !== 'all' ||
    masterGenderFilter !== 'all' ||
    masterFormatFilter !== 'all' ||
    masterComboFilter !== 'all' ||
    masterComboSide !== 'any' ||
    Boolean(query.trim())

  const option = (value: string, label: string, selected: string) =>
    `<option value="${escapeHtml(value)}"${value === selected ? ' selected' : ''}>${escapeHtml(label)}</option>`

  const comboOptionsForSelect =
    masterComboFilter !== 'all' &&
    !full.comboOptions.some((item) => item.key === masterComboFilter)
      ? [
          ...full.comboOptions,
          { key: masterComboFilter, label: masterComboFilter, size: 0, people: 0 },
        ]
      : full.comboOptions

  const presetActive = (sport: MasterSportFilter, combo: string) =>
    masterFormatFilter === 'doubles' &&
    masterSportFilter === sport &&
    masterComboFilter === combo

  return `
        <section class="summary-panel combo-panel badminton-pairs-panel master-list-panel">
          <div class="summary-head">
            <h2>Master list — all sports</h2>
            <p>To see doubles with partner when someone is only in that sport: use a quick button below, or set Format = Doubles, Assigned list = that sport, and Sports combination = “Badminton only” / “Table Tennis only” / “Pickleball only”. Partner column always stays visible.</p>
            ${
              filtered
                ? `<p>Showing ${report.counts.rows} of ${full.counts.rows} entries · ${report.counts.people} people.</p>`
                : ''
            }
          </div>

          <div class="master-search-row">
            <label class="master-search-label">Search anything
              <input
                type="search"
                class="master-search"
                name="masterSearch"
                placeholder="Name, mobile, partner, BM/TT/PB/CR/CH id, sport, combination, status…"
                value="${escapeHtml(masterSearchQuery)}"
                autocomplete="off"
              />
            </label>
          </div>

          <div class="master-presets">
            <span class="master-presets-label">Doubles · sport only</span>
            <button type="button" class="btn btn-ghost${presetActive('badminton', 'badminton') ? ' is-selected' : ''}" data-master-preset="badminton">Badminton only + partner</button>
            <button type="button" class="btn btn-ghost${presetActive('tt', 'tt') ? ' is-selected' : ''}" data-master-preset="tt">TT only + partner</button>
            <button type="button" class="btn btn-ghost${presetActive('pickleball', 'pickleball') ? ' is-selected' : ''}" data-master-preset="pickleball">Pickleball only + partner</button>
          </div>

          <div class="master-filters">
            <label>Assigned list
              <select data-master-filter="sport">
                ${option('all', 'All lists', masterSportFilter)}
                ${option('badminton', 'Badminton (doubles)', masterSportFilter)}
                ${option('tt', 'Table Tennis (doubles)', masterSportFilter)}
                ${option('pickleball', 'Pickleball (doubles)', masterSportFilter)}
                ${option('carrom', 'Carrom (singles)', masterSportFilter)}
                ${option('chess', 'Chess (singles)', masterSportFilter)}
              </select>
            </label>
            <label>Gender
              <select data-master-filter="gender">
                ${option('all', 'All', masterGenderFilter)}
                ${option('male', 'Male', masterGenderFilter)}
                ${option('female', 'Female', masterGenderFilter)}
              </select>
            </label>
            <label>Format
              <select data-master-filter="format">
                ${option('all', 'Singles + doubles', masterFormatFilter)}
                ${option('doubles', 'Doubles only', masterFormatFilter)}
                ${option('singles', 'Singles only', masterFormatFilter)}
              </select>
            </label>
            <label>Sports combination
              <select data-master-filter="combo">
                ${option('all', 'All combinations', masterComboFilter)}
                ${comboOptionsForSelect
                  .map((item) =>
                    option(
                      item.key,
                      `${item.label} (${item.people})`,
                      masterComboFilter,
                    ),
                  )
                  .join('')}
              </select>
            </label>
            <label>Who must match
              <select data-master-filter="side">
                ${option('any', 'Player or partner', masterComboSide)}
                ${option('player', 'Player only', masterComboSide)}
                ${option('partner', 'Partner only', masterComboSide)}
                ${option('both', 'Both player and partner', masterComboSide)}
              </select>
            </label>
            <button type="button" class="btn btn-ghost" data-admin="master-clear">Clear master filters</button>
          </div>

          <div class="collector-table-wrap summary-table-wrap">
            <table class="collector-table summary-table">
              <thead>
                <tr>
                  <th scope="col">Registered sports combination</th>
                  <th scope="col">People</th>
                  <th scope="col">Sports count</th>
                </tr>
              </thead>
              <tbody>
                ${
                  report.comboOptions.length
                    ? report.comboOptions
                        .map(
                          (item) => `
                <tr class="${masterComboFilter === item.key ? 'is-active' : ''}">
                  <th scope="row">
                    <button type="button" class="summary-count${masterComboFilter === item.key ? ' is-active' : ''}" data-master-combo="${escapeHtml(item.key)}">${escapeHtml(item.label)}</button>
                  </th>
                  <td>${item.people}</td>
                  <td>${item.size || '—'}</td>
                </tr>`,
                        )
                        .join('')
                    : `<tr><td colspan="3" class="cell-muted">No combinations in this filter.</td></tr>`
                }
                <tr class="summary-total">
                  <th scope="row">Entries shown / unassigned sport-only</th>
                  <td>${report.counts.rows} entries · ${report.counts.people} people</td>
                  <td>${report.counts.unassigned}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="collector-table-wrap summary-table-wrap combo-players">
            <table class="collector-table summary-table">
              <thead>
                <tr>
                  <th scope="col">Assigned list</th>
                  <th scope="col">Format</th>
                  <th scope="col">Gender</th>
                  <th scope="col">Sr. no</th>
                  <th scope="col">Player</th>
                  <th scope="col">Mobile</th>
                  <th scope="col">Age</th>
                  <th scope="col">List status</th>
                  <th scope="col">Registered sports</th>
                  <th scope="col">Partner</th>
                  <th scope="col">Mobile</th>
                  <th scope="col">Age</th>
                  <th scope="col">List status</th>
                  <th scope="col">Registered sports</th>
                </tr>
              </thead>
              <tbody>
                ${
                  report.rows.length
                    ? report.rows
                        .map((row) => {
                          const hitPlayer =
                            masterComboFilter !== 'all' &&
                            personMatchesMasterCombo(
                              row.player,
                              masterComboFilter,
                              row.sportId,
                            )
                          const hitPartner =
                            masterComboFilter !== 'all' &&
                            personMatchesMasterCombo(
                              row.partner,
                              masterComboFilter,
                              row.sportId,
                            )
                          const partnerCells = row.partner
                            ? masterPersonCells(row.partner, row.sportName, hitPartner)
                            : `<td class="cell-muted">—</td><td class="cell-muted">—</td><td class="cell-muted">—</td><td class="cell-muted">—</td><td class="cell-muted">—</td>`
                          return `
                <tr>
                  <th scope="row">${escapeHtml(row.sportName)}</th>
                  <td>${row.format === 'doubles' ? 'Doubles' : 'Singles'}</td>
                  <td>${row.gender === 'male' ? 'Male' : 'Female'}</td>
                  <td>${escapeHtml(row.id)}</td>
                  ${masterPersonCells(row.player, row.sportName, hitPlayer)}
                  ${partnerCells}
                </tr>`
                        })
                        .join('')
                    : `<tr><td colspan="14" class="cell-muted">No entries match these filters.</td></tr>`
                }
              </tbody>
            </table>
          </div>

          <section class="combo-size">
            <h3>Sport only — not assigned yet (${report.unassigned.length}${
              filtered ? ` of ${full.counts.unassigned}` : ''
            })</h3>
            <p>Players registered for only that list sport who are not on the organizer list. Pick a single-sport combination above (for example Badminton only) to narrow this.</p>
            ${
              report.unassigned.length
                ? `
            <div class="collector-table-wrap summary-table-wrap combo-players">
              <table class="collector-table summary-table">
                <thead>
                  <tr>
                    <th scope="col">Sport</th>
                    <th scope="col">Gender</th>
                    <th scope="col">Name</th>
                    <th scope="col">Mobile</th>
                  </tr>
                </thead>
                <tbody>
                  ${report.unassigned
                    .map(
                      (player) => `
                  <tr>
                    <th scope="row">${escapeHtml(player.sportName)}</th>
                    <td>${player.gender === 'male' ? 'Male' : 'Female'}</td>
                    <td>${escapeHtml(player.name)}</td>
                    <td>${escapeHtml(player.mobile)}</td>
                  </tr>`,
                    )
                    .join('')}
                </tbody>
              </table>
            </div>`
                : `<p class="filter-hint">${filtered ? 'No unassigned sport-only players match these filters.' : 'Every sport-only player is already on an assigned list.'}</p>`
            }
          </section>
        </section>`
}

export function renderAdmin(root: HTMLElement): void {
  if (!adminAuthed) {
    ensureAdminSession(root)
    renderLogin(root)
    return
  }

  ensureAdminRealtime(root)

  const apiError = getStorageError()
  const regs = getRegistrations()
  const allRows = flattenRows(regs)
  const confirmedCount = allRows.reduce(
    (n, r) =>
      r.sport?.status === 'confirmed' ? n + seatWeight(r.sport.format) : n,
    0,
  )
  const waitingCount = allRows.reduce(
    (n, r) =>
      r.sport?.status === 'waiting' ? n + seatWeight(r.sport.format) : n,
    0,
  )
  const seatUnitTotal = allRows.reduce(
    (n, r) => (r.sport ? n + seatWeight(r.sport.format) : n),
    0,
  )
  const rows = sortSeatRows(
    allRows.filter(
      (row) =>
        matchesFilters(row, sportFilter, genderFilter, statusFilter, payFilter, collectorFilter) &&
        matchesQuery(row, searchQuery.trim().toLowerCase()),
    ),
  )
  const allReceipts = receiptStoreItems(regs)
  const receipts = allReceipts.filter((item) =>
    matchesReceiptQuery(item, searchQuery.trim().toLowerCase()),
  )
  const previewItem = previewReceiptKey
    ? (allReceipts.find((item) => item.key === previewReceiptKey) ?? null)
    : null
  if (availabilityError || availabilityMessage) adminFolds.add('availability')
  if (capacityError || capacityMessage) adminFolds.add('slots')
  if (ageError || ageMessage) adminFolds.add('ages')
  if (feeError || feeMessage) adminFolds.add('fees')

  const sportCounts = Object.fromEntries(
    ALL_SPORT_IDS.map((id) => [
      id,
      allRows.reduce(
        (n, row) =>
          row.sport?.sportId === id ? n + seatWeight(row.sport.format) : n,
        0,
      ),
    ]),
  ) as Record<SportId, number>

  const filtersActive =
    sportFilter !== 'all' ||
    genderFilter !== 'all' ||
    statusFilter !== 'all' ||
    payFilter !== 'all' ||
    collectorFilter !== 'all' ||
    Boolean(searchQuery.trim())

  const summarySports = [...ALL_SPORT_IDS, 'turf', 'overarm'] as const
  const seatCount = (pred: (row: FlatRow) => boolean): number =>
    allRows.reduce(
      (total, row) => (row.sport && pred(row) ? total + seatWeight(row.sport.format) : total),
      0,
    )
  const maleSeats = seatCount((row) => row.registration.gender === 'male')
  const femaleSeats = seatCount((row) => row.registration.gender === 'female')
  const summaryActive = (sport: string, gender: string): string => {
    const sportOn = sport === 'all' ? sportFilter === 'all' : sportFilter === sport
    const genderOn = gender === 'all' ? genderFilter === 'all' : genderFilter === gender
    return sportOn && genderOn ? ' is-active' : ''
  }
  const summaryButton = (sport: string, gender: string, count: number): string =>
    `<button type="button" class="summary-count${summaryActive(sport, gender)}" data-summary-sport="${sport}" data-summary-gender="${gender}">${count}</button>`

  const registrations = uniqueRegistrations(allRows)
  const onlineCount = registrations.filter((reg) => reg.payMode === 'online').length
  const cashRegs = registrations.filter((reg) => reg.payMode === 'cash')
  const cashCount = cashRegs.length
  const collectorTotals = new Map<string, { count: number; amount: number }>()
  for (const reg of cashRegs) {
    const name = reg.paidTo?.trim() || 'Not named'
    const current = collectorTotals.get(name) ?? { count: 0, amount: 0 }
    current.count += 1
    current.amount += reg.amount || 0
    collectorTotals.set(name, current)
  }
  const knownCollectors = new Set<string>(CASH_COLLECTORS)
  const collectorNames = [
    ...CASH_COLLECTORS,
    ...[...collectorTotals.keys()]
      .filter((name) => !knownCollectors.has(name))
      .sort((a, b) => a.localeCompare(b)),
  ]
  const cashAmount = cashRegs.reduce((sum, reg) => sum + (reg.amount || 0), 0)
  const onlineRegs = registrations.filter((reg) => reg.payMode === 'online')
  const onlineAmount = onlineRegs.reduce((sum, reg) => sum + (reg.amount || 0), 0)
  const receivedAmount = onlineAmount + cashAmount
  const sportMoney = collectBySport(registrations)
  const moneyFor = (id: string): SportMoney => sportMoney.get(id) ?? { online: 0, cash: 0 }
  const sportOnline = [...sportMoney.values()].reduce((sum, item) => sum + item.online, 0)
  const sportCash = [...sportMoney.values()].reduce((sum, item) => sum + item.cash, 0)

  const activeEl = document.activeElement as HTMLElement | null
  const activeName =
    activeEl instanceof HTMLInputElement ? activeEl.name || activeEl.id : ''
  const activePos =
    activeEl instanceof HTMLInputElement ? activeEl.selectionStart : null

  root.innerHTML = `
    <a class="nav-corner nav-corner-left" href="#/">${iconArrowLeft()} Form</a>
    <button type="button" class="nav-corner nav-corner-right" data-admin="logout">Log out</button>

    <div class="shell shell-admin">
      <header class="brand brand-admin">
        <img class="brand-logo" src="/chanasma-logo.png" alt="શ્રી ચાણસ્મા જૈન યુવા યુથ" />
        <h1><span class="brand-place">CHANASMA</span><span class="brand-olympic">OLYMPIC</span></h1>
        <p>${isSuperAdmin() ? 'Super admin · full dashboard' : 'Admin dashboard · registrations'}</p>
        <div class="brand-sponsor"><span>Event partner</span><span class="sponsor-lockup"><span class="sponsor-mark"><img class="sponsor-logo" src="/rayson-mark.png" alt="" /></span><strong class="sponsor-name">RAYSON JEWELS LLP<small>(MATUSHREE KANTABEN NAROTTAMDAS SHAH PARIVAR)</small></strong></span></div>
      </header>

      <main class="panel panel-admin">
        ${isSuperAdmin() ? `
        ${adminAccordion(
          'availability',
          'Sports on the form',
          'Turn a sport off to remove it from registration. The name, photo, rules, and price for a closed sport are hidden. Turn it on again to bring it back.',
          `
            <div class="capacity-toolbar">
              <button type="button" class="btn btn-gold" data-admin="apply-availability" ${availabilitySaving ? 'disabled' : ''}>
                ${availabilitySaving ? 'Saving…' : 'Apply sports'}
              </button>
            </div>
            ${availabilityError ? `<div class="alert">${escapeHtml(availabilityError)}</div>` : ''}
            ${availabilityMessage ? `<div class="capacity-ok">${escapeHtml(availabilityMessage)}</div>` : ''}
            <div class="capacity-table-wrap">
              <table class="capacity-table">
                <thead>
                  <tr>
                    <th scope="col">Sport</th>
                    <th scope="col">Registration</th>
                  </tr>
                </thead>
                <tbody>
                  ${AVAILABILITY_IDS.map((id) => {
                    const on = ensureAvailabilityDraft()[id] !== false
                    return `
                    <tr>
                      <th scope="row"><span class="sport-heading">${sportIcon(id)} ${sportLabel(id)}</span></th>
                      <td>
                        <label class="avail-switch">
                          <input type="checkbox" data-availability="${id}" ${on ? 'checked' : ''} aria-label="${sportLabel(id)} on the form" />
                          <span>${on ? 'On' : 'Off'}</span>
                        </label>
                      </td>
                    </tr>`
                  }).join('')}
                </tbody>
              </table>
            </div>
          `,
        )}

        ${adminAccordion(
          'slots',
          'Slot counts',
          'Men and women capacity per sport in seat units. Singles use 1 seat; doubles use 2. Apply rebalances confirmed vs waiting by registration time and updates live badges.',
          `
            <div class="capacity-toolbar">
              <div class="capacity-fill">
                <span class="capacity-fill-label">Fill all</span>
                <input type="number" min="0" step="1" name="fillAllValue" value="16" aria-label="Fill all value" />
                <button type="button" class="btn btn-ghost" data-admin="fill-all">Use for every sport</button>
              </div>
              <button type="button" class="btn btn-gold" data-admin="apply-capacities" ${capacitySaving ? 'disabled' : ''}>
                ${capacitySaving ? 'Applying…' : 'Apply changes'}
              </button>
            </div>
            ${capacityError ? `<div class="alert">${escapeHtml(capacityError)}</div>` : ''}
            ${capacityMessage ? `<div class="capacity-ok">${escapeHtml(capacityMessage)}</div>` : ''}
            <div class="capacity-table-wrap">
              <table class="capacity-table">
                <thead>
                  <tr>
                    <th scope="col">Sport</th>
                    <th scope="col">Men</th>
                    <th scope="col">Women</th>
                  </tr>
                </thead>
                <tbody>
                  ${ALL_SPORT_IDS.map((id) => {
                    const caps = ensureCapacityDraft()[id]
                    return `
                    <tr>
                      <th scope="row"><span class="sport-heading">${sportIcon(id)} ${sportLabel(id)}</span></th>
                      <td>
                        <input type="number" min="0" step="1"
                          id="cap-male-${id}"
                          data-cap-sport="${id}" data-cap-gender="male"
                          value="${caps.male}" aria-label="${sportLabel(id)} men" />
                      </td>
                      <td>
                        <input type="number" min="0" step="1"
                          id="cap-female-${id}"
                          data-cap-sport="${id}" data-cap-gender="female"
                          value="${caps.female}" aria-label="${sportLabel(id)} women" />
                      </td>
                    </tr>
                  `
                  }).join('')}
                  ${(() => {
                    const caps = ensureCricketDraft()
                    return `
                    <tr>
                      <th scope="row"><span class="sport-heading">${iconCricket()} Turf cricket</span></th>
                      <td>
                        <input type="number" min="0" step="1"
                          id="cap-male-turf"
                          data-cricket-cap="turf" data-cap-gender="male"
                          value="${caps.turf.male}" aria-label="Turf cricket men" />
                      </td>
                      <td>
                        <input type="number" min="0" step="1"
                          id="cap-female-turf"
                          data-cricket-cap="turf" data-cap-gender="female"
                          value="${caps.turf.female}" aria-label="Turf cricket women" />
                      </td>
                    </tr>
                    <tr>
                      <th scope="row"><span class="sport-heading">${iconCricket()} Overarm cricket</span></th>
                      <td>
                        <input type="number" min="0" step="1"
                          id="cap-male-overarm"
                          data-cricket-cap="overarm" data-cap-gender="male"
                          value="${caps.overarm.male}" aria-label="Overarm cricket men" />
                      </td>
                      <td class="cap-na">Men only</td>
                    </tr>
                    `
                  })()}
                </tbody>
              </table>
            </div>
          `,
        )}

        ${adminAccordion(
          'ages',
          'Age restriction by sport',
          'Set min and max age for each sport. Registration validates player ages against that sport’s limits.',
          `
            <div class="capacity-toolbar">
              <div class="capacity-fill">
                <span class="capacity-fill-label">Fill all</span>
                <input type="number" min="1" max="120" step="1" name="fillAgeMin" value="5" aria-label="Fill all min age" />
                <span class="capacity-fill-label">–</span>
                <input type="number" min="1" max="120" step="1" name="fillAgeMax" value="100" aria-label="Fill all max age" />
                <button type="button" class="btn btn-ghost" data-admin="fill-all-ages">Use for every sport</button>
              </div>
              <button type="button" class="btn btn-gold" data-admin="apply-age-limits" ${ageSaving ? 'disabled' : ''}>
                ${ageSaving ? 'Saving…' : 'Apply age limits'}
              </button>
            </div>
            ${ageError ? `<div class="alert">${escapeHtml(ageError)}</div>` : ''}
            ${ageMessage ? `<div class="capacity-ok">${escapeHtml(ageMessage)}</div>` : ''}
            <div class="capacity-table-wrap">
              <table class="capacity-table">
                <thead>
                  <tr>
                    <th scope="col">Sport</th>
                    <th scope="col">Min age</th>
                    <th scope="col">Max age</th>
                  </tr>
                </thead>
                <tbody>
                  ${AGE_LIMIT_IDS.map((id) => {
                    const ages = ensureAgeDraft()[id]
                    return `
                    <tr>
                      <th scope="row"><span class="sport-heading">${sportIcon(id)} ${sportLabel(id)}</span></th>
                      <td>
                        <input type="number" min="1" max="120" step="1"
                          id="age-min-${id}"
                          data-age-sport="${id}" data-age-bound="min"
                          value="${ages.minAge}" aria-label="${sportLabel(id)} min age" />
                      </td>
                      <td>
                        <input type="number" min="1" max="120" step="1"
                          id="age-max-${id}"
                          data-age-sport="${id}" data-age-bound="max"
                          value="${ages.maxAge}" aria-label="${sportLabel(id)} max age" />
                      </td>
                    </tr>
                  `
                  }).join('')}
                </tbody>
              </table>
            </div>
          `,
          'age-limits-panel',
        )}

        ${adminAccordion(
          'fees',
          'Entry fees',
          'Price per player in rupees. Doubles charge two players. Turf and overarm are one team fee each. The payment page uses these amounts.',
          `
            <div class="capacity-toolbar">
              <button type="button" class="btn btn-gold" data-admin="apply-fees" ${feeSaving ? 'disabled' : ''}>
                ${feeSaving ? 'Saving…' : 'Apply prices'}
              </button>
            </div>
            ${feeError ? `<div class="alert">${escapeHtml(feeError)}</div>` : ''}
            ${feeMessage ? `<div class="capacity-ok">${escapeHtml(feeMessage)}</div>` : ''}
            <div class="capacity-table-wrap">
              <table class="capacity-table">
                <thead>
                  <tr>
                    <th scope="col">Sport</th>
                    <th scope="col">Price per player (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  ${FEE_ROWS.map((row) => `
                    <tr>
                      <th scope="row"><span class="sport-heading">${sportIcon(row.id)} ${row.label}</span></th>
                      <td>
                        <input type="number" min="0" step="1"
                          id="fee-${row.id}"
                          data-fee-id="${row.id}"
                          value="${ensureFeeDraft()[row.id]}"
                          aria-label="${row.label} price" />
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          `,
        )}
        ` : ''}

        <div class="admin-views">
          <button type="button" class="admin-view-tab${adminView === 'registrations' ? ' is-selected' : ''}" data-admin="view-registrations">Registrations</button>
          <button type="button" class="admin-view-tab${adminView === 'combinations' ? ' is-selected' : ''}" data-admin="view-combinations">Combination</button>
          <button type="button" class="admin-view-tab${adminView === 'master-list' ? ' is-selected' : ''}" data-admin="view-master-list">Master list</button>
          <button type="button" class="admin-view-tab${adminView === 'badminton-pairs' ? ' is-selected' : ''}" data-admin="view-badminton-pairs">Badminton male</button>
          <button type="button" class="admin-view-tab${adminView === 'badminton-pairs-female' ? ' is-selected' : ''}" data-admin="view-badminton-pairs-female">Badminton female</button>
          <button type="button" class="admin-view-tab${adminView === 'tt-pairs' ? ' is-selected' : ''}" data-admin="view-tt-pairs">TT male</button>
          <button type="button" class="admin-view-tab${adminView === 'tt-pairs-female' ? ' is-selected' : ''}" data-admin="view-tt-pairs-female">TT female</button>
          <button type="button" class="admin-view-tab${adminView === 'pb-pairs' ? ' is-selected' : ''}" data-admin="view-pb-pairs">Pickleball male</button>
          <button type="button" class="admin-view-tab${adminView === 'pb-pairs-female' ? ' is-selected' : ''}" data-admin="view-pb-pairs-female">Pickleball female</button>
          <button type="button" class="admin-view-tab${adminView === 'carrom-singles' ? ' is-selected' : ''}" data-admin="view-carrom-singles">Carrom male</button>
          <button type="button" class="admin-view-tab${adminView === 'carrom-singles-female' ? ' is-selected' : ''}" data-admin="view-carrom-singles-female">Carrom female</button>
          <button type="button" class="admin-view-tab${adminView === 'chess-singles' ? ' is-selected' : ''}" data-admin="view-chess-singles">Chess male</button>
          <button type="button" class="admin-view-tab${adminView === 'chess-singles-female' ? ' is-selected' : ''}" data-admin="view-chess-singles-female">Chess female</button>
          <button type="button" class="admin-view-tab${adminView === 'receipts' ? ' is-selected' : ''}" data-admin="view-receipts">Receipt PDFs (${allReceipts.length})</button>
        </div>

        <div class="admin-toolbar">
          <div class="admin-stats">
            ${
              adminView === 'receipts'
                ? `<span><strong>${receipts.length}</strong> receipts</span>
            <span><strong>${receipts.filter((item) => item.receiptPdfUrl).length}</strong> PDFs stored</span>`
                : adminView === 'combinations'
                  ? `<span><strong>${collectIndoorPlayers(regs).length}</strong> indoor players</span>`
                : adminView === 'master-list'
                  ? (() => {
                      const master = filterMasterSportList(buildMasterSportList(regs), {
                        sport: masterSportFilter,
                        gender: masterGenderFilter,
                        format: masterFormatFilter,
                        combo: masterComboFilter,
                        side: masterComboSide,
                        query: masterSearchQuery,
                      }).counts
                      return `<span><strong>${master.rows}</strong> entries</span>
            <span><strong>${master.doubles}</strong> doubles</span>
            <span><strong>${master.singles}</strong> singles</span>
            <span><strong>${master.sportOnly}</strong> one-sport</span>`
                    })()
                : adminView === 'badminton-pairs' || adminView === 'badminton-pairs-female'
                  ? (() => {
                      const bm = (
                        adminView === 'badminton-pairs-female'
                          ? buildFemaleBadmintonPartnerReport(regs)
                          : buildMaleBadmintonPartnerReport(regs)
                      ).counts
                      return `<span><strong>${bm.pairs}</strong> pairs</span>
            <span><strong>${bm.badmintonOnly}</strong> badminton only</span>
            <span><strong>${bm.multiSport}</strong> multi-sport</span>
            <span><strong>${bm.unassignedBadmintonOnly}</strong> unassigned badminton only</span>`
                    })()
                : adminView === 'tt-pairs' || adminView === 'tt-pairs-female'
                  ? (() => {
                      const tt = (
                        adminView === 'tt-pairs-female'
                          ? buildFemaleTableTennisPartnerReport(regs)
                          : buildMaleTableTennisPartnerReport(regs)
                      ).counts
                      return `<span><strong>${tt.pairs}</strong> pairs</span>
            <span><strong>${tt.sportOnly}</strong> TT only</span>
            <span><strong>${tt.multiSport}</strong> multi-sport</span>
            <span><strong>${tt.unassignedSportOnly}</strong> unassigned TT only</span>`
                    })()
                : adminView === 'pb-pairs' || adminView === 'pb-pairs-female'
                  ? (() => {
                      const pb = (
                        adminView === 'pb-pairs-female'
                          ? buildFemalePickleballPartnerReport(regs)
                          : buildMalePickleballPartnerReport(regs)
                      ).counts
                      return `<span><strong>${pb.pairs}</strong> pairs</span>
            <span><strong>${pb.sportOnly}</strong> pickleball only</span>
            <span><strong>${pb.multiSport}</strong> multi-sport</span>
            <span><strong>${pb.unassignedSportOnly}</strong> unassigned pickleball only</span>`
                    })()
                : adminView === 'carrom-singles' || adminView === 'carrom-singles-female'
                  ? (() => {
                      const cr = (
                        adminView === 'carrom-singles-female'
                          ? buildFemaleCarromSinglesReport(regs)
                          : buildMaleCarromSinglesReport(regs)
                      ).counts
                      return `<span><strong>${cr.players}</strong> players</span>
            <span><strong>${cr.sportOnly}</strong> carrom only</span>
            <span><strong>${cr.multiSport}</strong> multi-sport</span>
            <span><strong>${cr.unassignedSportOnly}</strong> unassigned carrom only</span>`
                    })()
                : adminView === 'chess-singles' || adminView === 'chess-singles-female'
                  ? (() => {
                      const ch = (
                        adminView === 'chess-singles-female'
                          ? buildFemaleChessSinglesReport(regs)
                          : buildMaleChessSinglesReport(regs)
                      ).counts
                      return `<span><strong>${ch.players}</strong> players</span>
            <span><strong>${ch.sportOnly}</strong> chess only</span>
            <span><strong>${ch.multiSport}</strong> multi-sport</span>
            <span><strong>${ch.unassignedSportOnly}</strong> unassigned chess only</span>`
                    })()
                : `<span><strong>${regs.length}</strong> registrations</span>
            <span><strong>${seatUnitTotal}</strong> sport seats</span>
            <span class="stat-confirmed"><strong>${confirmedCount}</strong> confirmed</span>
            <span class="stat-waiting"><strong>${waitingCount}</strong> waiting</span>
            <span>Showing <strong>${rows.length}</strong></span>
            ${selectedKeys.size ? `<span class="stat-selected"><strong>${selectedKeys.size}</strong> selected</span>` : ''}`
            }
          </div>
          <div class="admin-actions">
            <input
              type="search"
              class="admin-search"
              name="adminSearch"
              placeholder="${
                adminView === 'receipts'
                  ? 'Search receipt, name, mobile…'
                  : adminView === 'combinations'
                    ? 'Search player, mobile, sport…'
                    : adminView === 'master-list'
                      ? 'Search sport, id, name, mobile, status…'
                    : adminView === 'badminton-pairs' ||
                        adminView === 'badminton-pairs-female'
                      ? 'Search BM id, name, mobile, status…'
                      : adminView === 'tt-pairs' || adminView === 'tt-pairs-female'
                        ? 'Search TT id, name, mobile, status…'
                        : adminView === 'pb-pairs' || adminView === 'pb-pairs-female'
                          ? 'Search PB id, name, mobile, status…'
                          : adminView === 'carrom-singles' ||
                              adminView === 'carrom-singles-female'
                            ? 'Search CR id, name, mobile, status…'
                            : adminView === 'chess-singles' ||
                                adminView === 'chess-singles-female'
                              ? 'Search CH id, name, mobile, status…'
                              : 'Search name, mobile, sport, seat…'
              }"
              value="${escapeHtml(searchQuery)}"
              autocomplete="off"
            />
            <button type="button" class="btn btn-ghost" data-admin="refresh" ${tableBusy ? 'disabled' : ''}>${withIcon(iconRefresh(), 'Refresh')}</button>
            ${
              adminView === 'registrations'
                ? `<button type="button" class="btn btn-gold" data-admin="csv">${withIcon(iconDownload(), 'Export Excel')}</button>
            ${
              isSuperAdmin()
                ? `<button type="button" class="btn btn-ghost btn-danger" data-admin="bulk-delete" ${tableBusy || !selectedKeys.size ? 'disabled' : ''}>${withIcon(iconTrash(), `Delete selected (${selectedKeys.size})`)}</button>
            <button type="button" class="btn btn-ghost btn-danger" data-admin="reset-db" ${tableBusy ? 'disabled' : ''}>Reset DB</button>`
                : ''
            }`
                : adminView === 'master-list'
                  ? `<button type="button" class="btn btn-gold" data-admin="export-master">${withIcon(iconDownload(), 'Export Excel')}</button>`
                  : adminView === 'combinations'
                    ? `<button type="button" class="btn btn-gold" data-admin="export-combinations">${withIcon(iconDownload(), 'Export Excel')}</button>`
                    : ''
            }
            ${
              filtersActive
                ? `<button type="button" class="btn btn-ghost" data-admin="clear">Clear filters</button>`
                : ''
            }
          </div>
        </div>

        ${
          tableError
            ? `<div class="alert">${escapeHtml(tableError)}</div>`
            : ''
        }
        ${
          tableMessage
            ? `<div class="capacity-ok">${escapeHtml(tableMessage)}</div>`
            : ''
        }

        ${
          adminView === 'receipts'
            ? receiptsStoreHtml(receipts)
            : adminView === 'combinations'
              ? combinationsHtml(regs, searchQuery)
            : adminView === 'master-list'
              ? masterListHtml(regs)
            : adminView === 'badminton-pairs'
              ? badmintonPairsHtml(regs, searchQuery)
            : adminView === 'badminton-pairs-female'
              ? badmintonFemalePairsHtml(regs, searchQuery)
            : adminView === 'tt-pairs'
              ? tableTennisPairsHtml(regs, searchQuery)
            : adminView === 'tt-pairs-female'
              ? tableTennisFemalePairsHtml(regs, searchQuery)
            : adminView === 'pb-pairs'
              ? pickleballPairsHtml(regs, searchQuery)
            : adminView === 'pb-pairs-female'
              ? pickleballFemalePairsHtml(regs, searchQuery)
            : adminView === 'carrom-singles'
              ? carromSinglesHtml(regs, searchQuery)
            : adminView === 'carrom-singles-female'
              ? carromFemaleSinglesHtml(regs, searchQuery)
            : adminView === 'chess-singles'
              ? chessSinglesHtml(regs, searchQuery)
            : adminView === 'chess-singles-female'
              ? chessFemaleSinglesHtml(regs, searchQuery)
            : `
        <section class="summary-panel">
          <div class="summary-head">
            <h2>Amount received</h2>
            <p>Each registration is one payment. A partner chosen on that entry is not charged again.</p>
          </div>
          <div class="collector-table-wrap summary-table-wrap received-table-wrap">
            <table class="collector-table summary-table">
              <thead>
                <tr>
                  <th scope="col">Payment</th>
                  <th scope="col">Entries</th>
                  <th scope="col">Amount</th>
                </tr>
              </thead>
              <tbody>
                <tr class="${payFilter === 'online' ? 'is-active' : ''}">
                  <th scope="row"><button type="button" class="summary-count${payFilter === 'online' ? ' is-active' : ''}" data-filter-pay="online">Online</button></th>
                  <td>${onlineCount}</td>
                  <td>${inr(onlineAmount)}</td>
                </tr>
                <tr class="${payFilter === 'cash' ? 'is-active' : ''}">
                  <th scope="row"><button type="button" class="summary-count${payFilter === 'cash' ? ' is-active' : ''}" data-filter-pay="cash">Cash</button></th>
                  <td>${cashCount}</td>
                  <td>${inr(cashAmount)}</td>
                </tr>
                <tr class="summary-total">
                  <th scope="row"><button type="button" class="summary-count" data-filter-pay="all">Total</button></th>
                  <td>${onlineCount + cashCount}</td>
                  <td>${inr(receivedAmount)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
        <section class="summary-panel">
          <div class="summary-head">
            <h2>Entries by sport</h2>
            <p>Male ${maleSeats} · Female ${femaleSeats} · Total ${maleSeats + femaleSeats}. Online ${inr(sportOnline)} · Cash ${inr(sportCash)} · Amount ${inr(sportOnline + sportCash)}. A doubles pair counts as 2. Click a number to open those rows.</p>
          </div>
          <div class="collector-table-wrap summary-table-wrap">
            <table class="collector-table summary-table">
              <thead>
                <tr>
                  <th scope="col">Sport</th>
                  <th scope="col">Male</th>
                  <th scope="col">Female</th>
                  <th scope="col">Total</th>
                  <th scope="col">Confirmed</th>
                  <th scope="col">Waiting</th>
                  <th scope="col">Online</th>
                  <th scope="col">Cash</th>
                  <th scope="col">Amount</th>
                </tr>
              </thead>
              <tbody>
                ${summarySports
                  .map((id) => {
                    const male = seatCount((row) => row.sport?.sportId === id && row.registration.gender === 'male')
                    const female = seatCount((row) => row.sport?.sportId === id && row.registration.gender === 'female')
                    const confirmed = seatCount((row) => row.sport?.sportId === id && row.sport.status === 'confirmed')
                    const waiting = seatCount((row) => row.sport?.sportId === id && row.sport.status === 'waiting')
                    const money = moneyFor(id)
                    return `
                <tr>
                  <th scope="row">${escapeHtml(sportLabel(id))}</th>
                  <td>${summaryButton(id, 'male', male)}</td>
                  <td>${summaryButton(id, 'female', female)}</td>
                  <td>${summaryButton(id, 'all', male + female)}</td>
                  <td>${confirmed}</td>
                  <td>${waiting}</td>
                  <td>${inr(money.online)}</td>
                  <td>${inr(money.cash)}</td>
                  <td>${inr(money.online + money.cash)}</td>
                </tr>`
                  })
                  .join('')}
                <tr class="summary-total">
                  <th scope="row">All sports</th>
                  <td>${summaryButton('all', 'male', maleSeats)}</td>
                  <td>${summaryButton('all', 'female', femaleSeats)}</td>
                  <td>${summaryButton('all', 'all', maleSeats + femaleSeats)}</td>
                  <td>${confirmedCount}</td>
                  <td>${waitingCount}</td>
                  <td>${inr(sportOnline)}</td>
                  <td>${inr(sportCash)}</td>
                  <td>${inr(sportOnline + sportCash)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
        <div class="admin-filters">
          <div class="filter-row">
            <span class="filter-label">Sport</span>
            <div class="filter-chips">
              ${filterChip(`All (${allRows.length})`, sportFilter === 'all', 'data-filter-sport="all"')}
              ${ALL_SPORT_IDS.map((id) =>
                filterChip(
                  `${sportLabel(id)} (${sportCounts[id]})`,
                  sportFilter === id,
                  `data-filter-sport="${id}"`,
                ),
              ).join('')}
              ${(['turf', 'overarm'] as const).map((id) =>
                filterChip(
                  `${sportLabel(id)} (${allRows.reduce((n, row) => (row.sport?.sportId === id ? n + 1 : n), 0)})`,
                  sportFilter === id,
                  `data-filter-sport="${id}"`,
                ),
              ).join('')}
            </div>
          </div>
          <div class="filter-row">
            <span class="filter-label">Gender</span>
            <div class="filter-chips">
              ${filterChip(`All (${maleSeats + femaleSeats})`, genderFilter === 'all', 'data-filter-gender="all"')}
              ${filterChip(`Male (${maleSeats})`, genderFilter === 'male', 'data-filter-gender="male"')}
              ${filterChip(`Female (${femaleSeats})`, genderFilter === 'female', 'data-filter-gender="female"')}
            </div>
          </div>
          <div class="filter-row">
            <span class="filter-label">Status</span>
            <div class="filter-chips">
              ${filterChip(`All (${allRows.length})`, statusFilter === 'all', 'data-filter-status="all"')}
              ${filterChip(`Confirmed (${confirmedCount})`, statusFilter === 'confirmed', 'data-filter-status="confirmed"')}
              ${filterChip(`Waiting (${waitingCount})`, statusFilter === 'waiting', 'data-filter-status="waiting"')}
            </div>
          </div>
          <div class="filter-row">
            <span class="filter-label">Payment</span>
            <div class="filter-chips">
              ${filterChip(`All (${registrations.length})`, payFilter === 'all', 'data-filter-pay="all"')}
              ${filterChip(`Online (${onlineCount})`, payFilter === 'online', 'data-filter-pay="online"')}
              ${filterChip(`Cash (${cashCount})`, payFilter === 'cash', 'data-filter-pay="cash"')}
            </div>
          </div>
          ${
            payFilter === 'cash'
              ? `<div class="collector-panel">
            <div class="collector-table-wrap">
              <table class="collector-table">
                <thead>
                  <tr>
                    <th scope="col">Collected by</th>
                    <th scope="col">Entries</th>
                    <th scope="col">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  <tr class="${collectorFilter === 'all' ? 'is-active' : ''}" data-filter-collector="all">
                    <th scope="row">All cash</th>
                    <td>${cashCount}</td>
                    <td>${inr(cashAmount)}</td>
                  </tr>
                  ${collectorNames
                    .map((name) => {
                      const total = collectorTotals.get(name) ?? { count: 0, amount: 0 }
                      return { name, ...total }
                    })
                    .sort(
                      (a, b) =>
                        b.count - a.count ||
                        b.amount - a.amount ||
                        a.name.localeCompare(b.name),
                    )
                    .map(
                      (item) => `
                  <tr class="${collectorFilter === item.name ? 'is-active' : ''}${item.count === 0 ? ' is-empty' : ''}" data-filter-collector="${escapeHtml(item.name)}">
                    <th scope="row">${escapeHtml(item.name)}</th>
                    <td>${item.count}</td>
                    <td>${inr(item.amount)}</td>
                  </tr>`,
                    )
                    .join('')}
                </tbody>
              </table>
            </div>
            <p class="filter-hint">Click a row to see that person's registrations. People with no cash entries stay at the bottom.</p>
          </div>`
              : ''
          }
          <p class="filter-hint">Rows are ordered Confirmed then Waiting per sport and gender (oldest first). Doubles occupy 2 seat numbers (e.g. Confirmed 1–2). Seat counts recalculate after edit, delete, or reset.</p>
        </div>

        ${
          apiError
            ? `<div class="alert">Database/API: ${escapeHtml(apiError)}</div>`
            : ''
        }

        <div class="admin-table-wrap">
          <table class="admin-table">
            <thead>
              <tr>
                <th class="col-check">
                  <input type="checkbox" class="admin-check" data-select-all ${rows.length && rows.every((r) => selectedKeys.has(rowKey(r.registration.id, r.sport?.sportId))) ? 'checked' : ''} aria-label="Select all visible" />
                </th>
                <th class="col-num">#</th>
                <th class="col-seat">Seat</th>
                <th class="col-sport">Sport</th>
                <th>Contact</th>
                <th>Player 1</th>
                <th>Player 2</th>
                <th>Receipt</th>
                <th>Payment</th>
                <th>Registered</th>
                <th class="col-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${
                rows.length
                  ? rows.map((row, i) => rowHtml(row, i)).join('')
                  : `<tr><td colspan="11" class="admin-empty">No rows match these filters.</td></tr>`
              }
            </tbody>
          </table>
        </div>`
        }
      </main>
    </div>
    ${editModalHtml()}
    ${receiptPreviewHtml(previewItem)}
  `

  const search = root.querySelector<HTMLInputElement>('input[name="adminSearch"]')
  search?.addEventListener('input', () => {
    searchQuery = search.value
    renderAdmin(root)
  })

  const masterSearch = root.querySelector<HTMLInputElement>('input[name="masterSearch"]')
  masterSearch?.addEventListener('input', () => {
    masterSearchQuery = masterSearch.value
    masterSearchCaret = masterSearch.selectionStart
    renderAdmin(root)
  })
  if (masterSearch && masterSearchCaret != null) {
    const pos = masterSearchCaret
    masterSearchCaret = null
    masterSearch.focus()
    masterSearch.setSelectionRange(pos, pos)
  }

  root.querySelectorAll<HTMLSelectElement>('[data-master-filter]').forEach((select) => {
    select.addEventListener('change', () => {
      const kind = select.dataset.masterFilter
      const value = select.value
      if (kind === 'sport') masterSportFilter = value as MasterSportFilter
      else if (kind === 'gender') masterGenderFilter = value as MasterGenderFilter
      else if (kind === 'format') masterFormatFilter = value as MasterFormatFilter
      else if (kind === 'combo') masterComboFilter = value as MasterComboFilter
      else if (kind === 'side') masterComboSide = value as MasterComboSide
      renderAdmin(root)
    })
  })

  root.querySelectorAll<HTMLButtonElement>('[data-master-combo]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.masterCombo || 'all'
      masterComboFilter = masterComboFilter === next ? 'all' : next
      renderAdmin(root)
    })
  })

  root.querySelectorAll<HTMLButtonElement>('[data-master-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sport = (btn.dataset.masterPreset || 'badminton') as MasterSportFilter
      const already =
        masterFormatFilter === 'doubles' &&
        masterSportFilter === sport &&
        masterComboFilter === sport
      if (already) {
        masterSportFilter = 'all'
        masterFormatFilter = 'all'
        masterComboFilter = 'all'
        masterComboSide = 'any'
      } else {
        masterFormatFilter = 'doubles'
        masterSportFilter = sport
        masterComboFilter = sport
        masterComboSide = 'any'
      }
      renderAdmin(root)
    })
  })

  root.querySelectorAll<HTMLDetailsElement>('[data-admin-fold]').forEach((panel) => {
    panel.addEventListener('toggle', () => {
      const id = panel.dataset.adminFold as AdminFoldId | undefined
      if (!id) return
      if (panel.open) adminFolds.add(id)
      else adminFolds.delete(id)
    })
  })

  root.querySelectorAll<HTMLButtonElement>('[data-filter-sport]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sportFilter = (btn.dataset.filterSport || 'all') as SportFilter
      renderAdmin(root)
    })
  })

  root.querySelectorAll<HTMLButtonElement>('[data-summary-sport]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sport = btn.dataset.summarySport || 'all'
      const gender = btn.dataset.summaryGender || 'all'
      sportFilter = (sport === 'all' ? 'all' : sport) as SportFilter
      genderFilter = gender === 'male' || gender === 'female' ? gender : 'all'
      renderAdmin(root)
    })
  })

  root.querySelectorAll<HTMLButtonElement>('[data-filter-gender]').forEach((btn) => {
    btn.addEventListener('click', () => {
      genderFilter = (btn.dataset.filterGender || 'all') as GenderFilter
      renderAdmin(root)
    })
  })

  root.querySelectorAll<HTMLButtonElement>('[data-filter-status]').forEach((btn) => {
    btn.addEventListener('click', () => {
      statusFilter = (btn.dataset.filterStatus || 'all') as StatusFilter
      renderAdmin(root)
    })
  })

  root.querySelectorAll<HTMLButtonElement>('[data-filter-pay]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = (btn.dataset.filterPay || 'all') as PayFilter
      payFilter = next === 'online' || next === 'cash' ? next : 'all'
      if (payFilter !== 'cash') collectorFilter = 'all'
      renderAdmin(root)
    })
  })

  root.querySelectorAll<HTMLElement>('[data-filter-collector]').forEach((row) => {
    row.addEventListener('click', () => {
      collectorFilter = row.dataset.filterCollector || 'all'
      renderAdmin(root)
    })
  })

  root.querySelectorAll<HTMLInputElement>('[data-cap-sport]').forEach((input) => {
    input.addEventListener('input', () => {
      const sportId = input.dataset.capSport as SportId
      const gender = input.dataset.capGender as 'male' | 'female'
      const draft = ensureCapacityDraft()
      const value = Math.max(0, Math.floor(Number(input.value) || 0))
      draft[sportId][gender] = value
      capacityMessage = ''
      capacityError = ''
    })
  })

  root.querySelectorAll<HTMLInputElement>('[data-cricket-cap]').forEach((input) => {
    input.addEventListener('input', () => {
      const kind = input.dataset.cricketCap === 'overarm' ? 'overarm' : 'turf'
      const gender = input.dataset.capGender === 'female' ? 'female' : 'male'
      const draft = ensureCricketDraft()
      const value = Math.max(0, Math.floor(Number(input.value) || 0))
      if (kind === 'overarm') draft.overarm.male = value
      else if (gender === 'female') draft.turf.female = value
      else draft.turf.male = value
      capacityMessage = ''
      capacityError = ''
    })
  })

  root.querySelectorAll<HTMLInputElement>('[data-availability]').forEach((input) => {
    input.addEventListener('change', () => {
      const id = input.dataset.availability as SeatSportId
      ensureAvailabilityDraft()[id] = input.checked
      availabilityMessage = ''
      availabilityError = ''
      renderAdmin(root)
    })
  })

  root.querySelectorAll<HTMLInputElement>('[data-fee-id]').forEach((input) => {
    input.addEventListener('input', () => {
      const id = input.dataset.feeId as FeeId
      const draft = ensureFeeDraft()
      draft[id] = Math.max(0, Math.floor(Number(input.value) || 0))
      feeMessage = ''
      feeError = ''
    })
  })

  root.querySelectorAll<HTMLInputElement>('[data-age-sport]').forEach((input) => {
    input.addEventListener('input', () => {
      const sportId = input.dataset.ageSport as SeatSportId
      const bound = input.dataset.ageBound as 'min' | 'max'
      const draft = ensureAgeDraft()
      const value = Math.max(
        1,
        Math.min(120, Math.floor(Number(input.value) || (bound === 'min' ? 5 : 100))),
      )
      if (bound === 'min') draft[sportId].minAge = value
      else draft[sportId].maxAge = value
      ageMessage = ''
      ageError = ''
    })
  })

  root.querySelectorAll<HTMLButtonElement>('[data-admin]').forEach((btn) => {
    btn.addEventListener('click', (event) => {
      event.stopPropagation()
      const action = btn.dataset.admin
      if (action === 'logout') {
        clearAdminToken()
        adminAuthed = false
        adminAuthChecked = true
        loginError = ''
        loginBusy = false
        destroyAdmin()
        renderLogin(root)
        return
      }
      if (action === 'refresh') {
        void Promise.all([
          refreshRegistrations(),
          refreshCapacities(),
          refreshCricketCapacities(),
          refreshAgeLimits(),
          refreshFees(),
          refreshSportAvailability(),
        ]).then(() => {
          syncCapacityDraftFromLive()
          syncCricketDraftFromLive()
          syncAgeDraftFromLive()
          syncFeeDraftFromLive()
          syncAvailabilityDraftFromLive()
          capacityMessage = ''
          capacityError = ''
          ageMessage = ''
          ageError = ''
          tableMessage = ''
          tableError = ''
          renderAdmin(root)
        })
      } else if (action === 'csv') {
        void downloadExcel(rows).catch((error) => {
          tableError = error instanceof Error ? error.message : 'Could not export Excel'
          renderAdmin(root)
        })
      } else if (action === 'export-master') {
        try {
          downloadMasterExcel(regs)
          tableMessage = 'Master list Excel downloaded.'
          tableError = ''
        } catch (error) {
          tableError = error instanceof Error ? error.message : 'Could not export master list Excel'
          tableMessage = ''
        }
        renderAdmin(root)
      } else if (action === 'export-combinations') {
        try {
          downloadCombinationsExcel(regs, searchQuery)
          tableMessage = 'Combinations Excel downloaded.'
          tableError = ''
        } catch (error) {
          tableError =
            error instanceof Error ? error.message : 'Could not export combinations Excel'
          tableMessage = ''
        }
        renderAdmin(root)
      } else if (action === 'clear') {
        searchQuery = ''
        sportFilter = 'all'
        genderFilter = 'all'
        statusFilter = 'all'
        payFilter = 'all'
        collectorFilter = 'all'
        masterSportFilter = 'all'
        masterGenderFilter = 'all'
        masterFormatFilter = 'all'
        masterComboFilter = 'all'
        masterComboSide = 'any'
        masterSearchQuery = ''
        renderAdmin(root)
      } else if (action === 'master-clear') {
        masterSportFilter = 'all'
        masterGenderFilter = 'all'
        masterFormatFilter = 'all'
        masterComboFilter = 'all'
        masterComboSide = 'any'
        masterSearchQuery = ''
        renderAdmin(root)
      } else if (action === 'close-edit') {
        editTarget = null
        renderAdmin(root)
      } else if (action === 'view-registrations') {
        adminView = 'registrations'
        renderAdmin(root)
      } else if (action === 'view-receipts') {
        adminView = 'receipts'
        renderAdmin(root)
      } else if (action === 'view-combinations') {
        adminView = 'combinations'
        renderAdmin(root)
      } else if (action === 'view-master-list') {
        adminView = 'master-list'
        renderAdmin(root)
      } else if (action === 'view-badminton-pairs') {
        adminView = 'badminton-pairs'
        renderAdmin(root)
      } else if (action === 'view-badminton-pairs-female') {
        adminView = 'badminton-pairs-female'
        renderAdmin(root)
      } else if (action === 'view-tt-pairs') {
        adminView = 'tt-pairs'
        renderAdmin(root)
      } else if (action === 'view-tt-pairs-female') {
        adminView = 'tt-pairs-female'
        renderAdmin(root)
      } else if (action === 'view-pb-pairs') {
        adminView = 'pb-pairs'
        renderAdmin(root)
      } else if (action === 'view-pb-pairs-female') {
        adminView = 'pb-pairs-female'
        renderAdmin(root)
      } else if (action === 'view-carrom-singles') {
        adminView = 'carrom-singles'
        renderAdmin(root)
      } else if (action === 'view-carrom-singles-female') {
        adminView = 'carrom-singles-female'
        renderAdmin(root)
      } else if (action === 'view-chess-singles') {
        adminView = 'chess-singles'
        renderAdmin(root)
      } else if (action === 'view-chess-singles-female') {
        adminView = 'chess-singles-female'
        renderAdmin(root)
      } else if (action === 'close-preview') {
        previewReceiptKey = null
        renderAdmin(root)
      } else if (action === 'fill-all-ages') {
        const minInput = root.querySelector<HTMLInputElement>(
          'input[name="fillAgeMin"]',
        )
        const maxInput = root.querySelector<HTMLInputElement>(
          'input[name="fillAgeMax"]',
        )
        let minAge = Math.max(1, Math.min(120, Math.floor(Number(minInput?.value) || 5)))
        let maxAge = Math.max(1, Math.min(120, Math.floor(Number(maxInput?.value) || 100)))
        if (minAge > maxAge) {
          const swap = minAge
          minAge = maxAge
          maxAge = swap
        }
        const draft = ensureAgeDraft()
        for (const id of AGE_LIMIT_IDS) {
          draft[id] = { minAge, maxAge }
        }
        ageMessage = `Filled all sports to ${minAge}–${maxAge} — click Apply age limits to save.`
        ageError = ''
        renderAdmin(root)
      } else if (action === 'apply-age-limits') {
        const draft = ensureAgeDraft()
        for (const id of AGE_LIMIT_IDS) {
          if (draft[id].minAge > draft[id].maxAge) {
            ageError = `${sportLabel(id)}: min age cannot be greater than max age`
            ageMessage = ''
            renderAdmin(root)
            return
          }
        }
        ageSaving = true
        ageError = ''
        ageMessage = ''
        renderAdmin(root)
        void saveAgeLimits(draft)
          .then((saved) => {
            applyAgeLimits(saved)
            syncAgeDraftFromLive()
            ageMessage =
              'Age limits saved per sport. Registration form validates ages using each sport’s min/max.'
            ageError = ''
          })
          .catch((error) => {
            ageError =
              error instanceof Error ? error.message : 'Could not save age limits'
            ageMessage = ''
          })
          .finally(() => {
            ageSaving = false
            renderAdmin(root)
          })
      } else if (action === 'bulk-delete') {
        if (!selectedKeys.size || tableBusy) return
        const keys = [...selectedKeys]
        const uniqueRegIds = [
          ...new Set(keys.map((key) => parseRowKey(key).regId)),
        ]
        if (
          !confirm(
            `Delete ${keys.length} selected sport seat(s)?\nThis removes those sports from registrations (or the whole registration if it was the last sport).\nSeat counts will update automatically.`,
          )
        ) {
          return
        }
        tableBusy = true
        tableError = ''
        tableMessage = ''
        renderAdmin(root)
        void (async () => {
          try {
            // Prefer deleting whole registrations when every sport row of that reg is selected
            const regs = getRegistrations()
            const fullySelected: string[] = []
            const partialKeys: string[] = []
            for (const reg of regs) {
              if (!uniqueRegIds.includes(reg.id)) continue
              const sportKeys = reg.sports.length
                ? reg.sports.map((s) => rowKey(reg.id, s.sportId))
                : [rowKey(reg.id, null)]
              if (sportKeys.every((k) => selectedKeys.has(k))) {
                fullySelected.push(reg.id)
              } else {
                for (const k of sportKeys) {
                  if (selectedKeys.has(k)) partialKeys.push(k)
                }
              }
            }
            let deleted = 0
            if (fullySelected.length) {
              deleted += await bulkDeleteRegistrations(fullySelected)
            }
            for (const key of partialKeys) {
              const { regId, sportId } = parseRowKey(key)
              await removeSportOrRegistration(regId, sportId)
              deleted += 1
            }
            for (const key of keys) selectedKeys.delete(key)
            await afterTableChange(
              root,
              `Deleted ${deleted} item(s). Seat counts recalculated.`,
            )
          } catch (error) {
            tableBusy = false
            tableError =
              error instanceof Error ? error.message : 'Bulk delete failed'
            renderAdmin(root)
          }
        })()
      } else if (action === 'reset-db') {
        if (tableBusy) return
        const typed = prompt(
          'This permanently deletes ALL registrations and resets seat counts.\nType RESET to confirm:',
        )
        if (typed !== 'RESET') return
        tableBusy = true
        tableError = ''
        tableMessage = ''
        renderAdmin(root)
        void resetRegistrations()
          .then(async (deleted) => {
            selectedKeys.clear()
            editTarget = null
            await afterTableChange(
              root,
              `Database reset. Removed ${deleted} registration(s). All seats are open again.`,
            )
          })
          .catch((error) => {
            tableBusy = false
            tableError =
              error instanceof Error ? error.message : 'Reset failed'
            renderAdmin(root)
          })
      } else if (action === 'fill-all') {
        const fillInput = root.querySelector<HTMLInputElement>(
          'input[name="fillAllValue"]',
        )
        const value = Math.max(0, Math.floor(Number(fillInput?.value) || 16))
        const draft = ensureCapacityDraft()
        for (const id of ALL_SPORT_IDS) {
          draft[id] = { male: value, female: value }
        }
        capacityMessage = `Filled all sports to ${value} men & ${value} women — click Apply to save.`
        capacityError = ''
        renderAdmin(root)
      } else if (action === 'apply-availability') {
        availabilitySaving = true
        availabilityError = ''
        availabilityMessage = ''
        renderAdmin(root)
        void saveSportAvailability(ensureAvailabilityDraft())
          .then((saved) => {
            applySportEnabled(saved)
            syncAvailabilityDraftFromLive()
            availabilityMessage = 'Saved. Closed sports are hidden on the registration form.'
            availabilityError = ''
          })
          .catch((error) => {
            availabilityError =
              error instanceof Error ? error.message : 'Could not save sports'
            availabilityMessage = ''
          })
          .finally(() => {
            availabilitySaving = false
            renderAdmin(root)
          })
      } else if (action === 'apply-fees') {
        feeSaving = true
        feeError = ''
        feeMessage = ''
        renderAdmin(root)
        void saveFees(ensureFeeDraft())
          .then(() => {
            syncFeeDraftFromLive()
            feeMessage = 'Prices saved. The registration form uses these amounts on the payment page.'
            feeError = ''
          })
          .catch((error) => {
            feeError = error instanceof Error ? error.message : 'Could not save prices'
            feeMessage = ''
          })
          .finally(() => {
            feeSaving = false
            renderAdmin(root)
          })
      } else if (action === 'apply-capacities') {
        capacitySaving = true
        capacityError = ''
        capacityMessage = ''
        renderAdmin(root)
        void Promise.all([
          saveCapacities(ensureCapacityDraft()),
          saveCricketCapacities(ensureCricketDraft()),
        ])
          .then(() => {
            syncCapacityDraftFromLive()
            syncCricketDraftFromLive()
            capacityMessage =
              'Applied. Seats rebalanced by registration time — earlier registrations keep confirmed slots; later ones wait if full. Live badges updated.'
            capacityError = ''
          })
          .catch((error) => {
            capacityError =
              error instanceof Error
                ? error.message
                : 'Could not apply capacities'
            capacityMessage = ''
          })
          .finally(() => {
            capacitySaving = false
            renderAdmin(root)
          })
      }
    })
  })

  root.querySelector<HTMLInputElement>('[data-select-all]')?.addEventListener(
    'change',
    (event) => {
      const checked = (event.target as HTMLInputElement).checked
      for (const row of rows) {
        const key = rowKey(row.registration.id, row.sport?.sportId)
        if (checked) selectedKeys.add(key)
        else selectedKeys.delete(key)
      }
      renderAdmin(root)
    },
  )

  root.querySelectorAll<HTMLInputElement>('[data-select-row]').forEach((input) => {
    input.addEventListener('change', () => {
      const key = input.dataset.selectRow || ''
      if (!key) return
      if (input.checked) selectedKeys.add(key)
      else selectedKeys.delete(key)
      renderAdmin(root)
    })
  })

  root.querySelectorAll<HTMLButtonElement>('[data-edit-row]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.editRow || ''
      if (!key) return
      const parsed = parseRowKey(key)
      editTarget = parsed
      tableError = ''
      renderAdmin(root)
    })
  })

  root.querySelectorAll<HTMLButtonElement>('[data-drop-player]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.dropRow || ''
      const slot = btn.dataset.dropPlayer === 'player1' ? 'player1' : 'player2'
      if (!key || tableBusy) return
      const { regId, sportId } = parseRowKey(key)
      if (!sportId) return
      const reg = getRegistrations().find((item) => item.id === regId)
      const sport = reg?.sports.find((item) => item.sportId === sportId)
      if (!reg || !sport || sport.format !== 'double') return
      const removed =
        (slot === 'player1' ? sport.player1Name : sport.player2Name)?.trim() ||
        'this player'
      const kept =
        (slot === 'player1' ? sport.player2Name : sport.player1Name)?.trim() ||
        'The other player'
      const sportName = sportLabel(sportId)
      if (
        !confirm(
          `Remove ${removed} from ${sportName} doubles?\n${kept} stays registered as a single, and one seat is freed.\nThe payment on this receipt is not changed.`,
        )
      ) {
        return
      }
      tableBusy = true
      tableError = ''
      tableMessage = ''
      renderAdmin(root)
      void dropDoublesPlayer(regId, sportId, slot)
        .then(async (name) => {
          await afterTableChange(
            root,
            `${name} removed from ${sportName}. The other player is now a single and one seat is free.`,
          )
        })
        .catch((error) => {
          tableBusy = false
          tableError = error instanceof Error ? error.message : 'Could not remove that player'
          renderAdmin(root)
        })
    })
  })

  root.querySelectorAll<HTMLButtonElement>('[data-delete-row]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.deleteRow || ''
      if (!key || tableBusy) return
      const { regId, sportId } = parseRowKey(key)
      const reg = getRegistrations().find((r) => r.id === regId)
      const sportName = sportId ? sportLabel(sportId) : 'entry'
      if (
        !confirm(
          `Delete ${sportName} for ${reg?.fullName || regId}?\nSeat counts will update automatically.`,
        )
      ) {
        return
      }
      tableBusy = true
      tableError = ''
      tableMessage = ''
      renderAdmin(root)
      void removeSportOrRegistration(regId, sportId)
        .then(async () => {
          selectedKeys.delete(key)
          await afterTableChange(
            root,
            `Deleted ${sportName}. Seat counts recalculated.`,
          )
        })
        .catch((error) => {
          tableBusy = false
          tableError =
            error instanceof Error ? error.message : 'Delete failed'
          renderAdmin(root)
        })
    })
  })

  root
    .querySelector('[data-close-edit-backdrop]')
    ?.addEventListener('click', (event) => {
      if (event.target === event.currentTarget) {
        editTarget = null
        renderAdmin(root)
      }
    })

  root.querySelectorAll<HTMLElement>('[data-preview-receipt]').forEach((el) => {
    el.addEventListener('click', (event) => {
      event.preventDefault()
      event.stopPropagation()
      previewReceiptKey = el.dataset.previewReceipt || null
      renderAdmin(root)
    })
  })

  root
    .querySelector('[data-close-preview-backdrop]')
    ?.addEventListener('click', (event) => {
      if (event.target === event.currentTarget) {
        previewReceiptKey = null
        renderAdmin(root)
      }
    })

  root.querySelector<HTMLFormElement>('[data-edit-form]')?.addEventListener(
    'submit',
    (event) => {
      event.preventDefault()
      if (tableBusy) return
      const form = event.currentTarget as HTMLFormElement
      const data = new FormData(form)
      const regId = String(data.get('regId') || '')
      const sportIdRaw = String(data.get('sportId') || '')
      const reg = getRegistrations().find((r) => r.id === regId)
      if (!reg) {
        tableError = 'Registration not found'
        renderAdmin(root)
        return
      }

      const next: Registration = {
        ...reg,
        fullName: String(data.get('fullName') || '').trim(),
        mobile: normalizeMobile(String(data.get('mobile') || '')),
        location: String(data.get('location') || '').trim(),
        gender: (String(data.get('gender') || reg.gender) as Gender) || reg.gender,
        sports: reg.sports.map((s) => {
          if (!sportIdRaw || s.sportId !== sportIdRaw) return s
          const cricketSeat = s.sportId === 'turf' || s.sportId === 'overarm'
          const format = cricketSeat
            ? 'single'
            : ((String(data.get('format') || s.format) || 'single') as PlayFormat)
          const skillRaw = String(data.get('skill') || s.skill || '')
          const updated: SelectedSport = {
            ...s,
            format,
            skill: cricketSeat ? skillRaw : s.skill,
            player1Name: String(data.get('player1Name') || '').trim(),
            player1Mobile: sanitizeMobileInput(
              String(data.get('player1Mobile') || ''),
            ),
            player1Age: parseAge(
              String(data.get('player1Age') || ''),
              (sportIdRaw || undefined) as SeatSportId | undefined,
            ),
            player2Name: String(data.get('player2Name') || '').trim(),
            player2Mobile: sanitizeMobileInput(
              String(data.get('player2Mobile') || ''),
            ),
            player2Age: parseAge(
              String(data.get('player2Age') || ''),
              (sportIdRaw || undefined) as SeatSportId | undefined,
            ),
          }
          return updated
        }),
      }

      if (!next.fullName) {
        tableError = 'Full name is required'
        renderAdmin(root)
        return
      }

      next.mobile = sanitizeMobileInput(next.mobile)

      tableBusy = true
      tableError = ''
      tableMessage = ''
      renderAdmin(root)
      void updateRegistration(next)
        .then(async () => {
          editTarget = null
          await afterTableChange(
            root,
            'Registration updated. Seat counts recalculated.',
          )
        })
        .catch((error) => {
          tableBusy = false
          tableError =
            error instanceof Error ? error.message : 'Update failed'
          renderAdmin(root)
        })
    },
  )

  if (activeName) {
    const restore =
      root.querySelector<HTMLInputElement>(`#${CSS.escape(activeName)}`) ||
      root.querySelector<HTMLInputElement>(`[name="${CSS.escape(activeName)}"]`)
    if (restore) {
      restore.focus()
      if (activePos !== null) {
        try {
          restore.setSelectionRange(activePos, activePos)
        } catch {
          // number inputs may not support selection
        }
      }
    }
  }
}

export function isAdminRoute(): boolean {
  const hash = location.hash.replace(/^#/, '')
  return hash === '/admin' || hash.startsWith('/admin/')
}
