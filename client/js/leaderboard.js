redirectIfLoggedOut();

const leaderboardState = { period: "week", rows: [], currentUser: null };

function leaderboardEscape(value) {
  const element = document.createElement("span");
  element.textContent = value == null ? "" : String(value);
  return element.innerHTML;
}

function formatXP(value) {
  return Number(value || 0).toLocaleString();
}

function renderPodium(rows) {
  const podium = document.getElementById("leaderboardPodium");
  const top = rows.slice(0, 3);
  podium.innerHTML = top.length
    ? top
        .map(
          (row) => `
    <article class="podium-card podium-${row.rank}">
      <span class="podium-medal">${row.rank === 1 ? "🥇" : row.rank === 2 ? "🥈" : "🥉"}</span>
      <strong>${leaderboardEscape(row.displayName || row.username)}</strong>
      <span>${formatXP(row.xp)} XP</span>
      <small>Level ${row.level} · ${row.streak} day streak</small>
    </article>
  `,
        )
        .join("")
    : "";
}

function renderRows(rows) {
  const container = document.getElementById("leaderboardRows");
  if (!rows.length) {
    container.innerHTML =
      '<p class="leaderboard-state">No rankings yet. Start studying to earn your first XP.</p>';
    return;
  }
  container.innerHTML = rows
    .map(
      (row) => `
    <div class="leaderboard-row ${row.rank <= 3 ? "is-top-three" : ""}">
      <span class="leaderboard-rank">${row.rank <= 3 ? ["🥇", "🥈", "🥉"][row.rank - 1] : row.rank}</span>
      <span class="leaderboard-user"><strong>${leaderboardEscape(row.displayName || row.username)}</strong><small>@${leaderboardEscape(row.username)}</small></span>
      <strong class="leaderboard-xp">${formatXP(row.xp)} XP</strong><span class="leaderboard-level">Level ${row.level}</span><span>🔥 ${row.streak}</span>
    </div>
  `,
    )
    .join("");
}

function renderCurrentUser(currentUser, visibleRows) {
  const card = document.getElementById("currentUserCard");
  if (
    !currentUser ||
    visibleRows.some((row) => row.username === currentUser.username)
  ) {
    card.classList.add("hidden");
    return;
  }
  card.classList.remove("hidden");
  const progress =
    currentUser.xpToNextLevel > 0
      ? Math.min(
          100,
          Math.max(
            0,
            ((currentUser.totalXP -
              (currentUser.nextLevelXP - currentUser.xpToNextLevel)) /
              currentUser.xpToNextLevel) *
              100,
          ),
        )
      : 100;
  card.innerHTML = `<span class="current-user-label">YOUR RANK</span><strong>#${currentUser.rank}</strong><span>${leaderboardEscape(currentUser.displayName || currentUser.username)}</span><small>${formatXP(currentUser.totalXP)} XP · Level ${currentUser.level} · ${currentUser.streak} day streak</small><em>${currentUser.xpToNextLevel} XP until Level ${currentUser.level + 1}</em><div class="xp-progress"><span style="width: ${progress}%"></span></div>`;
}

async function loadLeaderboard(period = leaderboardState.period) {
  const rows = document.getElementById("leaderboardRows");
  const error = document.getElementById("leaderboardError");
  error.classList.add("hidden");
  rows.innerHTML = '<p class="leaderboard-state">Loading leaderboard...</p>';
  try {
    const response = await fetch(
      `${API_BASE_URL}/leaderboard?period=${encodeURIComponent(period)}`,
      { headers: { Authorization: `Bearer ${getAuthToken()}` } },
    );
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(data.message || "Leaderboard request failed.");
      error.status = response.status;
      throw error;
    }
    leaderboardState.period = period;
    leaderboardState.rows = data.leaderboard || [];
    leaderboardState.currentUser = data.currentUser;
    renderPodium(leaderboardState.rows);
    renderRows(leaderboardState.rows);
    renderCurrentUser(data.currentUser, leaderboardState.rows);
  } catch (requestError) {
    rows.innerHTML = "";
    error.classList.remove("hidden");
    if (requestError.status === 401) window.location.href = "login.html";
  }
}

document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll(".leaderboard-filter").forEach((button) => {
    button.addEventListener("click", () => {
      document
        .querySelectorAll(".leaderboard-filter")
        .forEach((item) => item.classList.remove("active"));
      button.classList.add("active");
      loadLeaderboard(button.dataset.period);
    });
  });
  loadLeaderboard();
});
