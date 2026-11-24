import {
  getDashboardOverview as getDashboardOverviewservices,
  getDashboardStats as getDashboardStatsservices,
  getDashboardActivities as getDashboardActivitiesservices,
  getDashboardUpdates as getDashboardUpdatesservices,
  getPlacementAnalytics as getPlacementAnalyticsservices,
  getRevenueAnalytics as getRevenueAnalyticsservices,
  getAdmissionsAnalytics as getAdmissionsAnalyticsservices
} from "../services/college.dashboard.service.js";
import { resolveUserIntId } from "../utils/userResolver.js";

export const getDashboardData = async (req, res, next) => {
  try {
    const userId = req.user.userId;
    const intUserId = await resolveUserIntId(userId);
    // We pass intUserId to all services so they can filter by the specific college
    const [
      overview,
      stats,
      activities,
      updates,
      placementAnalytics,
      revenueAnalytics,
      admissionsAnalytics
    ] = await Promise.all([
      getDashboardOverviewservices(intUserId),
      getDashboardStatsservices(intUserId),
      getDashboardActivitiesservices(intUserId),
      getDashboardUpdatesservices(intUserId),
      getPlacementAnalyticsservices(intUserId),
      getRevenueAnalyticsservices(intUserId),
      getAdmissionsAnalyticsservices(intUserId)
    ]);

    //fake
    console.log("Dashboard userId:", userId);
     console.log("Dashboard intUserId:", intUserId);

    return res.status(200).json({
      success: true,
      data: {
        overview: overview.data,
        stats: stats.data,
        activities: activities.data,
        updates: updates.data,
        placementAnalytics: placementAnalytics.data,
        revenueAnalytics: revenueAnalytics.data,
        admissionsAnalytics: admissionsAnalytics.data,
      }
    });
  } catch (error) {
    next(error);
  }
};
