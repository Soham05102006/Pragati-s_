import * as DriveService from "../services/placementDriveService.js";
import { resolveCollegeId } from "../services/collegeContext.service.js";
import {
  authorizePlacementDriveCreate,
  authorizePlacementDriveAccess,
} from "../utils/placementDriveOwnership.js";

const resolveCollegeReadScope = async (req, res) => {
  if (req.user?.role !== "college") {
    return { allowed: true, collegeId: null };
  }
  const collegeId = await resolveCollegeId(req.user);
  if (!collegeId) {
    res.status(403).json({
      success: false,
      message: "Forbidden: Unable to resolve verified college profile",
    });
    return { allowed: false, collegeId: null };
  }
  return { allowed: true, collegeId };
};

// Get all placement drives
export const getPlacementDrives = async (req, res, next) => {
  try {
    const scope = await resolveCollegeReadScope(req, res);
    if (!scope.allowed) return;

    const drives = await DriveService.getPlacementDrives({ collegeId: scope.collegeId });
    res.status(200).json(drives);
  } catch (error) {
    next(error);
  }
};

// Get placement drive by ID
export const getPlacementDriveById = async (req, res, next) => {
  try {
    const scope = await resolveCollegeReadScope(req, res);
    if (!scope.allowed) return;

    const drive = await DriveService.getPlacementDrive(req.params.id);
    if (
      scope.collegeId !== null &&
      drive.college_id !== null &&
      drive.college_id !== undefined &&
      Number(drive.college_id) !== Number(scope.collegeId)
    ) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: You do not have permission to view this placement drive",
      });
    }

    res.status(200).json(drive);
  } catch (error) {
    next(error);
  }
};

// Create placement drive
export const createPlacementDrive = async (req, res, next) => {
  try {
    await authorizePlacementDriveCreate(req);
    const newDrive = await DriveService.addPlacementDrive(req.body);
    res.status(201).json(newDrive);
  } catch (error) {
    next(error);
  }
};

// Update placement drive
export const updatePlacementDrive = async (req, res, next) => {
  try {
    await authorizePlacementDriveAccess(req, req.params.id);
    const updatedDrive = await DriveService.editPlacementDrive(
      req.params.id,
      req.body
    );
    res.status(200).json(updatedDrive);
  } catch (error) {
    next(error);
  }
};

// Delete placement drive
export const deletePlacementDrive = async (req, res, next) => {
  try {
    await authorizePlacementDriveAccess(req, req.params.id);
    const deletedDrive = await DriveService.removePlacementDrive(req.params.id);

    res.status(200).json({
      success: true,
      message: "Placement Drive deleted successfully",
      data: deletedDrive,
    });
  } catch (error) {
    next(error);
  }
};

// Search placement drives
export const searchPlacementDrives = async (req, res, next) => {
  try {
    const scope = await resolveCollegeReadScope(req, res);
    if (!scope.allowed) return;

    const { query } = req.query;

    const results = await DriveService.searchPlacementDrives(query, {
      collegeId: scope.collegeId,
    });

    res.status(200).json(results);
  } catch (error) {
    next(error);
  }
};

// Get placement drive statistics
export const getDriveStatistics = async (req, res, next) => {
  try {
    const scope = await resolveCollegeReadScope(req, res);
    if (!scope.allowed) return;

    const stats = await DriveService.getDriveStatistics({
      collegeId: scope.collegeId,
    });
    res.status(200).json(stats);
  } catch (error) {
    next(error);
  }
};
