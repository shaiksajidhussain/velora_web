// Prints the ADMIN_PASSWORD_HASH value for a password, and a fresh ADMIN_SESSION_SECRET, to paste
// into the hosting provider's environment variables (never into the repository).
// Usage: node scripts/hash-admin-password.mjs   (asks for the password; it never appears in argv or history)
import { randomBytes, scryptSync } from 'node:crypto'
import { createInterface } from 'node:readline'

const rl = createInterface({ input: process.stdin, output: process.stderr, terminal: true })
// Don't echo the password as it is typed.
rl._writeToOutput = () => {}
process.stderr.write('Dashboard password (16+ characters): ')
rl.question('', (password) => {
  rl.close()
  process.stderr.write('\n')
  if (password.length < 16) {
    console.error('Use at least 16 characters.')
    process.exit(1)
  }
  const salt = randomBytes(16)
  console.log(`ADMIN_PASSWORD_HASH=scrypt$${salt.toString('hex')}$${scryptSync(password, salt, 32).toString('hex')}`)
  console.log(`ADMIN_SESSION_SECRET=${randomBytes(32).toString('base64url')}`)
})
