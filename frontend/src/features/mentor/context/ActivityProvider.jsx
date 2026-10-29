import { useEffect, useMemo, useState } from "react";
import { Outlet } from "react-router-dom";
import { ActivityContext } from "./activityContext";
import {
  createActivity as createActivityRequest,
  getActivities,
  removeActivity as removeActivityRequest,
} from "../services/activityService";

export const ActivityProvider = ({ children }) => {
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    getActivities()
      .then((items) => {
        if (active) setActivities(items);
      })
      .catch((loadError) => {
        console.error("Failed to load activities:", loadError);
        if (active) setError(loadError.message || "Unable to load activities");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const addActivity = async (newActivity) => {
    const savedActivity = await createActivityRequest(newActivity);
    setActivities((prev) => [savedActivity, ...prev]);
    return savedActivity;
  };

  const removeActivity = async (id) => {
    await removeActivityRequest(id);
    setActivities((prev) => prev.filter((activity) => activity.id !== id));
  };

  const stats = useMemo(() => ({
    total: activities.length,
    completed: activities.filter((activity) => activity.status === "completed").length,
    pending: activities.filter((activity) => ["pending", "published", "in_progress"].includes(activity.status)).length,
    drafts: activities.filter((activity) => activity.status === "draft").length,
    avgEngagement: activities.length
      ? Number((activities.reduce((total, activity) => total + Number(activity.engagement || 0), 0) / activities.length).toFixed(1))
      : 0,
  }), [activities]);

  return (
    <ActivityContext.Provider
      value={{ activities, stats, loading, error, addActivity, removeActivity }}
    >
      {children || <Outlet />}
    </ActivityContext.Provider>
  );
};
