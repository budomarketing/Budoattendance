import { execSync } from 'child_process';
import { Storage } from '@google-cloud/storage';
import * as fs from 'fs';

const REPLIT_SIDECAR_ENDPOINT = "http://127.0.0.1:1106";
const DATABASE_URL = process.env.DATABASE_URL;
const BACKUP_RETENTION_HOURS = 48;

function getBucketId(): string {
  const privateDir = process.env.PRIVATE_OBJECT_DIR || '';
  const match = privateDir.match(/^\/([^/]+)\//);
  if (!match) {
    throw new Error('Could not extract bucket ID from PRIVATE_OBJECT_DIR');
  }
  return match[1];
}

function getObjectStorageClient(): Storage {
  return new Storage({
    credentials: {
      audience: "replit",
      subject_token_type: "access_token",
      token_url: `${REPLIT_SIDECAR_ENDPOINT}/token`,
      type: "external_account",
      credential_source: {
        url: `${REPLIT_SIDECAR_ENDPOINT}/credential`,
        format: {
          type: "json",
          subject_token_field_name: "access_token",
        },
      },
      universe_domain: "googleapis.com",
    },
    projectId: "",
  });
}

async function createBackup() {
  if (!DATABASE_URL) {
    console.error('DATABASE_URL environment variable is not set');
    process.exit(1);
  }

  const bucketId = getBucketId();
  const backupFolder = `backups`;

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupFileName = `backup-${timestamp}.sql.gz`;
  const tempFilePath = `/tmp/${backupFileName}`;

  console.log(`[${new Date().toISOString()}] Starting database backup...`);

  try {
    console.log('Running pg_dump...');
    execSync(
      `pg_dump "${DATABASE_URL}" --no-owner --no-acl | gzip > ${tempFilePath}`,
      { stdio: 'inherit' }
    );

    const stats = fs.statSync(tempFilePath);
    console.log(`Backup file created: ${tempFilePath} (${(stats.size / 1024 / 1024).toFixed(2)} MB)`);

    const storage = getObjectStorageClient();
    const bucket = storage.bucket(bucketId);
    const destination = `.private/${backupFolder}/${backupFileName}`;

    console.log(`Uploading to object storage: ${destination}`);
    await bucket.upload(tempFilePath, {
      destination,
      metadata: {
        contentType: 'application/gzip',
        metadata: {
          createdAt: new Date().toISOString(),
          type: 'database-backup',
        },
      },
    });

    console.log('Backup uploaded successfully');

    fs.unlinkSync(tempFilePath);

    await cleanupOldBackups(bucket, `.private/${backupFolder}`);

    console.log(`[${new Date().toISOString()}] Backup completed successfully: ${backupFileName}`);
  } catch (error) {
    console.error('Backup failed:', error);
    process.exit(1);
  }
}

async function cleanupOldBackups(bucket: any, backupFolder: string) {
  console.log('Cleaning up old backups...');

  try {
    const [files] = await bucket.getFiles({ prefix: backupFolder });
    const cutoffTime = Date.now() - BACKUP_RETENTION_HOURS * 60 * 60 * 1000;

    let deletedCount = 0;
    for (const file of files) {
      const [metadata] = await file.getMetadata();
      const createdAt = metadata?.timeCreated;

      if (createdAt) {
        const fileTime = new Date(createdAt).getTime();
        if (fileTime < cutoffTime) {
          await file.delete();
          deletedCount++;
          console.log(`Deleted old backup: ${file.name}`);
        }
      }
    }

    console.log(`Cleanup complete. Removed ${deletedCount} old backups.`);
  } catch (error) {
    console.error('Cleanup warning:', error);
  }
}

createBackup();
