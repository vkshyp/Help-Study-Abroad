# Waygood Study Abroad Platform Backend Assignment

This submission completes the backend-focused MERN internship assignment for Waygood's study-abroad workflow.

The backend now supports:

- JWT authentication with hashed passwords
- protected profile APIs
- university and program discovery with filtering, sorting, and pagination
- MongoDB aggregation-based recommendations
- application creation with duplicate prevention
- strict application status transitions with timeline tracking
- in-memory caching for high-read endpoints
- integration tests for critical API flows
- Docker setup for local review

## Tech Stack

- Node.js
- Express
- MongoDB with Mongoose
- JWT
- bcryptjs
- Supertest
- mongodb-memory-server

## Project Structure

```text
.
|-- backend
|   |-- src
|   |   |-- config
|   |   |-- controllers
|   |   |-- data
|   |   |-- middleware
|   |   |-- models
|   |   |-- routes
|   |   |-- scripts
|   |   |-- services
|   |   `-- utils
|   `-- test
|-- frontend
`-- docker-compose.yml
```

## Setup

### Local development

```bash
git clone <your-repo-url>
cd backend-assignment-template
cd backend
npm install
copy .env.example .env
npm run seed
npm run dev
```

On macOS or Linux, use `cp .env.example .env`.

### Frontend shell

```bash
cd frontend
npm install
npm run dev
```

## Environment Variables

Use `backend/.env.example` as the base.

```env
PORT=4000
MONGODB_URI=mongodb://127.0.0.1:27017/waygood-evaluation
JWT_SECRET=replace-this-with-a-long-random-secret
JWT_EXPIRES_IN=1d
CACHE_TTL_SECONDS=300
REDIS_URL=
```

## Seed Credentials

After `npm run seed`, these accounts are available:

- `aarav@example.com` / `Candidate123!`
- `sara@example.com` / `Candidate123!`
- `counselor@example.com` / `Candidate123!`

## API Summary

### Authentication

- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`

### Discovery

- `GET /api/universities`
- `GET /api/universities/popular`
- `GET /api/programs`

### Recommendations

- `GET /api/recommendations/:studentId`

### Applications

- `GET /api/applications`
- `POST /api/applications`
- `PATCH /api/applications/:id/status`

### Dashboard

- `GET /api/dashboard/overview`

## Example Query Support

### Universities

- `country`
- `partnerType`
- `scholarshipAvailable`
- `q`
- `sortBy=name|ranking|popular`
- `page`
- `limit`

### Programs

- `country`
- `degreeLevel`
- `field`
- `intake`
- `maxTuition`
- `minIelts`
- `scholarshipAvailable`
- `stem`
- `q`
- `sortBy=tuitionAsc|tuitionDesc|latest|relevance`
- `page`
- `limit`

## Architecture Decisions

- Controllers stay thin and delegate cross-cutting concerns to small utility helpers.
- Authentication uses signed JWTs with the user id as the token subject.
- Password hashing is handled in the `Student` model pre-save hook.
- Protected routes use middleware and role-aware checks.
- Recommendation scoring runs in MongoDB aggregation instead of JavaScript loops so ranking stays close to the data layer.
- Application workflow rules are centralized in `backend/src/config/constants.js`.
- Response envelopes are standardized as `{ success, data, meta? }` for successful requests.

## Recommendation Logic

Recommendations are ranked using MongoDB aggregation across:

- preferred country
- field of study
- tuition budget
- preferred intake
- IELTS eligibility

Each recommendation returns a `matchScore` plus human-readable reasons such as country, field, budget, intake, and IELTS fit.

## Application Workflow Rules

The workflow uses these statuses:

- `draft`
- `submitted`
- `under-review`
- `offer-received`
- `visa-processing`
- `enrolled`
- `rejected`

Allowed transitions:

- `draft -> submitted`
- `submitted -> under-review | rejected`
- `under-review -> offer-received | rejected`
- `offer-received -> visa-processing | rejected`
- `visa-processing -> enrolled | rejected`

Every status update appends a timeline entry with timestamp and note.

## Performance Notes

### Caching

- `GET /api/universities/popular` is cached in memory
- `GET /api/dashboard/overview` is cached in memory
- dashboard cache is invalidated when application records change

### Indexing

Indexes were added or retained for:

- `Student`: role, preferred intake, budget
- `University`: country, popularity, text search fields
- `Program`: country, field, degree level, tuition, intake, IELTS, text search fields
- `Application`: unique student-program-intake tuple, status-based listing, country analytics

### Query considerations

- discovery endpoints paginate results and cap page size
- high-cardinality filters are pushed into MongoDB queries
- recommendation scoring avoids loading broad program sets into Node.js memory

## Security Notes

- passwords are hashed with bcryptjs
- JWT bearer tokens protect private APIs
- student users can only access or mutate their own application/recommendation data
- duplicate applications are blocked at both the API layer and the MongoDB unique index layer

## Testing

Run:

```bash
cd backend
npm test
```

Covered flows:

- registration and password hashing
- authenticated profile retrieval
- application creation
- duplicate application prevention
- invalid status transition handling

## Docker Bonus

Run the backend with MongoDB using Docker:

```bash
docker compose up --build
```

Backend will start on `http://localhost:4000`.

## Assumptions

- `student` users manage their own applications; `counselor` users may create applications for a student by passing `studentId`.
- the assignment focuses on backend workflow completeness over production-grade validation libraries
- in-memory cache is acceptable for assignment scope, with Redis left configurable for future extension
- recommendation weights are heuristic and can be tuned further with product feedback

## Submission Notes

Please share:

- GitHub repository link
- setup and run instructions
- required environment variables
- any additional assumptions or notes

This implementation was optimized to reflect a realistic study-abroad product workflow while staying readable for review.
