import { spawn } from 'child_process';
import { log } from './index';

const BACKUP_INTERVAL_MS = 60 * 60 * 1000;

function runBackup() {
  log('Starting scheduled backup...', 'backup');
  
  const backup = spawn('npx', ['tsx', 'scripts/backup-database.ts'], {
    stdio: 'inherit',
    env: process.env,
  });
  
  backup.on('close', (code) => {
    if (code === 0) {
      log('Backup completed successfully', 'backup');
    } else {
      log(`Backup failed with code ${code}`, 'backup');
    }
  });
  
  backup.on('error', (error) => {
    log(`Backup error: ${error.message}`, 'backup');
  });
}

export function startBackupScheduler() {
  if (process.env.NODE_ENV !== 'production') {
    log('Backup scheduler disabled in development mode', 'backup');
    return;
  }
  
  log('Backup scheduler started - backups will run every hour', 'backup');
  
  setTimeout(() => {
    runBackup();
  }, 5000);
  
  setInterval(runBackup, BACKUP_INTERVAL_MS);
}
