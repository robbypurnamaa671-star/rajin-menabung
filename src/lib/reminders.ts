// Local reminders through @capacitor/local-notifications. No server and no push service:
// Android's alarm manager shows them on the device. In a browser preview they are saved
// but cannot fire.
import { Capacitor } from '@capacitor/core'
import { LocalNotifications, type LocalNotificationSchema } from '@capacitor/local-notifications'
import type { Reminder } from './types'

export const remindersSupported = () => Capacitor.isNativePlatform()

export const WEEKDAYS = [1, 2, 3, 4, 5]

/** The weekdays (0 = Sunday) a reminder fires on, or null for every day. */
export function reminderDays(r: Reminder): number[] | null {
  if (r.frequency === 'daily') return null
  if (r.frequency === 'weekdays') return WEEKDAYS
  return r.days
}

const hm = (t: string) => {
  const [hour, minute] = t.split(':').map(Number)
  return { hour, minute }
}

/** Notification ids: 100 + reminder index * 10 + (weekday + 1), or + 0 for daily. */
export function buildSchedule(list: Reminder[]): LocalNotificationSchema[] {
  const out: LocalNotificationSchema[] = []
  list.slice(0, 5).forEach((r, i) => {
    if (!r.enabled) return
    const base = 100 + i * 10
    const days = reminderDays(r)
    const common = { title: 'Rajin Menabung', body: r.message, smallIcon: 'ic_stat_notify', iconColor: '#16a34a' }
    if (!days) out.push({ ...common, id: base, schedule: { on: hm(r.time), allowWhileIdle: true } })
    else
      for (const d of days)
        // Capacitor weekdays: 1 = Sunday … 7 = Saturday
        out.push({ ...common, id: base + d + 1, schedule: { on: { weekday: d + 1, ...hm(r.time) }, allowWhileIdle: true } })
  })
  return out
}

export async function ensurePermission(): Promise<boolean> {
  if (!remindersSupported()) return false
  try {
    let p = await LocalNotifications.checkPermissions()
    if (p.display === 'prompt' || p.display === 'prompt-with-rationale') p = await LocalNotifications.requestPermissions()
    return p.display === 'granted'
  } catch {
    return false
  }
}

export async function syncReminders(list: Reminder[]): Promise<void> {
  if (!remindersSupported()) return
  try {
    const pending = await LocalNotifications.getPending()
    const ours = pending.notifications.filter((n) => n.id >= 100 && n.id < 200)
    if (ours.length) await LocalNotifications.cancel({ notifications: ours.map((n) => ({ id: n.id })) })
    const next = buildSchedule(list)
    if (!next.length) return
    const p = await LocalNotifications.checkPermissions()
    if (p.display !== 'granted') return
    await LocalNotifications.schedule({ notifications: next })
  } catch {
    /* reminders must never break the app */
  }
}

export async function testReminder(message: string): Promise<boolean> {
  if (!(await ensurePermission())) return false
  try {
    await LocalNotifications.schedule({
      notifications: [{ id: 199, title: 'Rajin Menabung', body: message, smallIcon: 'ic_stat_notify', iconColor: '#16a34a', schedule: { at: new Date(Date.now() + 5000), allowWhileIdle: true } }],
    })
    return true
  } catch {
    return false
  }
}
