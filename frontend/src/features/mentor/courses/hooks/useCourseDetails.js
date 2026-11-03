import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { getCourseDetails } from '../services/courseService';

export const useCourseDetails = (courseId) => {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loadedCourseId, setLoadedCourseId] = useState(null);
  const navigate = useNavigate();

  const fetchCourse = useCallback(async (isCurrent = () => true) => {
    try {
      const token = localStorage.getItem('token') || sessionStorage.getItem('token');
      if (!token) {
        navigate('/login');
        return;
      }
      const course = await getCourseDetails(courseId);
      if (isCurrent()) {
        setData(course);
        setError(null);
        setLoadedCourseId(courseId);
      }
    } catch (err) {
      if (isCurrent()) {
        if (err.response?.status === 401) {
          navigate('/login');
        } else {
          setError(
            err.response?.data?.message ||
              err.message ||
              'Failed to fetch course details.',
          );
        }
        setLoadedCourseId(courseId);
      }
    }
  }, [courseId, navigate]);

  useEffect(() => {
    if (!courseId) return undefined;
    let active = true;
    Promise.resolve().then(() => {
      if (active) return fetchCourse(() => active);
    });
    return () => {
      active = false;
    };
  }, [courseId, fetchCourse]);

  return {
    data,
    loading: loadedCourseId !== courseId,
    error,
    refetch: fetchCourse,
  };
};
