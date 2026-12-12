# Security Summary

**Reviewed Files**: 26
**Issues Resolved**: 6

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Unsanitized HTML & Unsafe URLs | `src/lib/api.ts`, `src/components/*` | 15 | The original static frontend interpolated user names, bios, and image URLs directly into HTML strings (`innerHTML`), allowing script injection and `javascript:` links. | High | Fixed | Replaced with React automatic text escaping across all views and strict `safeExternalHref()` protocol filtering (`http:`, `https:`, `/uploads/`, `/src/assets/images/`). |
| Unrestricted File Uploads | `src/middleware/upload.ts`, `server.ts` | 25 | The original upload handler accepted any file type or size without filtering, allowing HTML, SVG, or script uploads into `/uploads`. | High | Fixed | Enforced MIME + extension allowlisting (`.jpg`, `.jpeg`, `.png`, `.webp` only), a 5 MB size cap, random UUID filenames, and `X-Content-Type-Options: nosniff` headers. |
| Path Traversal on File Delete | `src/utils/security.ts` | 44 | Deleting posts or replacing avatars previously trusted stored path strings when unlinking files on disk. | High | Fixed | Added `safeUnlinkUpload()` using `path.basename()`, `path.resolve()`, and a strict `UPLOADS_DIR + path.sep` confinement check. |
| Mass Assignment | `src/routes/auth.ts`, `src/routes/posts.ts`, `src/routes/pillars.ts` | 14 | Profile and post updates in the original backend spread raw request bodies into database models. | Medium | Fixed | Validated all request bodies with strict Zod schemas and explicitly allowlisted writable fields per route. |
| Query & RegExp Injection | `src/routes/users.ts`, `src/db/schema.ts` | 70 | The original MongoDB controllers passed raw request objects to `$or` and unescaped search queries into `$regex`. | High | Fixed | Migrated to Cloud SQL PostgreSQL with Drizzle ORM parameterized queries and bounded `ilike` search patterns. |
| Weak Session Auth & Error Leaks | `src/middleware/auth.ts`, `server.ts` | 9 | Missing auth checks on several original helpers, weak session defaults, and raw internal error messages returned to callers. | High | Fixed | Switched to verified Firebase Admin Bearer ID tokens (`requireAuth`), enforced owner/author authorization checks, stripped anonymous post identities in serializers, and sanitized 500 error responses. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Authentication & Identity | `src/middleware/auth.ts` | Every protected mutation requires a valid Firebase ID token verified server-side via `adminAuth.verifyIdToken()`. |
| Anonymous Support Privacy | `src/routes/posts.ts`, `src/routes/users.ts` | When `isAnonymous` is true, `serializePost()` and comment responses omit the real user ID, username, and avatar, and `GET /api/users/:id` strictly excludes anonymous posts. |
| Database Queries | `src/db/index.ts`, `src/routes/*` | All reads and writes go through Drizzle ORM parameterized PostgreSQL statements; target existence checks return clean 404 errors. |
| File Uploads & Serving | `src/middleware/upload.ts`, `server.ts` | Only JPEG/PNG/WebP images up to 5 MB are accepted with UUID filenames and `X-Content-Type-Options: nosniff`. |
| Ownership Access Control | `src/routes/posts.ts`, `src/routes/pillars.ts` | Deleting posts, comments, or marketplace listings and updating help-request statuses verify that `authorId`/`ownerId` matches the signed-in member. |
| External Link Safety | `src/utils/security.ts`, `src/lib/api.ts` | Both server-side Zod checks (`isSafeUrl`) and client-side link helpers (`safeExternalHref`) reject non-HTTP(S) schemes such as `javascript:` or `data:`. |

## PoC Verification

### 1. Stored Script & Unsafe Link Injection in Community Content
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unsanitized HTML Rendering & Unsafe URL Scheme |
| Impact | High |
| Affected File | `src/lib/api.ts:15`, `src/components/CommunityView.tsx` |
| Test Scenario | Member sets bio/post content to `<img src=x onerror=alert(1)>` and submits an opportunity `applyUrl` of `javascript:alert(document.domain)`. |

#### How It Was Fixed
React JSX renders all text nodes safely without `dangerouslySetInnerHTML`, and both backend Zod schemas (`isSafeUrl`) and frontend renderers (`safeExternalHref`) allow only `http:`, `https:`, or verified local image paths.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Malicious post content arrives at `POST /api/posts` and `applyUrl` arrives at `POST /api/pillars/opportunities`. | Input enters handler |
| 2 | `opportunitySchema` runs `isSafeUrl('javascript:alert(document.domain)')` at `src/routes/pillars.ts:33`, which parses protocol `'javascript:'` and returns `false`. | **Rejected (400 Bad Request)** |
| 3 | Any `<img src=x onerror=...>` text in posts or profiles renders inside React JSX text expressions (`{post.content}`) and `safeExternalHref()` blocks unsafe URLs on render. | **Handled Safely as Plain Text** |

