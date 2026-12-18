// Wallet sign-in: the server issues a one-time challenge, the wallet signs it, the server verifies the
// signature with CCC and returns a short-lived session token bound to the wallet's verified identity.
//
// The session proves control of a signing key. Control of a business's split is proved separately, on
// chain: the registry cell can only be created or replaced by the wallet whose lock holds it.
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { ccc } from '@ckb-ccc/core';

export type Session = { identity: string; address: string; exp: number };

const CHALLENGE_TTL_MS = 10 * 60_000;
const SESSION_TTL_MS = 24 * 3600_000;

export class Auth {
  private readonly secret: Buffer;
  private readonly challenges = new Map<string, { address: string; exp: number }>();

  constructor(secret: string) {
    if (secret.length < 32) throw new Error('session secret must be at least 32 characters');
    this.secret = Buffer.from(secret);
  }

  challenge(address: string, now = Date.now()): string {
    for (const [nonce, c] of this.challenges) if (c.exp < now) this.challenges.delete(nonce);
    if (this.challenges.size > 10_000) throw new Error('too many pending sign-ins; try again shortly');
    const nonce = randomBytes(16).toString('hex');
    this.challenges.set(nonce, { address, exp: now + CHALLENGE_TTL_MS });
    return `Sign in to Clue\n\nAddress: ${address}\nNonce: ${nonce}\nIssued at: ${new Date(now).toISOString()}`;
  }

  /** Verifies a signed challenge. Each challenge can be used once. Returns a session token. */
  async verify(address: string, message: string, signature: unknown, now = Date.now()): Promise<{ token: string; session: Session }> {
    const nonce = /\nNonce: ([0-9a-f]{32})\n/.exec(message)?.[1];
    const pending = nonce ? this.challenges.get(nonce) : undefined;
    if (!nonce || !pending || pending.exp < now || pending.address !== address || !message.includes(`\nAddress: ${address}\n`)) {
      throw new Error('this sign-in request has expired or does not match; start again');
    }
    this.challenges.delete(nonce);
    const raw = signature as { signature?: unknown; identity?: unknown; signType?: unknown };
    if (typeof raw.signature !== 'string' || typeof raw.identity !== 'string' || typeof raw.signType !== 'string') {
      throw new Error('the signature is incomplete');
    }
    const sig = { signature: raw.signature, identity: raw.identity, signType: raw.signType } as ccc.Signature;
    const ok = await ccc.Signer.verifyMessage(message, sig).catch(() => false);
    if (!ok) throw new Error('the signature does not match the message');
    const session: Session = { identity: `${sig.signType}:${sig.identity}`, address, exp: now + SESSION_TTL_MS };
    return { token: this.sign(session), session };
  }

  /** Returns the session for a bearer token, or null if it is missing, forged or expired. */
  session(authorization: string | undefined, now = Date.now()): Session | null {
    const token = authorization?.startsWith('Bearer ') ? authorization.slice(7) : '';
    const [body, mac] = token.split('.');
    if (!body || !mac) return null;
    const expected = this.mac(body);
    const given = Buffer.from(mac);
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
    try {
      const s = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as Session;
      return s.exp > now ? s : null;
    } catch {
      return null;
    }
  }

  private sign(s: Session): string {
    const body = Buffer.from(JSON.stringify(s)).toString('base64url');
    return `${body}.${this.mac(body).toString()}`;
  }

  private mac(body: string): Buffer {
    return Buffer.from(createHmac('sha256', this.secret).update(body).digest('base64url'));
  }
}
