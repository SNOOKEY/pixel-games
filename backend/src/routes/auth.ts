import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { DataStore } from '../db/store.js';
import {
  AuthenticatedRequest,
  requireAuth,
  signUserToken,
} from '../middleware/auth.js';
import { PublicUser, User } from '../types.js';

function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    role: user.role,
    createdAt: user.createdAt,
  };
}

export function createAuthRouter(store: DataStore): Router {
  const router = Router();

  router.post('/register', async (req, res) => {
    try {
      const { email, password, username, role } = req.body as {
        email?: string;
        password?: string;
        username?: string;
        role?: 'player' | 'creator';
      };

      if (!email || !password || password.length < 6) {
        res.status(400).json({
          error: 'Valid email and password (min 6 chars) are required.',
        });
        return;
      }

      const existing = await store.findUserByEmail(email.trim());
      if (existing) {
        res.status(409).json({ error: 'Email already registered.' });
        return;
      }

      const passwordHash = await bcrypt.hash(password, 10);
      const user: User = {
        id: `usr-${crypto.randomUUID()}`,
        email: email.trim().toLowerCase(),
        username:
          username?.trim() || email.split('@')[0].slice(0, 24) || 'Player',
        role: role === 'creator' ? 'creator' : 'player',
        passwordHash,
        createdAt: new Date().toISOString(),
      };

      await store.createUser(user);
      const publicUser = toPublicUser(user);
      const token = signUserToken(publicUser);
      res.status(201).json({ user: publicUser, token });
    } catch (err) {
      console.error('Register error:', err);
      res.status(500).json({ error: 'Failed to register user.' });
    }
  });

  router.post('/login', async (req, res) => {
    try {
      const { email, password } = req.body as {
        email?: string;
        password?: string;
      };

      if (!email || !password) {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }

      const user = await store.findUserByEmail(email.trim());
      if (!user || !user.passwordHash) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const valid = await bcrypt.compare(password, user.passwordHash);
      if (!valid) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const publicUser = toPublicUser(user);
      const token = signUserToken(publicUser);
      res.json({ user: publicUser, token });
    } catch (err) {
      console.error('Login error:', err);
      res.status(500).json({ error: 'Failed to sign in.' });
    }
  });

  router.post('/guest', async (req, res) => {
    const { username } = (req.body ?? {}) as { username?: string };
    const suffix = Math.floor(1000 + Math.random() * 9000);
    const guestUser: PublicUser = {
      id: `guest-${crypto.randomUUID()}`,
      email: null,
      username: username?.trim() || `Guest_${suffix}`,
      role: 'guest',
      createdAt: new Date().toISOString(),
    };
    const token = signUserToken(guestUser);
    res.json({ user: guestUser, token });
  });

  router.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.user });
  });

  return router;
}
