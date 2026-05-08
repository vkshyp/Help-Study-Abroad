import React, { useState } from "react";

const API_BASE = "http://127.0.0.1:4000/api";

const seededAccounts = [
  { name: "Aarav", email: "aarav@example.com", password: "Candidate123!" },
  { name: "Sara", email: "sara@example.com", password: "Candidate123!" },
  {
    name: "Counselor",
    email: "counselor@example.com",
    password: "Candidate123!",
  },
];

const validStatusTransitions = {
  draft: ["submitted"],
  submitted: ["under-review", "rejected"],
  "under-review": ["offer-received", "rejected"],
  "offer-received": ["visa-processing", "rejected"],
  "visa-processing": ["enrolled", "rejected"],
  enrolled: [],
  rejected: [],
};

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    method: options.method || "GET",
    headers: {
      "Content-Type": "application/json",
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  const payload = await response.json();

  if (!response.ok) {
    throw new Error(payload.message || "Request failed.");
  }

  return payload;
}

function csvToArray(value) {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export default function App() {
  const [authMode, setAuthMode] = useState("login");
  const [email, setEmail] = useState(seededAccounts[0].email);
  const [password, setPassword] = useState(seededAccounts[0].password);
  const [registerForm, setRegisterForm] = useState({
    fullName: "",
    email: "",
    password: "",
  });
  const [token, setToken] = useState("");
  const [user, setUser] = useState(null);
  const [overview, setOverview] = useState(null);
  const [recommendations, setRecommendations] = useState([]);
  const [applications, setApplications] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [universities, setUniversities] = useState([]);
  const [status, setStatus] = useState("Ready to load backend data.");
  const [loading, setLoading] = useState(false);
  const [selectedIntakes, setSelectedIntakes] = useState({});
  const [profileForm, setProfileForm] = useState({
    fullName: "",
    targetCountries: "",
    interestedFields: "",
    preferredIntake: "",
    maxBudgetUsd: "",
    englishTestScore: "",
  });

  function syncProfileForm(nextUser) {
    setProfileForm({
      fullName: nextUser.fullName || "",
      targetCountries: (nextUser.targetCountries || []).join(", "),
      interestedFields: (nextUser.interestedFields || []).join(", "),
      preferredIntake: nextUser.preferredIntake || "",
      maxBudgetUsd: nextUser.maxBudgetUsd || "",
      englishTestScore: nextUser.englishTest?.score ?? "",
    });
  }

  function intakeForProgram(program) {
    return selectedIntakes[program._id] || program.intakes?.[0] || "";
  }

  function setProgramIntake(programId, intake) {
    setSelectedIntakes((current) => ({
      ...current,
      [programId]: intake,
    }));
  }

  async function loadDashboard(nextToken, nextUser) {
    const [overviewRes, recommendationsRes, applicationsRes, programsRes, universitiesRes] =
      await Promise.all([
        request("/dashboard/overview", { token: nextToken }),
        request(`/recommendations/${nextUser.id}`, { token: nextToken }),
        request("/applications", { token: nextToken }),
        request("/programs"),
        request("/universities"),
      ]);

    setOverview(overviewRes.data);
    setRecommendations(recommendationsRes.data.recommendations || []);
    setApplications(applicationsRes.data || []);
    setPrograms(programsRes.data || []);
    setUniversities(universitiesRes.data || []);
    setSelectedIntakes((current) => {
      const next = { ...current };

      for (const program of [
        ...(programsRes.data || []),
        ...(recommendationsRes.data.recommendations || []),
      ]) {
        if (!next[program._id] && program.intakes?.length) {
          next[program._id] = program.intakes[0];
        }
      }

      return next;
    });
  }

  async function finishAuth(loginPayload, message) {
    const nextToken = loginPayload.data.token;
    const nextUser = loginPayload.data.user;

    setToken(nextToken);
    setUser(nextUser);
    syncProfileForm(nextUser);
    await loadDashboard(nextToken, nextUser);
    setStatus(message || `Loaded dashboard for ${nextUser.fullName}.`);
  }

  async function handleLogin(event) {
    event.preventDefault();
    setLoading(true);
    setStatus("Authenticating and loading dashboard...");

    try {
      const login = await request("/auth/login", {
        method: "POST",
        body: { email, password },
      });

      await finishAuth(login, `Loaded dashboard for ${login.data.user.fullName}.`);
    } catch (error) {
      setStatus(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister(event) {
    event.preventDefault();
    setLoading(true);
    setStatus("Creating account...");

    try {
      const registration = await request("/auth/register", {
        method: "POST",
        body: {
          fullName: registerForm.fullName,
          email: registerForm.email,
          password: registerForm.password,
          role: "student",
        },
      });

      await finishAuth(
        registration,
        `Account created and dashboard loaded for ${registration.data.user.fullName}.`
      );
      setAuthMode("login");
    } catch (error) {
      setStatus(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleProfileSave(event) {
    event.preventDefault();
    setLoading(true);
    setStatus("Saving student preferences...");

    try {
      const updated = await request("/auth/me", {
        method: "PATCH",
        token,
        body: {
          fullName: profileForm.fullName,
          targetCountries: csvToArray(profileForm.targetCountries),
          interestedFields: csvToArray(profileForm.interestedFields),
          preferredIntake: profileForm.preferredIntake,
          maxBudgetUsd: Number(profileForm.maxBudgetUsd) || 0,
          englishTest: {
            exam: "IELTS",
            score: Number(profileForm.englishTestScore) || 0,
          },
          profileComplete: true,
        },
      });

      setUser(updated.data);
      syncProfileForm(updated.data);
      await loadDashboard(token, updated.data);
      setStatus("Student budget and preferences updated.");
    } catch (error) {
      setStatus(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleApply(program) {
    if (!token || !user) {
      return;
    }

    const intake = intakeForProgram(program);

    if (!intake) {
      setStatus("Please choose an intake before applying.");
      return;
    }

    setLoading(true);
    setStatus(`Creating application for ${program.title}...`);

    try {
      await request("/applications", {
        method: "POST",
        token,
        body: {
          programId: program._id,
          intake,
          note: `Application created from dashboard for ${intake} intake.`,
        },
      });

      await loadDashboard(token, user);
      setStatus(`Application submitted for ${program.title}.`);
    } catch (error) {
      setStatus(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleStatusUpdate(application, nextStatus) {
    setLoading(true);
    setStatus(`Updating status to ${nextStatus}...`);

    try {
      await request(`/applications/${application._id}/status`, {
        method: "PATCH",
        token,
        body: {
          status: nextStatus,
          note: `Status moved to ${nextStatus} from the dashboard.`,
        },
      });

      await loadDashboard(token, user);
      setStatus(`Application moved to ${nextStatus}.`);
    } catch (error) {
      setStatus(error.message);
    } finally {
      setLoading(false);
    }
  }

  const canManageStatuses = user?.role === "counselor";

  function renderApplyCard(program, typeLabel) {
    return (
      <article className="list-card" key={`${typeLabel}-${program._id}`}>
        <div>
          <h3>
            {program.title}
            {program.matchScore ? (
              <span className="score-pill">{program.matchScore}</span>
            ) : null}
          </h3>
          <p>
            {program.universityName} · {program.country}
          </p>
        </div>
        <div className="action-column">
          <div className="list-meta">
            <span>${program.tuitionFeeUsd}</span>
            <span>{program.field}</span>
          </div>
          <div className="inline-actions">
            <select
              value={intakeForProgram(program)}
              onChange={(event) =>
                setProgramIntake(program._id, event.target.value)
              }
            >
              {(program.intakes || []).map((intake) => (
                <option key={intake} value={intake}>
                  {intake}
                </option>
              ))}
            </select>
            <button
              className="primary-button compact-button"
              disabled={loading}
              onClick={() => handleApply(program)}
              type="button"
            >
              Apply
            </button>
          </div>
        </div>
      </article>
    );
  }

  return (
    <main className="app-shell">
      <section className="hero-panel">
        <div>
          <p className="eyebrow">Waygood Backend Assignment</p>
          <h1>Study abroad dashboard backed by your MERN APIs.</h1>
          <p className="hero-copy">
            Register as a new student, define your budget and study preferences,
            search programs, and apply to universities with workflow tracking.
          </p>
          <div className="profile-tags" style={{ marginTop: 18 }}>
            <span>Dynamic signup</span>
            <span>Budget-aware recommendations</span>
            <span>Application lifecycle</span>
          </div>
        </div>

        <div className="login-card">
          <div className="tab-row">
            <button
              className={`tab-button ${authMode === "login" ? "active-tab" : ""}`}
              onClick={() => setAuthMode("login")}
              type="button"
            >
              Login
            </button>
            <button
              className={`tab-button ${authMode === "register" ? "active-tab" : ""}`}
              onClick={() => setAuthMode("register")}
              type="button"
            >
              Register
            </button>
          </div>

          {authMode === "login" ? (
            <form onSubmit={handleLogin}>
              <div className="login-card-header">
                <h2>Dynamic Login</h2>
                <p>Use seeded users or any customer account you register.</p>
              </div>

              <div className="quick-login-row">
                {seededAccounts.map((account) => (
                  <button
                    key={account.email}
                    type="button"
                    className="chip-button"
                    onClick={() => {
                      setEmail(account.email);
                      setPassword(account.password);
                    }}
                  >
                    {account.name}
                  </button>
                ))}
              </div>

              <label>
                Email
                <input
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
              </label>

              <label>
                Password
                <input
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
              </label>

              <button className="primary-button" disabled={loading} type="submit">
                {loading ? "Loading..." : "Login and Load Dashboard"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister}>
              <div className="login-card-header">
                <h2>Create Student Account</h2>
                <p>Register as a customer and explore universities dynamically.</p>
              </div>

              <label>
                Full name
                <input
                  value={registerForm.fullName}
                  onChange={(event) =>
                    setRegisterForm((current) => ({
                      ...current,
                      fullName: event.target.value,
                    }))
                  }
                />
              </label>

              <label>
                Email
                <input
                  value={registerForm.email}
                  onChange={(event) =>
                    setRegisterForm((current) => ({
                      ...current,
                      email: event.target.value,
                    }))
                  }
                />
              </label>

              <label>
                Password
                <input
                  type="password"
                  value={registerForm.password}
                  onChange={(event) =>
                    setRegisterForm((current) => ({
                      ...current,
                      password: event.target.value,
                    }))
                  }
                />
              </label>

              <button className="primary-button" disabled={loading} type="submit">
                {loading ? "Creating..." : "Register and Start"}
              </button>
            </form>
          )}
        </div>
      </section>

      <div className={`message ${status.includes("loaded") || status.includes("Loaded") ? "success" : ""}`}>
        {status}
      </div>

      <section className="section">
        <div className="section-header">
          <p className="eyebrow">What This Submission Covers</p>
          <h2>Backend features built for the internship assignment</h2>
          <p className="section-subtitle">
            Students can now create accounts, define their own budget and
            preferences, search universities, and apply dynamically.
          </p>
        </div>

        <div className="stats-grid">
          <article className="stat-card">
            <span>Authentication</span>
            <strong>JWT</strong>
            <p>Secure login, registration, and protected profile APIs.</p>
          </article>
          <article className="stat-card">
            <span>Recommendations</span>
            <strong>Dynamic</strong>
            <p>Recommendations now react to saved budget and study preferences.</p>
          </article>
          <article className="stat-card">
            <span>Workflow</span>
            <strong>Applied</strong>
            <p>Students can apply from the UI and progress statuses.</p>
          </article>
        </div>
      </section>

      {user ? (
        <>
          <section className="profile-banner">
            <div>
              <p className="eyebrow">Logged In User</p>
              <h2>{user.fullName}</h2>
              <p className="section-subtitle">
                {user.email} · {user.role}
              </p>
            </div>
            <div className="profile-tags">
              <span>Preferred intake: {user.preferredIntake || "N/A"}</span>
              <span>Budget: ${user.maxBudgetUsd || 0}</span>
              <span>IELTS: {user.englishTest?.score ?? 0}</span>
            </div>
          </section>

          <section className="section">
            <div className="panel">
              <div className="section-header">
                <p className="eyebrow">Student Preferences</p>
                <h2>Define budget and search profile</h2>
                <p className="section-subtitle">
                  Update these fields to change recommendations and help guide the
                  application journey.
                </p>
              </div>

              <form className="profile-form" onSubmit={handleProfileSave}>
                <input
                  placeholder="Full name"
                  value={profileForm.fullName}
                  onChange={(event) =>
                    setProfileForm((current) => ({
                      ...current,
                      fullName: event.target.value,
                    }))
                  }
                />
                <input
                  placeholder="Target countries (comma separated)"
                  value={profileForm.targetCountries}
                  onChange={(event) =>
                    setProfileForm((current) => ({
                      ...current,
                      targetCountries: event.target.value,
                    }))
                  }
                />
                <input
                  placeholder="Interested fields (comma separated)"
                  value={profileForm.interestedFields}
                  onChange={(event) =>
                    setProfileForm((current) => ({
                      ...current,
                      interestedFields: event.target.value,
                    }))
                  }
                />
                <input
                  placeholder="Preferred intake"
                  value={profileForm.preferredIntake}
                  onChange={(event) =>
                    setProfileForm((current) => ({
                      ...current,
                      preferredIntake: event.target.value,
                    }))
                  }
                />
                <input
                  placeholder="Student budget in USD"
                  type="number"
                  value={profileForm.maxBudgetUsd}
                  onChange={(event) =>
                    setProfileForm((current) => ({
                      ...current,
                      maxBudgetUsd: event.target.value,
                    }))
                  }
                />
                <input
                  placeholder="IELTS score"
                  type="number"
                  step="0.5"
                  value={profileForm.englishTestScore}
                  onChange={(event) =>
                    setProfileForm((current) => ({
                      ...current,
                      englishTestScore: event.target.value,
                    }))
                  }
                />
                <button className="primary-button compact-button" disabled={loading} type="submit">
                  Save student preferences
                </button>
              </form>
            </div>
          </section>

          {overview ? (
            <section className="section">
              <div className="section-header">
                <p className="eyebrow">Live Metrics</p>
                <h2>Protected dashboard overview</h2>
              </div>
              <div className="stats-grid">
                <article className="stat-card">
                  <span>Students</span>
                  <strong>{overview.totalStudents}</strong>
                  <p>Seeded plus registered users.</p>
                </article>
                <article className="stat-card">
                  <span>Programs</span>
                  <strong>{overview.totalPrograms}</strong>
                  <p>Programs available for discovery.</p>
                </article>
                <article className="stat-card">
                  <span>Applications</span>
                  <strong>{overview.totalApplications}</strong>
                  <p>Tracked student application journeys.</p>
                </article>
              </div>
            </section>
          ) : null}

          <section className="section two-column">
            <div className="panel">
              <div className="section-header">
                <p className="eyebrow">Recommendations</p>
                <h2>Best-fit programs</h2>
              </div>
              <div className="list-stack">
                {recommendations.map((item) => renderApplyCard(item, "recommendation"))}
              </div>
            </div>

            <div className="panel">
              <div className="section-header">
                <p className="eyebrow">Applications</p>
                <h2>Current pipeline</h2>
              </div>
              <div className="list-stack">
                {applications.map((item) => {
                  const nextStatuses = validStatusTransitions[item.status] || [];

                  return (
                    <article className="list-card" key={item._id}>
                      <div>
                        <h3>{item.program?.title}</h3>
                        <p>
                          {item.university?.name} · {item.destinationCountry}
                        </p>
                        <p className="timeline-note">
                          Timeline updates: {item.timeline?.length || 0}
                        </p>
                      </div>
                      <div className="action-column">
                        <div className="list-meta">
                          <span>{item.status}</span>
                          <span>{item.intake}</span>
                        </div>
                        {canManageStatuses && nextStatuses.length ? (
                          <div className="status-actions">
                            {nextStatuses.map((nextStatus) => (
                              <button
                                key={`${item._id}-${nextStatus}`}
                                className="secondary-button"
                                disabled={loading}
                                onClick={() =>
                                  handleStatusUpdate(item, nextStatus)
                                }
                                type="button"
                              >
                                Mark {nextStatus}
                              </button>
                            ))}
                          </div>
                        ) : !canManageStatuses ? (
                          <p className="timeline-note">
                            Status changes are managed by counselors only.
                          </p>
                        ) : (
                          <p className="timeline-note">No further status updates.</p>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          </section>

          <section className="section two-column">
            <div className="panel">
              <div className="section-header">
                <p className="eyebrow">Programs</p>
                <h2>Discovery catalog</h2>
              </div>
              <div className="list-stack">
                {programs.slice(0, 6).map((item) => renderApplyCard(item, "program"))}
              </div>
            </div>

            <div className="panel">
              <div className="section-header">
                <p className="eyebrow">Universities</p>
                <h2>Destination shortlist</h2>
              </div>
              <div className="list-stack">
                {universities.slice(0, 6).map((item) => (
                  <article className="list-card" key={item._id}>
                    <div>
                      <h3>{item.name}</h3>
                      <p>
                        {item.city} · {item.country}
                      </p>
                    </div>
                    <div className="list-meta">
                      <span>{item.partnerType}</span>
                      <span>QS {item.qsRanking || "N/A"}</span>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>
        </>
      ) : null}
    </main>
  );
}
