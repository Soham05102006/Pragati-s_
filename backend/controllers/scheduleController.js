import * as ScheduleService from "../services/scheduleService.js";
import { authorizePlacementDriveAccess } from "../utils/placementDriveOwnership.js";

export const getDriveSchedule = async (req, res, next) => {
  try {
    const schedule = await ScheduleService.getSchedule(req.params.id);
    res.status(200).json(schedule);
  } catch (error) {
    next(error);
  }
};

export const updateSchedule = async (req, res, next) => {
  try {
    await authorizePlacementDriveAccess(req, req.params.id);
    const updatedSchedule = await ScheduleService.updateSchedule(req.params.id, req.body);
    res.status(200).json(updatedSchedule);
  } catch (error) {
    next(error);
  }
};
