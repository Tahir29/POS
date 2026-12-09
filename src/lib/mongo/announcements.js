// src/lib/mongo/announcements.js
//
// Store announcements written by lucira-pos-admin (its Announcements page)
// and shown on the POS dashboard. The POS only READS adminAnnouncements —
// the admin owns that collection. What the POS writes is its own
// announcementReads_POS: who has already seen a "show once" announcement.
//
//   adminAnnouncements    { message, mode: 'pinned'|'once', allStores, storeIds: number[],
//                           active, revision, createdAt, createdBy, updatedAt, updatedBy }
//   announcementReads_POS { _id: "<id>:<revision>:<env>:<username>", announcementId,
//                           revision, env, username, companyId, seenAt }
//
// pinned: on the dashboard of every targeted store until the admin turns it off.
// once:   a toast for each staff login until they close it; editing the text
//         (a new revision) shows it to everyone again. Reads are per OrnaVerse
//         environment, so a UAT test login closing it doesn't hide it on LIVE.

import { ObjectId } from 'mongodb';
import { getDb } from './client';

const ANNOUNCEMENTS = 'adminAnnouncements'; // owned by lucira-pos-admin — never written here
const READS = 'announcementReads_POS';
const MAX_SHOWN = 20;

const userKey = (username) => String(username ?? '').trim().toLowerCase();
const readId = (id, revision, env, user) => `${id}:${revision}:${env}:${user}`;

function storeFilter(companyId) {
  return companyId != null
    ? { $or: [{ allStores: true }, { storeIds: companyId }] }
    : { allStores: true }; // no store recorded on the session yet — only "all stores" ones
}

/**
 * Active announcements for this login: every pinned one for the store, plus
 * the "show once" ones this user hasn't closed yet.
 * @param {{ env: string, companyId: number|null, username: string }} params
 * @returns {Promise<{ id: string, message: string, mode: 'pinned'|'once', revision: number, createdAt: Date }[]>}
 */
export async function listAnnouncementsForUser({ env, companyId, username }) {
  const db = await getDb();
  const user = userKey(username);
  const docs = await db.collection(ANNOUNCEMENTS)
    .find({ active: true, mode: { $in: ['pinned', 'once'] }, ...storeFilter(companyId) })
    .sort({ createdAt: -1 })
    .limit(MAX_SHOWN)
    .toArray();

  const once = docs.filter((d) => d.mode === 'once');
  let seen = new Set();
  if (once.length && user) {
    const ids = once.map((d) => readId(d._id, d.revision ?? 1, env, user));
    const reads = await db.collection(READS).find({ _id: { $in: ids } }, { projection: { _id: 1 } }).toArray();
    seen = new Set(reads.map((r) => r._id));
  }

  return docs
    .filter((d) => d.mode === 'pinned' || (user && !seen.has(readId(d._id, d.revision ?? 1, env, user))))
    .map((d) => ({
      id: String(d._id),
      message: String(d.message ?? ''),
      mode: d.mode,
      revision: d.revision ?? 1,
      createdAt: d.createdAt ?? null,
    }));
}

/**
 * Records that this user closed a "show once" announcement. Only for one that
 * is active, "once", and targeted at their store — anything else is ignored.
 * @returns {Promise<boolean>} whether it was recorded
 */
export async function markAnnouncementSeen({ id, revision, env, companyId, username }) {
  const user = userKey(username);
  if (!user || !ObjectId.isValid(id)) return false;
  const db = await getDb();
  const doc = await db.collection(ANNOUNCEMENTS).findOne(
    { _id: new ObjectId(id), active: true, mode: 'once', ...storeFilter(companyId) },
    { projection: { revision: 1 } },
  );
  if (!doc || (doc.revision ?? 1) !== revision) return false;

  const _id = readId(doc._id, revision, env, user);
  await db.collection(READS).updateOne(
    { _id },
    { $setOnInsert: { announcementId: String(doc._id), revision, env, username: user, companyId: companyId ?? null, seenAt: new Date() } },
    { upsert: true },
  );
  return true;
}
