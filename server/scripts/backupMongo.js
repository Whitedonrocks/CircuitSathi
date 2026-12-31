/**
 * Automated MongoDB backup script with 30-day retention pruning.
 * Note (SRS v1.1 Section 6): MongoDB Atlas M0 does not include automated backups.
 * Upgrade to Atlas M10+ in production; use this script for local/M0 backups.
 */
const { execFile } = require('child_process');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/circuitsathi';
const BACKUP_DIR = process.env.BACKUP_DIR || path.resolve(__dirname, '../../backups');
const RETENTION_DAYS = Number(process.env.BACKUP_RETENTION_DAYS || 30);

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function pruneOldBackups() {
  const cutoffMs = Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000;
  const entries = fs.readdirSync(BACKUP_DIR);
  for (const name of entries) {
    const fullPath = path.join(BACKUP_DIR, name);
    const stats = fs.statSync(fullPath);
    if (stats.mtimeMs < cutoffMs) {
      fs.rmSync(fullPath, { recursive: true, force: true });
      console.log(`[backup] Pruned expired backup: ${name}`);
    }
  }
}

function runBackup() {
  ensureDir(BACKUP_DIR);
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const archivePath = path.join(BACKUP_DIR, `circuitsathi-${timestamp}.archive.gz`);

  console.log(`[backup] Starting mongodump -> ${archivePath}`);
  execFile(
    'mongodump',
    [`--uri=${MONGO_URI}`, `--archive=${archivePath}`, '--gzip'],
    (error, stdout, stderr) => {
      if (error) {
        console.error('[backup] mongodump failed:', error.message);
        if (stderr) console.error(stderr);
        process.exit(1);
      }
      if (stdout) console.log(stdout);
      console.log('[backup] Backup completed successfully.');
      pruneOldBackups();
    }
  );
}

runBackup();
