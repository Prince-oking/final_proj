import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import type {
  CommunityReview,
  IssueCategory,
  PortalSubmission,
  RemarkEntry,
  ServiceType,
  SubmissionStatus,
  UrgencyLevel,
} from './src/types/portal.ts';
import {
  ISSUE_CATEGORIES,
  PUROK_LIST,
  SERVICE_TYPES,
  SUBMISSION_STATUSES,
  computeSummaryStats,
  generateReferenceNumber,
  generateSummaryCsv,
  validateIssueReport,
  validateResidentRegistration,
  validateServiceRequest,
} from './src/utils/portalLogic.ts';
import {
  createPortalRepository,
  toPublicUser,
  type PublicUser,
} from './server/db.ts';
import {
  hashPassword,
  isSafePhotoAttachment,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from './server/security.ts';

interface AuthenticatedRequest extends Request {
  authUser?: PublicUser;
}

const SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

const ENV_STAFF_EMAIL = (
  process.env.STAFF_ADMIN_EMAIL?.trim() || 'staff@tugonph.ph'
).toLowerCase();
const ENV_STAFF_PASSWORD = process.env.STAFF_ADMIN_PASSWORD || '';

function safeEqualStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

type AsyncRouteHandler = (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) => Promise<void> | void;

function asyncHandler(fn: AsyncRouteHandler) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

function sanitizeSubmissionForPublic(item: PortalSubmission) {
  return {
    ...item,
    residentContact: 'Hidden for privacy',
  };
}

function buildAllowedOrigins(port: number, staffPort: number): Set<string> {
  const allowed = new Set<string>([
    `http://localhost:${port}`,
    `http://127.0.0.1:${port}`,
  ]);
  if (staffPort > 0) {
    allowed.add(`http://localhost:${staffPort}`);
    allowed.add(`http://127.0.0.1:${staffPort}`);
  }
  const appUrl = process.env.APP_URL?.trim();
  if (appUrl && appUrl !== 'MY_APP_URL') {
    try {
      allowed.add(new URL(appUrl).origin);
    } catch {
      // Ignore malformed APP_URL
    }
  }
  const extraOrigins = process.env.STAFF_ALLOWED_ORIGINS?.split(',') ?? [];
  for (const raw of extraOrigins) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    try {
      allowed.add(new URL(trimmed).origin);
    } catch {
      // Ignore malformed origin entry
    }
  }
  return allowed;
}

function createCorsMiddleware(allowedOrigins: Set<string>) {
  return (req: Request, res: Response, next: NextFunction) => {
    const origin = req.headers.origin;
    if (origin && allowedOrigins.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader(
        'Access-Control-Allow-Methods',
        'GET,POST,PATCH,OPTIONS',
      );
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type,Authorization',
      );
    }
    if (req.method === 'OPTIONS') {
      res.status(origin && allowedOrigins.has(origin) ? 204 : 403).end();
      return;
    }
    next();
  };
}

