import * as DriveModel from "../models/placementDriveModel.js";

export const getPlacementDrives = async (scope = {}) => {
  return await DriveModel.getAllPlacementDrives(scope);
};

export const getPlacementDrive = async (id) => {
  const drive = await DriveModel.getPlacementDriveById(id);
  if (!drive) {
    const error = new Error("Placement Drive not found");
    error.statusCode = 404;
    throw error;
  }
  return drive;
};

export const addPlacementDrive = async (data) => {
  return await DriveModel.createPlacementDrive(data);
};

export const editPlacementDrive = async (id, data) => {
  const drive = await DriveModel.getPlacementDriveById(id);
  if (!drive) {
    const error = new Error("Placement Drive not found");
    error.statusCode = 404;
    throw error;
  }
  return await DriveModel.updatePlacementDrive(id, data);
};

export const removePlacementDrive = async (id) => {
  const drive = await DriveModel.getPlacementDriveById(id);
  if (!drive) {
    const error = new Error("Placement Drive not found");
    error.statusCode = 404;
    throw error;
  }
  return await DriveModel.deletePlacementDrive(id);
};

export const searchPlacementDrives = async (query, scope = {}) => {
  if (!query) return await DriveModel.getAllPlacementDrives(scope);
  return await DriveModel.searchPlacementDrives(query, scope);
};

export const getDriveStatistics = async (scope = {}) => {
  return await DriveModel.getDriveStatistics(scope);
};
