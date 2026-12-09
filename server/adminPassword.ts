// npm run admin:password: sets the Super Admin's sign-in email and password from
// the terminal, creating the Super Admin if there isn't one yet. For choosing
// your own password at the start, or when the Super Admin has forgotten theirs.
// Anyone who can run this already has access to the server and its database.
import { createInterface } from 'node:readline/promises';
import { setSuperAdminCredentials } from './bootstrap/superAdmin.js';
import { loadConfig, loadEnvFiles, siteUrl } from './config.js';
import { runMigrations } from './db/migrate.js';
import { createPostgresDatabase, redactConnectionString } from './db/postgres.js';
import { seedBaseline } from './db/seed.js';
import { consoleLogger as logger } from './logger.js';

const input = process.stdin;
const output = process.stdout;
const LINE_BREAK = /\r?\n/;

/** Reads a line without echoing it, so the password never appears on screen. */
function askSecret(prompt: string): Promise<string> {
  return new Promise((resolve, reject) => {
    output.write(prompt);
    let value = '';
    const finish = (error?: Error) => {
      input.off('data', onData);
      input.setRawMode?.(false);
      input.pause();
      output.write('\n');
      if (error) reject(error);
      else resolve(value);
    };
    const onData = (chunk: string) => {
      for (const char of chunk) {
        if (char === '\r' || char === '\n') return finish();
        if (char === '\u0003') return finish(new Error('Cancelled.')); // Ctrl+C
        if (char === '\u007f' || char === '\b') value = value.slice(0, -1);
        else if (char >= ' ') value += char;
      }
    };
    input.setRawMode?.(true);
    input.setEncoding('utf8');
    input.resume();
    input.on('data', onData);
  });
}

async function askNewPassword(): Promise<string | null> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const first = await askSecret('New password (at least 12 characters, not shown as you type): ');
    if (first.length < 12) {
      console.log('That is shorter than 12 characters. Try again.');
      continue;
    }
    const second = await askSecret('Type it again: ');
    if (second !== first) {
      console.log('The two passwords are different. Try again.');
      continue;
    }
    return first;
  }
  return null;
}

/** Without a terminal (e.g. piped input), reads three lines: email (blank keeps it), password, password again. */
async function readPipedAnswers(): Promise<{ email: string; password: string | null }> {
  const chunks: Buffer[] = [];
  for await (const chunk of input) chunks.push(Buffer.from(chunk as Buffer));
  const [email = '', first = '', second = ''] = Buffer.concat(chunks).toString('utf8').split(LINE_BREAK);
  if (first.length < 12) {
    console.error('The password must be at least 12 characters.');
    return { email, password: null };
  }
  if (first !== second) {
    console.error('The two passwords are different.');
    return { email, password: null };
  }
  return { email: email.trim(), password: first };
}

async function main(): Promise<number> {
  loadEnvFiles();
  const config = loadConfig();
  const db = createPostgresDatabase(config.DATABASE_URL, logger);
  try {
    try {
      await db.query('SELECT 1');
    } catch {
      console.error(
        `Could not connect to PostgreSQL at ${redactConnectionString(config.DATABASE_URL)}. Start the database first, then try again.`,
      );
      return 1;
    }
    await runMigrations(db);
    await seedBaseline(db);

    const [current] = await db.query<{ email: string; full_name: string }>(
      'SELECT email, full_name FROM users WHERE is_super_admin LIMIT 1',
    );
    console.log(
      current
        ? `\nThe Super Admin account is ${current.email}. This sets a new password, and can change the email.`
        : '\nThere is no Super Admin yet. This creates one.',
    );

    const fallbackEmail = current?.email ?? config.ADMIN_EMAIL;
    let typed: string;
    let password: string | null;
    if (input.isTTY) {
      const lines = createInterface({ input, output });
      typed = (await lines.question(`Email address (press Enter to keep ${fallbackEmail}): `)).trim();
      lines.close();
      password = await askNewPassword();
    } else {
      ({ email: typed, password } = await readPipedAnswers());
    }
    if (!password) {
      console.error('No changes made.');
      return 1;
    }

    const result = await setSuperAdminCredentials(db, {
      email: typed || fallbackEmail,
      password,
      name: current?.full_name ?? config.ADMIN_NAME,
    });
    console.log(
      result.status === 'created'
        ? `\nCreated the Super Admin account ${result.email}.`
        : `\nSaved. The Super Admin signs in as ${result.email} with the new password. Any open Super Admin sessions were signed out.`,
    );
    console.log(`Sign in at ${siteUrl(config)}/admin/sign-in\n`);
    return 0;
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    return 1;
  } finally {
    await db.close();
  }
}

process.exitCode = await main();
