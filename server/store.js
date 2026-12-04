import { MongoClient } from 'mongodb';
import { mkdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

let connection;
let local;

async function database() {
  if (!connection) {
    const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 6000 });
    connection = client.connect()
      .then(() => client.db(process.env.MONGODB_DATABASE || 'qaytadars'))
      .catch((error) => {
        connection = undefined;
        void client.close();
        throw error;
      });
  }
  return connection;
}

function sqlite() {
  if (!local) {
    mkdirSync('.runtime', { recursive: true });
    local = new DatabaseSync('.runtime/qaytadars.db');
    local.exec(`PRAGMA journal_mode=WAL;
      PRAGMA busy_timeout=5000;
      CREATE TABLE IF NOT EXISTS records (
        bucket TEXT NOT NULL, id TEXT NOT NULL, value TEXT NOT NULL,
        PRIMARY KEY(bucket,id)
      );`);
  }
  return local;
}

async function collection(bucket) {
  if (process.env.MONGODB_URI) return (await database()).collection(bucket);
  if (process.env.VERCEL) throw new Error('MONGODB_URI is required in deployment');
  return null;
}

export async function get(bucket, id) {
  const db = await collection(bucket);
  if (db) {
    const value = await db.findOne({ _id: id });
    return value ? { ...value, id: value._id } : null;
  }
  const row = sqlite().prepare('SELECT value FROM records WHERE bucket=? AND id=?').get(bucket, id);
  return row ? JSON.parse(row.value) : null;
}

export async function list(bucket, filter = {}, limit = 200) {
  const db = await collection(bucket);
  if (db) return (await db.find(filter).sort({ updatedAt: -1 }).limit(limit).toArray()).map(value => ({ ...value, id: value._id }));
  const fields = Object.entries(filter);
  const clause = fields.map(() => 'AND json_extract(value, ?) = ?').join(' ');
  const parameters = fields.flatMap(([key, value]) => ['$.' + key, value]);
  return sqlite().prepare(`SELECT value FROM records WHERE bucket=? ${clause}
    ORDER BY json_extract(value, '$.updatedAt') DESC LIMIT ?`)
    .all(bucket, ...parameters, limit).map(row => JSON.parse(row.value));
}

export async function save(bucket, value) {
  const db = await collection(bucket);
  const record = { ...value, updatedAt: Date.now() };
  delete record._id;
  if (db) await db.replaceOne({ _id: record.id }, { ...record, _id: record.id }, { upsert: true });
  else sqlite().prepare(`INSERT INTO records(bucket,id,value) VALUES(?,?,?)
    ON CONFLICT(bucket,id) DO UPDATE SET value=excluded.value`).run(bucket, record.id, JSON.stringify(record));
  return record;
}

export async function insert(bucket, value) {
  const db = await collection(bucket);
  const record = { ...value, updatedAt: Date.now() };
  if (db) {
    try { await db.insertOne({ ...record, _id: record.id }); }
    catch (error) { if (error.code === 11000) return null; throw error; }
  } else {
    const result = sqlite().prepare('INSERT OR IGNORE INTO records VALUES(?,?,?)')
      .run(bucket, record.id, JSON.stringify(record));
    if (!result.changes) return null;
  }
  return record;
}

export async function saveLessonQuestions(id, questions) {
  const db = await collection('generated');
  if (db) await db.updateOne({ _id: id, questions: { $size: 0 } }, { $set: { questions } });
  else sqlite().prepare("UPDATE records SET value=json_set(value,'$.questions',json(?)) WHERE bucket='generated' AND id=? AND json_array_length(value,'$.questions')=0")
    .run(JSON.stringify(questions), id);
  return get('generated', id);
}

export async function remove(bucket, id) {
  const db = await collection(bucket);
  if (db) await db.deleteOne({ _id: id });
  else sqlite().prepare('DELETE FROM records WHERE bucket=? AND id=?').run(bucket, id);
}

export async function consume(id, limit) {
  const db = await collection('quotas');
  if (db) {
    try {
      const result = await db.updateOne({ _id: id, count: { $lt: limit } },
        { $inc: { count: 1 }, $setOnInsert: { created: new Date() } }, { upsert: true });
      return Boolean(result.modifiedCount || result.upsertedCount);
    } catch (error) { if (error.code === 11000) return false; throw error; }
  }
  return Boolean(sqlite().prepare(`INSERT INTO records VALUES('quotas', ?, '{"count":1}')
    ON CONFLICT(bucket,id) DO UPDATE SET value=json_set(value,'$.count',json_extract(value,'$.count')+1)
    WHERE json_extract(value,'$.count') < ?`).run(id, limit).changes);
}

export async function refund(id) {
  const db = await collection('quotas');
  if (db) await db.updateOne({ _id: id, count: { $gt: 0 } }, { $inc: { count: -1 } });
  else sqlite().prepare(`UPDATE records SET value=json_set(value,'$.count',json_extract(value,'$.count')-1)
    WHERE bucket='quotas' AND id=? AND json_extract(value,'$.count')>0`).run(id);
}