async function startServer() {
  const repo = await createPortalRepository();
  const port = Number.parseInt(process.env.PORT || '3000', 10) || 3000;
  const rawStaffPort = process.env.STAFF_PORT?.trim();
  const staffPort =
    rawStaffPort === '0'
      ? 0
      : Number.parseInt(rawStaffPort || '3001', 10) || 3001;
  const mainPortalMode: 'resident' | 'staff' =
    process.env.PORTAL_MODE?.trim().toLowerCase() === 'staff'
      ? 'staff'
      : 'resident';

  const allowedOrigins = buildAllowedOrigins(port, staffPort);
  const corsMiddleware = createCorsMiddleware(allowedOrigins);

  const attachAuth = asyncHandler(async (
    req: AuthenticatedRequest,
    _res: Response,
    next: NextFunction,
  ) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      next();
      return;
    }
    const token = authHeader.slice(7).trim();
    const claims = verifySessionToken(token, SESSION_SECRET);
    if (!claims) {
      next();
      return;
    }

    if (claims.sub === 'env-staff-admin' && claims.role === 'staff' && ENV_STAFF_PASSWORD) {
      req.authUser = {
        id: 'env-staff-admin',
        role: 'staff',
        fullName: 'Barangay Staff Administrator',
        email: ENV_STAFF_EMAIL,
        purok: PUROK_LIST[0],
        address: 'TugonPH Community Hall',
        phone: '',
        officialTitle: 'Barangay Secretary',
      };
      next();
      return;
    }

    const user = await repo.getUserById(claims.sub);
    if (user && user.role === claims.role) {
      req.authUser = toPublicUser(user);
    }
    next();
  });

  const requireAuth = (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ) => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }
    next();
  };

  const requireStaff = (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ) => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Barangay staff sign-in required.' });
      return;
    }
    if (req.authUser.role !== 'staff') {
      res.status(403).json({
        error: 'Access restricted to authorized TugonPH staff.',
      });
      return;
    }
    next();
  };

  const buildSharedRouter = (portalMode: 'resident' | 'staff', boundPort: number) => {
    const router = express.Router();

    router.get('/health', (_req, res) => {
      res.json({
        ok: true,
        database: repo.driverName,
        portalMode,
        port: boundPort,
      });
    });

    router.get('/portal/mode', (_req, res) => {
      res.json({
        portalMode,
        port: boundPort,
        residentPort: port,
        staffPort,
      });
    });

    router.get('/portal/overview', asyncHandler(async (_req, res) => {
      const all = await repo.listSubmissions();
      const stats = computeSummaryStats(all);
      const recent = all.slice(0, 12).map(sanitizeSubmissionForPublic);
      res.json({ stats, recent });
    }));

    router.get('/auth/me', attachAuth, (req: AuthenticatedRequest, res) => {
      if (!req.authUser) {
        res.status(401).json({ error: 'Not signed in.' });
        return;
      }
      res.json({ user: req.authUser });
    });

    router.get('/reviews', asyncHandler(async (_req, res) => {
      const reviews = await repo.listReviews();
      res.json({ reviews });
    }));

    return router;
  };

  const residentRouter = express.Router();
  const staffRouter = express.Router();
  const trackRouter = express.Router();

  // Resident Registration
  residentRouter.post('/auth/resident/register', asyncHandler(async (req, res) => {
    const { fullName, purok, address, phone, email, password } = req.body ?? {};
    const validation = validateResidentRegistration({
      fullName: String(fullName ?? ''),
      purok: String(purok ?? ''),
      address: String(address ?? ''),
      phone: String(phone ?? ''),
      email: String(email ?? ''),
    });

    const errors = { ...validation.errors };
    const cleanEmail = String(email ?? '').trim().toLowerCase();
    const rawPassword = String(password ?? '');

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      errors.email = 'Enter a valid email address for resident sign-in.';
    }
    if (rawPassword.length < 6) {
      errors.password = 'Password must be at least 6 characters.';
    }

    if (Object.keys(errors).length > 0) {
      res.status(400).json({ error: 'Please fix the highlighted fields.', errors });
      return;
    }

    const existing = await repo.getUserByEmail(cleanEmail);
    if (existing) {
      res.status(409).json({
        error: 'An account with this email already exists. Please sign in instead.',
      });
      return;
    }

    const created = await repo.createUser({
      id: `res-${crypto.randomUUID()}`,
      role: 'resident',
      fullName: String(fullName).trim(),
      email: cleanEmail,
      passwordHash: hashPassword(rawPassword),
      purok: String(purok).trim(),
      address: String(address).trim(),
      phone: String(phone).trim(),
      officialTitle: '',
      createdAt: new Date().toISOString(),
    });

    const token = signSessionToken(created.id, 'resident', SESSION_SECRET);
    res.status(201).json({ token, user: created });
  }));

  // Resident Login
  residentRouter.post('/auth/resident/login', asyncHandler(async (req, res) => {
    const cleanEmail = String(req.body?.email ?? '').trim().toLowerCase();
    const rawPassword = String(req.body?.password ?? '');

    if (!cleanEmail || !rawPassword) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const user = await repo.getUserByEmail(cleanEmail);
    if (!user || user.role !== 'resident' || !verifyPassword(rawPassword, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid resident email or password.' });
      return;
    }

    const publicUser = toPublicUser(user);
    const token = signSessionToken(publicUser.id, 'resident', SESSION_SECRET);
    res.json({ token, user: publicUser });
  }));

  // Staff First-Run Status
  staffRouter.get('/auth/staff/status', asyncHandler(async (_req, res) => {
    const staffCount = await repo.countStaffUsers();
    const envAdminConfigured = ENV_STAFF_PASSWORD.length > 0;
    res.json({
      needsSetup: staffCount === 0 && !envAdminConfigured,
      envAdminConfigured,
      staffCount,
    });
  }));

  // One-time First-Run Staff Admin Claim
  staffRouter.post('/auth/staff/setup', asyncHandler(async (req, res) => {
    const staffCount = await repo.countStaffUsers();
    if (staffCount > 0 || ENV_STAFF_PASSWORD.length > 0) {
      res.status(403).json({
        error: 'Initial Barangay Staff setup is already completed. Please sign in.',
      });
      return;
    }

    const fullName = String(req.body?.fullName ?? '').trim();
    const officialTitle = String(req.body?.officialTitle ?? '').trim();
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');

    const errors: Record<string, string> = {};
    if (fullName.length < 3) errors.fullName = 'Enter the official full name.';
    if (officialTitle.length < 3) {
      errors.officialTitle = 'Enter official position (e.g., Barangay Secretary).';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.email = 'Enter a valid official email address.';
    }
    if (password.length < 8) {
      errors.password = 'Staff password must be at least 8 characters.';
    }

    if (Object.keys(errors).length > 0) {
      res.status(400).json({ error: 'Please fix the highlighted fields.', errors });
      return;
    }

    const existing = await repo.getUserByEmail(email);
    if (existing) {
      res.status(409).json({ error: 'This email is already registered.' });
      return;
    }

    const created = await repo.createUser({
      id: `staff-${crypto.randomUUID()}`,
      role: 'staff',
      fullName,
      email,
      passwordHash: hashPassword(password),
      purok: PUROK_LIST[0],
      address: 'TugonPH Community Hall',
      phone: '',
      officialTitle,
      createdAt: new Date().toISOString(),
    });

    const token = signSessionToken(created.id, 'staff', SESSION_SECRET);
    res.status(201).json({ token, user: created });
  }));

  // Staff Login
  staffRouter.post('/auth/staff/login', asyncHandler(async (req, res) => {
    const cleanEmail = String(req.body?.email ?? '').trim().toLowerCase();
    const rawPassword = String(req.body?.password ?? '');

    if (!cleanEmail || !rawPassword) {
      res.status(400).json({ error: 'Official email and password are required.' });
      return;
    }

    // Check configured env admin first if set (constant-time comparison)
    if (
      ENV_STAFF_PASSWORD &&
      cleanEmail === ENV_STAFF_EMAIL &&
      safeEqualStrings(rawPassword, ENV_STAFF_PASSWORD)
    ) {
      const envAdmin: PublicUser = {
        id: 'env-staff-admin',
        role: 'staff',
        fullName: 'Barangay Staff Administrator',
        email: ENV_STAFF_EMAIL,
        purok: PUROK_LIST[0],
        address: 'TugonPH Community Hall',
        phone: '',
        officialTitle: 'Barangay Secretary',
      };
      const token = signSessionToken(envAdmin.id, 'staff', SESSION_SECRET);
      res.json({ token, user: envAdmin });
      return;
    }

    const user = await repo.getUserByEmail(cleanEmail);
    if (!user || user.role !== 'staff' || !verifyPassword(rawPassword, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid barangay official email or password.' });
      return;
    }

    const publicUser = toPublicUser(user);
    const token = signSessionToken(publicUser.id, 'staff', SESSION_SECRET);
    res.json({ token, user: publicUser });
  }));

  // Public Resolved / Done Submissions List (safe masked contact for unauthenticated callers)
  trackRouter.get('/submissions/resolved', asyncHandler(async (_req, res) => {
    const all = await repo.listSubmissions();
    const resolved = all
      .filter((item) => item.status === 'Resolved')
      .map(sanitizeSubmissionForPublic);
    res.json({ submissions: resolved });
  }));

  // Public Dynamic Keywords extracted from live submissions (newest first)
  trackRouter.get('/submissions/keywords', asyncHandler(async (_req, res) => {
    const all = await repo.listSubmissions();
    const CATEGORY_KEYWORD_MAP: Record<string, string> = {
      'Clogged Drainage': 'drain',
      'Broken Streetlight': 'streetlight',
      'Uncollected Garbage': 'garbage',
      'Road Damage': 'pothole',
      Flooding: 'flood',
      'Noise / Disturbance': 'noise',
      'Public Sanitation': 'sanitation',
      'Barangay Clearance': 'clearance',
      'Certificate of Residency': 'residency',
      'Certificate of Indigency': 'indigency',
      'Business Permit Endorsement': 'permit',
    };
    const STOP_WORDS = new Set([
      'about', 'after', 'alley', 'along', 'already', 'among', 'around', 'barangay',
      'because', 'before', 'behind', 'below', 'beside', 'between', 'broken', 'certificate',
      'clogged', 'corner', 'could', 'cracked', 'current', 'during', 'every', 'front',
      'heavy', 'hours', 'indigency', 'issue', 'issues', 'large', 'local', 'missing',
      'month', 'needed', 'needs', 'others', 'outside', 'pickup', 'point', 'postal',
      'problem', 'public', 'purok', 'report', 'reports', 'request', 'requests', 'residency',
      'resident', 'right', 'sanitation', 'school', 'service', 'several', 'since', 'small',
      'still', 'street', 'there', 'these', 'thing', 'things', 'those', 'through', 'today',
      'toward', 'under', 'uncollected', 'until', 'using', 'water', 'where', 'which', 'while',
      'window', 'within', 'without', 'would', 'yesterday', 'zone',
    ]);

    const keywords: string[] = [];
    const seen = new Set<string>();
    const addKeyword = (raw: string) => {
      const clean = raw.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (clean.length < 4 || seen.has(clean)) return;
      // Avoid near-duplicate stems like "drain" + "drainage" or "flood" + "flooding"
      for (const existing of seen) {
        if (clean.startsWith(existing) || existing.startsWith(clean)) return;
      }
      seen.add(clean);
      keywords.push(clean);
    };

    // Prioritize concrete nouns from newest submissions first so newly filed problems surface right away
    for (const item of all) {
      const titleWords = item.title
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length >= 4 && !STOP_WORDS.has(w) && !/^\d+$/.test(w));
      if (titleWords.length > 0) {
        addKeyword(titleWords[0]);
      }
      const mappedCat = CATEGORY_KEYWORD_MAP[item.category];
      if (mappedCat) {
        addKeyword(mappedCat);
      }
      if (keywords.length >= 7) break;
    }

    // Fill remaining slots up to 6 from any additional category tags across submissions
    if (keywords.length < 6) {
      for (const item of all) {
        const mappedCat = CATEGORY_KEYWORD_MAP[item.category];
        if (mappedCat) addKeyword(mappedCat);
        if (keywords.length >= 6) break;
      }
    }

    res.json({ keywords: keywords.slice(0, 7) });
  }));

  // Public Keyword & Reference Search (matches problem titles, categories, locations, remarks, or ref numbers)
  trackRouter.get('/submissions/search', attachAuth, asyncHandler(async (req: AuthenticatedRequest, res) => {
    const rawQuery = String(req.query.q ?? '').trim();
    if (!rawQuery) {
      res.json({ query: '', submissions: [] });
      return;
    }

    const qLower = rawQuery.toLowerCase();
    const tokens = qLower.split(/\s+/).filter(Boolean);
    const all = await repo.listSubmissions();

    const scored = all
      .map((item) => {
        const refLower = item.referenceNumber.toLowerCase();
        const titleLower = item.title.toLowerCase();
        const categoryLower = item.category.toLowerCase();
        const purokLower = item.purok.toLowerCase();
        const locationLower = item.location.toLowerCase();
        const descLower = item.description.toLowerCase();
        const purposeLower = (item.purpose || '').toLowerCase();
        const remarksLower = item.remarks.map((r) => r.note.toLowerCase()).join(' ');

        const combined = [
          refLower,
          titleLower,
          categoryLower,
          purokLower,
          locationLower,
          descLower,
          purposeLower,
          remarksLower,
        ].join(' ');

        const allTokensMatch = tokens.every((token) => combined.includes(token));
        if (!allTokensMatch) {
          return null;
        }

        let score = 0;
        if (refLower === qLower) score += 1000;
        else if (refLower.includes(qLower)) score += 450;

        if (titleLower.includes(qLower)) score += 140;
        if (categoryLower.includes(qLower)) score += 110;
        if (purokLower.includes(qLower) || locationLower.includes(qLower)) score += 75;
        if (descLower.includes(qLower) || purposeLower.includes(qLower)) score += 50;
        if (remarksLower.includes(qLower)) score += 35;

        for (const token of tokens) {
          if (refLower.includes(token)) score += 60;
          if (titleLower.includes(token)) score += 40;
          if (categoryLower.includes(token)) score += 32;
          if (purokLower.includes(token) || locationLower.includes(token)) score += 22;
          if (descLower.includes(token) || purposeLower.includes(token)) score += 14;
          if (remarksLower.includes(token)) score += 10;
        }

        return { item, score };
      })
      .filter((entry): entry is { item: typeof all[number]; score: number } => entry !== null)
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return new Date(b.item.updatedAt).getTime() - new Date(a.item.updatedAt).getTime();
      })
      .slice(0, 12)
      .map(({ item }) => {
        const isOwnerOrStaff =
          req.authUser?.role === 'staff' || req.authUser?.id === item.residentId;
        return isOwnerOrStaff ? item : sanitizeSubmissionForPublic(item);
      });

    res.json({ query: rawQuery, submissions: scored });
  }));

  // Public Reference Tracking (safe masked contact for unauthenticated callers)
  trackRouter.get('/submissions/track/:referenceNumber', attachAuth, asyncHandler(async (req: AuthenticatedRequest, res) => {
    const ref = String(req.params.referenceNumber || '').trim();
    if (!ref) {
      res.status(400).json({ error: 'Reference number is required.' });
      return;
    }

    const found = await repo.findSubmissionByReference(ref);
    if (!found) {
      res.status(404).json({ error: `No submission found for ${ref}.` });
      return;
    }

    const isOwnerOrStaff =
      req.authUser?.role === 'staff' || req.authUser?.id === found.residentId;

    res.json({
      submission: isOwnerOrStaff ? found : sanitizeSubmissionForPublic(found),
    });
  }));

  // Authenticated Resident/User Submissions List
  residentRouter.get('/submissions/mine', attachAuth, requireAuth, asyncHandler(async (req: AuthenticatedRequest, res) => {
    const items = await repo.listSubmissionsByResident(req.authUser!.id);
    res.json({ submissions: items });
  }));

  // Submit Issue Report or Service Request (Authenticated Resident or Staff)
  residentRouter.post('/submissions', attachAuth, requireAuth, asyncHandler(async (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const kind = req.body?.kind === 'service' ? 'service' : 'issue';
    const allExisting = await repo.listSubmissions();
    const now = new Date().toISOString();

    if (kind === 'issue') {
      const input = {
        title: String(req.body?.title ?? ''),
        category: String(req.body?.category ?? '') as IssueCategory | '',
        purok: String(req.body?.purok ?? ''),
        location: String(req.body?.location ?? ''),
        description: String(req.body?.description ?? ''),
        urgency: (['Low', 'Medium', 'High'].includes(String(req.body?.urgency))
          ? String(req.body?.urgency)
          : 'Medium') as UrgencyLevel,
        photoDataUrl: req.body?.photoDataUrl
          ? String(req.body.photoDataUrl)
          : undefined,
        photoName: req.body?.photoName ? String(req.body.photoName) : undefined,
      };

      const validation = validateIssueReport(input);
      if (!validation.valid || !ISSUE_CATEGORIES.includes(input.category as IssueCategory)) {
        res.status(400).json({
          error: 'Please check the issue report fields.',
          errors: validation.errors,
        });
        return;
      }

      if (!isSafePhotoAttachment(input.photoDataUrl)) {
        res.status(400).json({
          error: 'Unsupported photo format. Attach a JPG, PNG, or WebP image.',
        });
        return;
      }

      const referenceNumber = generateReferenceNumber(
        'issue',
        allExisting,
        new Date().getFullYear(),
      );
      const record: PortalSubmission = {
        id: `sub-${crypto.randomUUID()}`,
        referenceNumber,
        kind: 'issue',
        title: input.title.trim(),
        category: input.category as IssueCategory,
        purok: input.purok.trim(),
        location: input.location.trim(),
        description: input.description.trim(),
        urgency: input.urgency,
        photoDataUrl: input.photoDataUrl,
        photoName: input.photoName?.trim().slice(0, 180),
        residentId: user.id,
        residentName: user.fullName,
        residentContact: user.phone || user.email,
        status: 'Received',
        createdAt: now,
        updatedAt: now,
        remarks: [
          {
            id: `rem-${crypto.randomUUID()}`,
            timestamp: now,
            status: 'Received',
            authorName: 'Portal Intake',
            authorRole: 'Barangay Desk',
            note: input.photoDataUrl
              ? 'Issue report received with attached photo evidence and queued for barangay review.'
              : 'Issue report received and queued for barangay review.',
          },
        ],
      };

      const created = await repo.createSubmission(record);
      res.status(201).json({ submission: created });
      return;
    }

    // Service Request
    const svcInput = {
      serviceType: String(req.body?.serviceType ?? '') as ServiceType | '',
      purok: String(req.body?.purok ?? ''),
      location: String(req.body?.location ?? ''),
      purpose: String(req.body?.purpose ?? ''),
      preferredPickupDate: String(req.body?.preferredPickupDate ?? ''),
      notes: String(req.body?.notes ?? ''),
    };

    const validation = validateServiceRequest(svcInput);
    if (!validation.valid || !SERVICE_TYPES.includes(svcInput.serviceType as ServiceType)) {
      res.status(400).json({
        error: 'Please check the service request fields.',
        errors: validation.errors,
      });
      return;
    }

    const referenceNumber = generateReferenceNumber(
      'service',
      allExisting,
      new Date().getFullYear(),
    );
    const record: PortalSubmission = {
      id: `sub-${crypto.randomUUID()}`,
      referenceNumber,
      kind: 'service',
      title: `${svcInput.serviceType} — ${svcInput.purpose.trim()}`,
      category: svcInput.serviceType as ServiceType,
      purok: svcInput.purok.trim(),
      location: svcInput.location.trim(),
      description:
        svcInput.notes.trim() ||
        `Pickup request for ${svcInput.serviceType} (${svcInput.purpose.trim()}).`,
      purpose: svcInput.purpose.trim(),
      preferredPickupDate: svcInput.preferredPickupDate.trim(),
      residentId: user.id,
      residentName: user.fullName,
      residentContact: user.phone || user.email,
      status: 'Received',
      createdAt: now,
      updatedAt: now,
      remarks: [
        {
          id: `rem-${crypto.randomUUID()}`,
          timestamp: now,
          status: 'Received',
          authorName: 'Portal Intake',
          authorRole: 'Barangay Desk',
          note: 'Service request logged for Barangay Secretary verification.',
        },
      ],
    };

    const created = await repo.createSubmission(record);
    res.status(201).json({ submission: created });
  }));

  // Authenticated Community Urgency Rating & Urgent Follow-up Comment (prevents duplicate filings)
  residentRouter.post(
    '/submissions/:id/feedback',
    attachAuth,
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      if (!req.authUser) {
        res.status(401).json({
          error: 'Sign in required: You must sign in to an account before commenting or rating.',
        });
        return;
      }

      const submissionId = String(req.params.id || '').trim();
      const existing = await repo.findSubmissionById(submissionId);
      if (!existing) {
        res.status(404).json({ error: 'Submission record not found.' });
        return;
      }

      const rawRating = req.body?.rating;
      const hasRating = rawRating !== undefined && rawRating !== null && rawRating !== '';
      const numericRating = hasRating ? Number(rawRating) : undefined;
      if (
        hasRating &&
        (!Number.isInteger(numericRating) || numericRating! < 1 || numericRating! > 5)
      ) {
        res.status(400).json({ error: 'Priority rating must be a whole number from 1 to 5.' });
        return;
      }

      const cleanComment = String(req.body?.comment ?? '').trim().slice(0, 500);
      const isUrgent = Boolean(req.body?.isUrgent);
      const authorName = req.authUser.fullName;

      if (!hasRating && cleanComment.length === 0) {
        res.status(400).json({ error: 'Provide a priority rating (1–5) or a follow-up comment.' });
        return;
      }

      if (cleanComment.length > 0 && cleanComment.length < 6) {
        res.status(400).json({ error: 'Follow-up comment must be at least 6 characters.' });
        return;
      }

      const now = new Date().toISOString();
      const remark: RemarkEntry | undefined =
        cleanComment.length > 0
          ? {
              id: `rem-${crypto.randomUUID()}`,
              timestamp: now,
              status: existing.status,
              authorName,
              authorRole: isUrgent ? 'Urgent Resident Follow-Up' : 'Resident Follow-Up',
              note: cleanComment,
            }
          : undefined;

      const escalateUrgency = isUrgent || (numericRating !== undefined && numericRating >= 4);
      const updated = await repo.addCommunityFeedback(submissionId, {
        rating: numericRating,
        remark,
        escalateUrgency,
        updatedAt: now,
      });

      if (!updated) {
        res.status(404).json({ error: 'Submission record not found.' });
        return;
      }

      res.json({ submission: sanitizeSubmissionForPublic(updated) });
    }),
  );

  // Authenticated Community Review Creation (persisted to MySQL / local store)
  residentRouter.post(
    '/reviews',
    attachAuth,
    requireAuth,
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const user = req.authUser!;
      const purok = String(req.body?.purok ?? user.purok ?? '').trim() || PUROK_LIST[0];
      const serviceTag =
        String(req.body?.serviceTag ?? '').trim().slice(0, 120) || 'Community Service';
      const comment = String(req.body?.comment ?? '').trim().slice(0, 600);
      const rawRating = Number(req.body?.rating ?? 5);
      const rating = Number.isInteger(rawRating) && rawRating >= 1 && rawRating <= 5 ? rawRating : 5;

      if (comment.length < 12) {
        res.status(400).json({
          error: 'Please share at least 12 characters about your experience.',
        });
        return;
      }

      const handleSlug = user.fullName
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '')
        .slice(0, 14);

      const newReview: CommunityReview = {
        id: `rev-${crypto.randomUUID()}`,
        userId: user.id,
        name: user.fullName,
        handle: `@${handleSlug || 'resident'}`,
        purok,
        serviceTag,
        comment,
        rating,
        turnaround: 'Verified',
        helpfulCount: 1,
        createdAt: new Date().toISOString(),
      };

      const created = await repo.createReview(newReview);
      res.status(201).json({ review: created });
    }),
  );

  // Staff-only Queue
  staffRouter.get('/staff/submissions', attachAuth, requireStaff, asyncHandler(async (_req, res) => {
    const submissions = await repo.listSubmissions();
    res.json({ submissions });
  }));

  // Staff-only Status & Remarks Update
  staffRouter.patch(
    '/staff/submissions/:id/status',
    attachAuth,
    requireStaff,
    asyncHandler(async (req: AuthenticatedRequest, res) => {
      const submissionId = String(req.params.id || '');
      const nextStatus = String(req.body?.status ?? '') as SubmissionStatus;
      const remarkNote = String(req.body?.remarkNote ?? '').trim();
      const photoDataUrl = req.body?.photoDataUrl
        ? String(req.body.photoDataUrl)
        : undefined;
      const photoName = req.body?.photoName
        ? String(req.body.photoName).trim().slice(0, 180)
        : undefined;

      if (!SUBMISSION_STATUSES.includes(nextStatus)) {
        res.status(400).json({ error: 'Invalid submission status.' });
        return;
      }

      if (!isSafePhotoAttachment(photoDataUrl)) {
        res.status(400).json({
          error: 'Unsupported photo format. Attach a JPG, PNG, or WebP image.',
        });
        return;
      }

      const staffUser = req.authUser!;
      const now = new Date().toISOString();
      const remark: RemarkEntry = {
        id: `rem-${crypto.randomUUID()}`,
        timestamp: now,
        status: nextStatus,
        authorName: staffUser.fullName,
        authorRole: staffUser.officialTitle || 'Barangay Staff',
        note:
          remarkNote.length > 0
            ? remarkNote
            : `Status updated to ${nextStatus} by ${staffUser.fullName}.`,
        photoDataUrl,
        photoName,
      };

      const updated = await repo.updateSubmissionStatus(
        submissionId,
        nextStatus,
        remark,
        now,
      );

      if (!updated) {
        res.status(404).json({ error: 'Submission record not found.' });
        return;
      }

      res.json({ submission: updated });
    }),
  );

  // Staff-only Summary Report
  staffRouter.get('/staff/summary', attachAuth, requireStaff, asyncHandler(async (_req, res) => {
    const submissions = await repo.listSubmissions();
    const stats = computeSummaryStats(submissions);
    res.json({ stats, submissions });
  }));

  // Staff-only CSV Export
  staffRouter.get('/staff/summary.csv', attachAuth, requireStaff, asyncHandler(async (_req, res) => {
    const submissions = await repo.listSubmissions();
    const csv = generateSummaryCsv(submissions);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="tugonph-summary-${new Date()
        .toISOString()
        .slice(0, 10)}.csv"`,
    );
    res.send(csv);
  }));

  // Staff-only Official Directory & Create Additional Staff Account
  staffRouter.get('/staff/users', attachAuth, requireStaff, asyncHandler(async (_req, res) => {
    const users = await repo.listStaffUsers();
    res.json({ staffUsers: users });
  }));

  staffRouter.post('/staff/users', attachAuth, requireStaff, asyncHandler(async (req, res) => {
    const fullName = String(req.body?.fullName ?? '').trim();
    const officialTitle = String(req.body?.officialTitle ?? '').trim();
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');

    if (
      fullName.length < 3 ||
      officialTitle.length < 3 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      password.length < 8
    ) {
      res.status(400).json({
        error:
          'Provide valid full name, official title, email, and an 8+ character password.',
      });
      return;
    }

    const existing = await repo.getUserByEmail(email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const created = await repo.createUser({
      id: `staff-${crypto.randomUUID()}`,
      role: 'staff',
      fullName,
      email,
      passwordHash: hashPassword(password),
      purok: PUROK_LIST[0],
      address: 'TugonPH Community Hall',
      phone: '',
      officialTitle,
      createdAt: new Date().toISOString(),
    });

    res.status(201).json({ staffUser: created });
  }));

  // Staff-only Reset Sample Submissions
  staffRouter.post('/staff/reset-sample', attachAuth, requireStaff, asyncHandler(async (_req, res) => {
    const submissions = await repo.resetSampleSubmissions();
    res.json({ submissions });
  }));

  // Shared Frontend Hosting (Vite middleware in dev, dist/ static in production)
  const viteDevMiddleware =
    process.env.NODE_ENV !== 'production'
      ? (
          await createViteServer({
            server: { middlewareMode: true },
            appType: 'spa',
          })
        ).middlewares
      : null;

  const attachFrontendAndErrors = (targetApp: express.Express) => {
    // Return clean JSON 404 for unknown /api routes
    targetApp.use('/api', (_req, res) => {
      res.status(404).json({ error: 'API endpoint not found.' });
    });

    if (viteDevMiddleware) {
      targetApp.use(viteDevMiddleware);
    } else {
      const distDir = path.resolve(process.cwd(), 'dist');
      targetApp.use(express.static(distDir));
      targetApp.get('*', (_req, res) => {
        const indexFile = path.join(distDir, 'index.html');
        if (fs.existsSync(indexFile)) {
          res.sendFile(indexFile);
        } else {
          res.status(404).send('Production build not found.');
        }
      });
    }

    targetApp.use(
      (
        err: unknown,
        _req: Request,
        res: Response,
        _next: NextFunction,
      ) => {
        console.error('[api] Unhandled server error:', err);
        if (!res.headersSent) {
          res.status(500).json({ error: 'Internal server error.' });
        }
      },
    );
  };

  // Primary Server (Port 3000): Resident & Public Portal by default, or Staff Preview if PORTAL_MODE=staff
  const mainApp = express();
  mainApp.use('/api', corsMiddleware);
  if (mainPortalMode !== 'staff' && staffPort > 0 && staffPort !== port) {
    // Forward Staff API calls from single-port previews directly to the isolated Staff server (Port 3001)
    mainApp.use(['/api/auth/staff', '/api/staff'], (req, res) => {
      const proxyReq = http.request(
        {
          hostname: '127.0.0.1',
          port: staffPort,
          path: req.originalUrl,
          method: req.method,
          headers: {
            ...req.headers,
            host: `127.0.0.1:${staffPort}`,
          },
        },
        (proxyRes) => {
          res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
          proxyRes.pipe(res, { end: true });
        },
      );
      proxyReq.on('error', () => {
        if (!res.headersSent) {
          res.status(502).json({ error: 'Staff portal server is unavailable.' });
        }
      });
      req.pipe(proxyReq, { end: true });
    });
  }
  mainApp.use(express.json({ limit: '6mb' }));
  mainApp.use('/api', buildSharedRouter(mainPortalMode, port));
  mainApp.use('/api', trackRouter);
  if (mainPortalMode === 'staff') {
    mainApp.use('/api', staffRouter);
  } else {
    mainApp.use('/api', residentRouter);
    if (staffPort <= 0 || staffPort === port) {
      mainApp.use('/api', staffRouter);
    }
  }
  attachFrontendAndErrors(mainApp);

  mainApp.listen(port, '0.0.0.0', () => {
    console.log(
      `TugonPH ${mainPortalMode === 'staff' ? 'Staff Preview' : 'Resident Portal'} listening on http://0.0.0.0:${port}`,
    );
  });

  // Dedicated Staff Server (Port 3001 by default): Strictly isolated Staff Auth & Staff Desk API
  if (staffPort > 0 && staffPort !== port) {
    const staffApp = express();
    staffApp.use(express.json({ limit: '6mb' }));
    staffApp.use('/api', corsMiddleware);
    staffApp.use('/api', buildSharedRouter('staff', staffPort));
    staffApp.use('/api', trackRouter);
    staffApp.use('/api', staffRouter);
    attachFrontendAndErrors(staffApp);

    const staffHttpServer = staffApp.listen(staffPort, '0.0.0.0', () => {
      console.log(
        `TugonPH Dedicated Staff Portal & API listening on http://0.0.0.0:${staffPort}`,
      );
    });
    staffHttpServer.on('error', (err) => {
      console.warn(
        `[staff-port] Could not bind dedicated Staff server on port ${staffPort}:`,
        err instanceof Error ? err.message : err,
      );
    });
  }
}

void startServer();
