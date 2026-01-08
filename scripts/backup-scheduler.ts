import { execSync, spawn } from 'child_process';

const BACKUP_INTERVAL_MS = 60 * 60 * 1000;

function runBackup() {
  console.log(`[${new Date().toISOString()}] Starting scheduled backup...`);
  
  try {
    const backup = spawn('npx', ['tsx', 'scripts/backup-database.ts'], {
      stdio: 'inherit',
      env: process.env,
    });
    
    backup.on('close', (code) => {
      if (code === 0) {
        console.log(`[${new Date().toISOString()}] Backup completed successfully`);
      } else {
        console.error(`[${new Date().toISOString()}] Backup failed with code ${code}`);
      }
    });
    
    backup.on('error', (error) => {
      console.error(`[${new Date().toISOString()}] Backup error:`, error);
    });
  } catch (error) {
    console.error(`[${new Date().toISOString()}] Failed to start backup:`, error);
  }
}

console.log(`[${new Date().toISOString()}] Backup scheduler started`);
console.log(`Backups will run every ${BACKUP_INTERVAL_MS / 1000 / 60} minutes`);

runBackup();

setInterval(runBackup, BACKUP_INTERVAL_MS);

process.on('SIGINT', () => {
  console.log('Scheduler stopped');
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('Scheduler stopped');
  process.exit(0);
});
