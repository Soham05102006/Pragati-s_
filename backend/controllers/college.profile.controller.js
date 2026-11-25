import { response } from "express";
import {createProfile, getProfile, updateProfile} from "../services/college.profile.service.js";
import { resolveUserIntId } from "../utils/userResolver.js";


export const getCollegeProfile = async (req, res, next) => {
  try {
    const userId = req.user.userId;
    const intUserId = await resolveUserIntId(userId);
    const profile = await getProfile(intUserId);

    if (!profile) {
      return res.status(404).json({
         success: false,
         message: "Profile not found",
         data: null,
      });
    }
    return res.status(200).json({
      success: true,
      data: profile
    });
  } catch (error) {
    next(error);
  }
};


export const updateCollegeProfile = async (req, res, next) => {
  try {
    const userId = req.user.userId;
    const intUserId = await resolveUserIntId(userId);
    const updateData = req.body;

    // Organization name validation (BUG-005)
    if (updateData.name !== undefined) {
      if (!updateData.name || !updateData.name.trim() || updateData.name.trim().length < 2) {
        return res.status(400).json({
          success: false,
          message: "Organization name cannot be empty and must be at least 2 characters",
        });
      }
      updateData.name = updateData.name.trim();
    }

    // Phone number validation (BUG-006)
    if (updateData.phone !== undefined && updateData.phone !== null && updateData.phone.trim() !== '') {
      if (!/^\+?[0-9\-\s()]{10,15}$/.test(updateData.phone.trim())) {
        return res.status(400).json({
          success: false,
          message: "Invalid phone number format: must be 10 to 15 digits",
        });
      }
    }

    const updatedProfile = await updateProfile(intUserId, updateData);

    if (!updatedProfile) {
      return res.status(404).json({
        success: false,
        message: "Profile not found",
        data: null,     
      });
    }

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      data: updatedProfile
    });
  } catch (error) {
    next(error);
  }
};

export const createCollegeProfile = async (req, res, next) => {
  
  try {
    const createData = req.body;
    const userId = req.user.userId;
    const intUserId = await resolveUserIntId(userId);
    createData.user_id = intUserId;

    // Organization name validation (BUG-005)
    if (!createData.name || !createData.name.trim() || createData.name.trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: "Organization name is required and must be at least 2 characters",
      });
    }
    createData.name = createData.name.trim();

    // Phone number validation (BUG-006)
    if (createData.phone !== undefined && createData.phone !== null && createData.phone.trim() !== '') {
      if (!/^\+?[0-9\-\s()]{10,15}$/.test(createData.phone.trim())) {
        return res.status(400).json({
          success: false,
          message: "Invalid phone number format: must be 10 to 15 digits",
        });
      }
    }

    const newProfile = await createProfile(createData);

    if (!newProfile) {
      return res.status(404).json({
        success: false,
        message: "Profile not added",
        data: null
      });
    }

    return res.status(200).json({
      success: true,
      message: "Profile created successfully",
      newProfile
    });
  } catch (error) {
    next(error);
  }
};
