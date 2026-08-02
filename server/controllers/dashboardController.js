// controllers/dashboardController.js
// Aggregates data from multiple collections for a single dashboard response.
// Uses Promise.all for parallel queries to minimize latency.

const User = require('../models/User');
const Planner = require('../models/Planner');
const Analytics = require('../models/Analytics');
const Goal = require('../models/Goal');
const Subject = require('../models/Subject');
const Topic = require('../models/Topic');
const FocusSession = require('../models/FocusSession');
const Playlist = require('../models/Playlist');

const getSubjectBreakdownMap = (breakdown) => {
  if (!breakdown) return {};
  if (breakdown instanceof Map) return Object.fromEntries(breakdown.entries());
  if (typeof breakdown === 'object') return breakdown;
  return {};
};

// ── GET /api/dashboard ───────────────────────────────────────
exports.getDashboard = async (req, res, next) => {
  try {
    const userId = req.user._id;

    const now = new Date();
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date(todayStart);
    todayEnd.setDate(todayEnd.getDate() + 1);
    const weekStart = new Date(todayStart);
    weekStart.setDate(weekStart.getDate() - 6);
    const prevWeekStart = new Date(weekStart);
    prevWeekStart.setDate(prevWeekStart.getDate() - 7);
    const prevWeekEnd = new Date(todayStart);
    prevWeekEnd.setDate(prevWeekEnd.getDate() - 1);

    const user = await User.findById(userId).select('name username streak xp level theme accent settings lastStudyDate createdAt joinedDate completedTopics musicPreferences');

    const activeSubjects = await Subject.find({ isActive: true }).sort('order');

    const [
      todaysTasks,
      upcomingTasks,
      upcomingEvents,
      todayAnalytics,
      weekAnalytics,
      prevWeekAnalytics,
      activeGoals,
      completedGoals,
      todayFocusSessions,
      weekFocusSessions,
      subjectTopics,
      playlists,
    ] = await Promise.all([
      Planner.find({
        user: userId,
        dueDate: { $gte: todayStart, $lt: todayEnd },
        completed: false,
      }).sort('dueDate').limit(5),

      Planner.find({
        user: userId,
        dueDate: { $gte: todayEnd },
        completed: false,
      }).sort('dueDate').limit(4),

      Planner.find({
        user: userId,
        dueDate: { $gte: todayStart },
        completed: false,
        type: { $in: ['exam', 'assignment'] },
      }).sort('dueDate').limit(5),

      Analytics.findOne({
        user: userId,
        date: { $gte: todayStart, $lt: todayEnd },
      }),

      Analytics.find({
        user: userId,
        date: { $gte: weekStart, $lte: todayEnd },
      }).sort('date'),

      Analytics.find({
        user: userId,
        date: { $gte: prevWeekStart, $lte: prevWeekEnd },
      }).sort('date'),

      Goal.find({ user: userId, completed: false })
        .sort('-createdAt')
        .limit(4)
        .select('title progress targetDate priority category'),

      Goal.countDocuments({ user: userId, completed: true }),

      FocusSession.find({
        user: userId,
        startedAt: { $gte: todayStart, $lt: todayEnd },
      }).sort('startedAt'),

      FocusSession.find({
        user: userId,
        startedAt: { $gte: weekStart, $lt: todayEnd },
      }).sort('startedAt'),

      Topic.find({ subject: { $in: activeSubjects.map((subject) => subject._id) } }).select('subject _id'),

      Playlist.find({ isPublic: true }).sort('-playCount').limit(6),
    ]);

    const weeklyTotals = weekAnalytics.reduce(
      (acc, record) => ({
        studyMinutes: acc.studyMinutes + (record.studyMinutes || 0),
        pomodorosCompleted: acc.pomodorosCompleted + (record.pomodorosCompleted || 0),
        focusSessions: acc.focusSessions + (record.focusSessions || 0),
        tasksCompleted: acc.tasksCompleted + (record.tasksCompleted || 0),
        goalsCompleted: acc.goalsCompleted + (record.goalsCompleted || 0),
        xpEarned: acc.xpEarned + (record.xpEarned || 0),
      }),
      { studyMinutes: 0, pomodorosCompleted: 0, focusSessions: 0, tasksCompleted: 0, goalsCompleted: 0, xpEarned: 0 }
    );

    const previousWeekTotals = prevWeekAnalytics.reduce(
      (acc, record) => ({
        studyMinutes: acc.studyMinutes + (record.studyMinutes || 0),
      }),
      { studyMinutes: 0 }
    );

    const completedTopicIds = new Set((user.completedTopics || []).map((topicId) => topicId.toString()));

    const subjectProgressItems = activeSubjects.map((subject) => {
      const topicIds = subjectTopics
        .filter((topic) => String(topic.subject) === String(subject._id))
        .map((topic) => String(topic._id));

      const completedTopics = topicIds.filter((topicId) => completedTopicIds.has(topicId)).length;
      const totalTopics = topicIds.length;
      const progress = totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

      return {
        id: subject._id,
        name: subject.name,
        icon: subject.icon || '📚',
        color: subject.color || '#00674F',
        progress,
        completedTopics,
        totalTopics,
      };
    });

    const totalCompletedTopics = subjectProgressItems.reduce((sum, subject) => sum + subject.completedTopics, 0);
    const totalTopics = subjectProgressItems.reduce((sum, subject) => sum + subject.totalTopics, 0);

    const subjectMinutesById = weekAnalytics.reduce((acc, record) => {
      const breakdown = getSubjectBreakdownMap(record.subjectBreakdown);
      Object.entries(breakdown).forEach(([subjectId, minutes]) => {
        acc[subjectId] = (acc[subjectId] || 0) + Number(minutes || 0);
      });
      return acc;
    }, {});

    const mostStudiedEntry = Object.entries(subjectMinutesById).sort((a, b) => b[1] - a[1])[0];
    const mostStudiedSubject = mostStudiedEntry
      ? activeSubjects.find((subject) => String(subject._id) === mostStudiedEntry[0]) || null
      : null;

    const upcomingRevision = [...upcomingTasks].find((task) => task.type === 'revision') || null;
    const upcomingExam = [...upcomingEvents].find((event) => event.type === 'exam') || null;
    const upcomingAssignment = [...upcomingEvents].find((event) => event.type === 'assignment') || null;

    const todaysFocusMinutes = todayFocusSessions.reduce((sum, session) => sum + (session.durationMinutes || 0), 0);
    const weeklyFocusMinutes = weekFocusSessions.reduce((sum, session) => sum + (session.durationMinutes || 0), 0);
    const todayPomodoros = todayFocusSessions.reduce((sum, session) => sum + (session.pomodorosCompleted || 0), 0);
    const weeklyPomodoros = weekFocusSessions.reduce((sum, session) => sum + (session.pomodorosCompleted || 0), 0);
    const todaySessions = todayFocusSessions.length;

    const chartData = weekAnalytics.map((record) => ({
      date: record.date,
      studyHours: +(record.studyMinutes / 60).toFixed(1),
      pomodoros: record.pomodorosCompleted || 0,
    }));

    const goalsWithDeadline = await Goal.find({
      user: userId,
      completed: false,
      targetDate: { $gte: now },
    }).sort('targetDate').limit(1).select('title targetDate progress');

    const nearestDeadline = goalsWithDeadline[0] || null;

    const favouritePlaylistIds = (user.musicPreferences?.favouritePlaylists || []).map((playlistId) => playlistId.toString());
    const recentPlaylistIds = (user.musicPreferences?.recentlyPlayed || [])
      .map((entry) => entry.playlistId?.toString())
      .filter(Boolean);

    const favouritePlaylists = playlists.filter((playlist) => favouritePlaylistIds.includes(String(playlist._id)));
    const recentlyPlayedPlaylists = playlists.filter((playlist) => recentPlaylistIds.includes(String(playlist._id)));
    const lastPlaylistPlayed = recentlyPlayedPlaylists[0] || favouritePlaylists[0] || playlists[0] || null;
    const favouritePlaylist = favouritePlaylists[0] || playlists[0] || null;

    const weeklyTrendValue = previousWeekTotals.studyMinutes > 0
      ? ((weeklyTotals.studyMinutes - previousWeekTotals.studyMinutes) / previousWeekTotals.studyMinutes) * 100
      : 0;
    const weeklyTrend = previousWeekTotals.studyMinutes > 0
      ? `${weeklyTrendValue >= 0 ? '+' : ''}${weeklyTrendValue.toFixed(0)}% vs last week`
      : 'No prior week data';

    const productivityScore = Math.min(100, Math.round((weeklyTotals.studyMinutes / 60) * 1.4 + weeklyPomodoros * 4 + (weekAnalytics.filter((record) => record.studyMinutes > 0).length * 3)));
    const completionRate = activeGoals.length + completedGoals > 0
      ? Math.round((completedGoals / (activeGoals.length + completedGoals)) * 100)
      : 0;

    res.status(200).json({
      success: true,
      dashboard: {
        user: {
          name: user.name || user.username,
          username: user.username,
          streak: user.streak || 0,
          xp: user.xp || 0,
          level: user.level || 1,
          theme: user.theme || 'dark',
          accent: user.accent || '#00674F',
          joinedDate: user.joinedDate || user.createdAt,
          lastStudyDate: user.lastStudyDate,
        },
        streak: {
          current: user.streak || 0,
          best: user.streak || 0,
          lastStudyDate: user.lastStudyDate,
        },
        planner: {
          todaysTasks,
          upcomingTasks,
          todayTaskCount: todaysTasks.length,
          nextTask: todaysTasks[0] || upcomingTasks[0] || null,
          upcomingExam,
          upcomingAssignment,
          upcomingRevision,
        },
        goals: {
          active: activeGoals,
          activeCount: activeGoals.length,
          completedCount: completedGoals,
          nearestDeadline,
          overallProgress: activeGoals.length > 0
            ? Math.round(activeGoals.reduce((sum, goal) => sum + (goal.progress || 0), 0) / activeGoals.length)
            : 0,
        },
        subjects: {
          count: activeSubjects.length,
          items: subjectProgressItems,
          completedTopics: totalCompletedTopics,
          totalTopics,
          progress: totalTopics > 0 ? Math.round((totalCompletedTopics / totalTopics) * 100) : 0,
          mostStudied: mostStudiedSubject
            ? { name: mostStudiedSubject.name, minutes: subjectMinutesById[String(mostStudiedSubject._id)] || 0 }
            : null,
          upcomingRevision,
        },
        focus: {
          todayMinutes: todaysFocusMinutes,
          todayHours: +(todaysFocusMinutes / 60).toFixed(1),
          todayPomodoros: todayPomodoros,
          todaySessions: todaySessions,
          weeklyMinutes: weeklyFocusMinutes,
          weeklyHours: +(weeklyFocusMinutes / 60).toFixed(1),
          weeklyPomodoros: weeklyPomodoros,
          weeklyStudyMinutes: weeklyTotals.studyMinutes,
          weeklyStudyHours: +(weeklyTotals.studyMinutes / 60).toFixed(1),
        },
        music: {
          lastPlaylistPlayed: lastPlaylistPlayed ? {
            title: lastPlaylistPlayed.title,
            description: lastPlaylistPlayed.description,
            coverUrl: lastPlaylistPlayed.coverUrl,
          } : null,
          favouritePlaylist: favouritePlaylist ? {
            title: favouritePlaylist.title,
            description: favouritePlaylist.description,
            coverUrl: favouritePlaylist.coverUrl,
          } : null,
          recentlyPlayed: recentlyPlayedPlaylists.length > 0
            ? recentlyPlayedPlaylists.map((playlist) => ({
              title: playlist.title,
              description: playlist.description,
              coverUrl: playlist.coverUrl,
            }))
            : playlists.slice(0, 3).map((playlist) => ({
              title: playlist.title,
              description: playlist.description,
              coverUrl: playlist.coverUrl,
            })),
        },
        analytics: {
          weeklyHours: +(weeklyTotals.studyMinutes / 60).toFixed(1),
          weeklyPomodoros: weeklyTotals.pomodorosCompleted,
          weeklyTasksCompleted: weeklyTotals.tasksCompleted,
          weeklyXP: weeklyTotals.xpEarned,
          chartData,
          daysActive: weekAnalytics.filter((record) => (record.studyMinutes || 0) > 0).length,
          weeklyTrend,
          productivityScore,
          completionRate,
        },
      },
    });
  } catch (err) {
    next(err);
  }
};