#### Conclusion
**Fix Verified** - User-supplied text cannot execute as HTML/JS in the DOM and unsafe link schemes are blocked at both the API and UI layers.

---

### 2. Arbitrary File Upload & MIME Sniffing via Image Endpoints
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unrestricted File Upload |
| Impact | High |
| Affected File | `src/middleware/upload.ts:25`, `server.ts:24` |
| Test Scenario | Attacker uploads `payload.html` or `evil.svg` with `Content-Type: image/svg+xml` to `POST /api/posts` or `PUT /api/auth/me`. |

#### How It Was Fixed
Multer now enforces an explicit `ALLOWED_MIME` + `ALLOWED_EXT` allowlist (`image/jpeg`, `image/png`, `image/webp`), a 5 MB limit, and random UUID filenames, while `/uploads` sets `X-Content-Type-Options: nosniff`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Multipart upload with `evil.svg` arrives at `uploadImage.single('image')` (`src/middleware/upload.ts:25`). | Upload enters middleware |
| 2 | `fileFilter` (`src/middleware/upload.ts:30`) checks `ALLOWED_MIME.has(file.mimetype)` and `ALLOWED_EXT.has('.svg')`; both fail. | **Rejected by `fileFilter`** |
| 3 | Express error middleware (`server.ts:38`) returns HTTP 400 JSON error without writing any file to `/uploads`. | **Blocked Safely** |

#### Conclusion
**Fix Verified** - Executable HTML, SVG, and oversized uploads are rejected before reaching disk.

---

### 3. Path Traversal When Replacing Avatars or Deleting Posts
#### Summary
| Field | Value |
|---|---|
| Issue Type | Path Traversal on File Removal |
| Impact | High |
| Affected File | `src/utils/security.ts:44` |
| Test Scenario | Stored or supplied image path `../../server.ts` or `/uploads/../../package.json` is passed to `safeUnlinkUpload()`. |

#### How It Was Fixed
`safeUnlinkUpload()` rejects paths not prefixed with `/uploads/`, extracts only `path.basename()`, resolves inside `UPLOADS_DIR`, and verifies the resolved path starts with `UPLOADS_DIR + path.sep`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Path `/uploads/../../package.json` is passed into `safeUnlinkUpload()` (`src/utils/security.ts:44`). | Function executes |
| 2 | `path.basename()` strips directory segments to `'package.json'`, and `path.resolve(UPLOADS_DIR, 'package.json')` confines lookup strictly inside `UPLOADS_DIR`. | **Path Escape Prevented** |
| 3 | Prefix check `resolvedPath.startsWith(UPLOADS_DIR + path.sep)` holds; files outside `/uploads` (such as root `package.json` or `server.ts`) can never be targeted. | **Handled Safely** |

#### Conclusion
**Fix Verified** - Directory traversal sequences cannot escape the `/uploads` directory during cleanup.

---

### 4. Unauthenticated Access & Anonymous Identity Disclosure
#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Authentication Check & Identity Leakage |
| Impact | High |
| Affected File | `src/middleware/auth.ts:9`, `src/routes/posts.ts:64`, `src/routes/users.ts:127` |
| Test Scenario | Unauthenticated caller sends `POST /api/posts` or `GET /api/auth/me`, or inspects API JSON for an anonymous support post to extract the real author ID/username. |

#### How It Was Fixed
Protected endpoints enforce `requireAuth` (verifying Firebase Admin ID tokens), anonymous post serializers strip `author.id`, `username`, and `avatarUrl` when `isAnonymous` is true, and `GET /api/users/:id` filters `eq(posts.isAnonymous, false)`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request without `Authorization: Bearer <token>` hits `POST /api/posts` or `GET /api/auth/me`. | Reaches `requireAuth` |
| 2 | `src/middleware/auth.ts:15` detects missing Bearer header and immediately returns `401 Unauthorized`. | **Rejected (401)** |
| 3 | Request to `GET /api/posts` for an anonymous post passes through `serializePost()` (`src/routes/posts.ts:64`), returning `{ id: null, username: 'anonymous', fullName: author.anonymousAlias, avatarUrl: '' }`. | **Real Identity Stripped** |

#### Conclusion
**Fix Verified** - Protected mutations require verified tokens and anonymous support posts never expose member identities in API responses.
