import { useEffect, useState } from "react";
import { Info, X } from "lucide-react";
import { useCourses } from "../../../../hooks/useCourses.js";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  getCourseStudentAccess,
  getCourseEnrollmentRequests,
  reviewCourseEnrollment,
  updateCourseStudentAccess,
} from "../../../../features/mentor/courses/services/courseService.js";

const CATEGORY_OPTIONS = [
  { value: "tech", label: "Web Development" },
  { value: "design", label: "UI/UX Design" },
];

export default function Step4AdditionalSettings({
  courseData,
  onUpdate,
  onBack,
  onSave,
}) {
  const navigate = useNavigate();
  const { handleUpdateCourse } = useCourses();
  const [tagInput, setTagInput] = useState("");
  const [categoryInput, setCategoryInput] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [students, setStudents] = useState([]);
  const [studentsLoading, setStudentsLoading] = useState(true);
  const [studentsError, setStudentsError] = useState("");
  const [studentSearch, setStudentSearch] = useState("");
  const [enrollmentRequests, setEnrollmentRequests] = useState([]);
  const [reviewingEnrollmentId, setReviewingEnrollmentId] = useState(null);

  useEffect(() => {
    if (!courseData.courseId) return;
    let active = true;
    Promise.all([
      getCourseStudentAccess(courseData.courseId),
      getCourseEnrollmentRequests(courseData.courseId),
    ])
      .then(([data, requests]) => {
        if (!active) return;
        setStudents(data.students || []);
        setEnrollmentRequests(Array.isArray(requests) ? requests : []);
        onUpdate({
          allowedStudentIds: data.allowedStudentIds || [],
          accessStudentListLoaded: true,
        });
      })
      .catch((error) => {
        if (active) {
          setStudentsError(
            error.response?.data?.message || "Unable to load students.",
          );
        }
      })
      .finally(() => {
        if (active) setStudentsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [courseData.courseId, onUpdate]);

  const handleEnrollmentReview = async (enrollmentId, status) => {
    setReviewingEnrollmentId(enrollmentId);
    try {
      await reviewCourseEnrollment(courseData.courseId, enrollmentId, status);
      setEnrollmentRequests((current) =>
        current.filter((request) => Number(request.id) !== Number(enrollmentId)),
      );
      toast.success(status === "active" ? "Enrollment approved." : "Enrollment rejected.");
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to update enrollment request.");
    } finally {
      setReviewingEnrollmentId(null);
    }
  };

  const handleToggle = (field) => {
    onUpdate({ [field]: !courseData[field] });
  };

  const handleAddTag = (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    const tag = tagInput.trim();
    if (!tag) return;
    const tags = courseData.additionalTags || [];
    if (!tags.some((existing) => existing.toLowerCase() === tag.toLowerCase())) {
      onUpdate({ additionalTags: [...tags, tag] });
    }
    setTagInput("");
  };

  const handleAddCategory = () => {
    if (!categoryInput) return;
    const categories = courseData.additionalCategories || [];
    if (!courseData.category) {
      onUpdate({ category: categoryInput });
    } else if (
      !categories.includes(categoryInput) &&
      categoryInput !== courseData.category
    ) {
      onUpdate({ additionalCategories: [...categories, categoryInput] });
    }
    setCategoryInput("");
  };

  const handlePublishCourse = async () => {
    setIsSaving(true);
    try {
      if (onSave) {
        await onSave();
        return;
      }
      await handleUpdateCourse(courseData.courseId, {
        title: courseData.title,
        description: courseData.fullDescription,
        shortDescription: courseData.shortDescription,
        visibility: courseData.visibility,
        status:
          courseData.visibility === "Private" ||
          courseData.status === "archived"
            ? undefined
            : courseData.visibility.toLowerCase(),
        accessVisibility: courseData.accessVisibility,
        category: courseData.category,
        subcategory: courseData.subcategory,
        level: courseData.level,
        language: courseData.language,
        estimatedDuration: courseData.estimatedDuration,
        thumbnailUrl: courseData.thumbnailUrl || courseData.thumbnail,
        skillTags: courseData.skillTags,
        additionalCategories: courseData.additionalCategories || [],
        additionalTags: courseData.additionalTags || [],
        requirements: courseData.requirements || "",
        allowSelfEnroll: courseData.allowSelfEnroll,
        requireApproval: courseData.requireApproval,
        enableCertificate: courseData.enableCertificate,
        downloadableCertificate: courseData.downloadableCertificate,
        enableDiscussion: courseData.enableDiscussion,
        enableReviews: courseData.enableReviews,
        previewLectureId: courseData.previewLectureId || "",
        metaTitle: courseData.metaTitle || "",
        metaDescription: courseData.metaDescription || "",
        pricingModel: courseData.pricingModel,
        currency: courseData.currency,
        basePrice: courseData.basePrice,
      });
      if (!courseData.accessStudentListLoaded) {
        throw new Error("Student access list is not ready. Please retry.");
      }
      await updateCourseStudentAccess(courseData.courseId, courseData.allowedStudentIds || []);
      navigate("/mentor/courses");
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to save course settings.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const selectedCategories = [
    ...(courseData.category ? [courseData.category] : []),
    ...(courseData.additionalCategories || []),
  ];
  const lectures = (courseData.modules || []).flatMap((module) =>
    (module.lectures || module.lessons || []).map((lecture) => ({
      id: String(lecture.id ?? lecture.lessonId),
      label: `${module.title}: ${lecture.title}`,
    })).filter((lecture) => Number.isInteger(Number(lecture.id))),
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Left Column Controls Block Configuration Context Frame */}
      <div className="bg-white p-6 rounded-xl border border-gray-200 space-y-6 shadow-sm">
        {/* Visibility Setting Selection Matrix Wrapper */}
        <div>
          <div className="flex items-center gap-1.5 mb-2">
            <label className="text-sm font-semibold text-gray-800">
              Course Status
            </label>
            <div className="group relative cursor-pointer text-gray-400 hover:text-gray-600">
              <Info size={14} />
              <div className="absolute bottom-full mb-1 left-1/2 -translate-x-1/2 hidden group-hover:block bg-gray-900 text-white text-[10px] p-2 rounded w-48 shadow-lg z-20">
                You can change the status of your course anytime before
                publishing.
              </div>
            </div>
          </div>
          <div className="space-y-3 p-3 bg-gray-50 rounded-lg border border-gray-100">
            {[
              {
                id: "Draft",
                title: "Draft",
                desc: "Only admins can see this course",
              },
              {
                id: "Published",
                title: "Published",
                desc: "Course will be visible to all learners",
              },
              {
                id: "Private",
                title: "Private",
                desc: "Only specific users can access this course",
              },
            ].map((status) => (
              <label
                key={status.id}
                className="flex items-start gap-3 cursor-pointer"
              >
                <input
                  type="radio"
                  name="courseStatus"
                  checked={courseData.visibility === status.id}
                  onChange={() => onUpdate({ visibility: status.id })}
                  className="mt-1 text-blue-600 focus:ring-blue-500"
                />
                <div>
                  <span className="block text-sm font-semibold text-gray-700">
                    {status.title}
                  </span>
                  <span className="block text-xs text-gray-400">
                    {status.desc}
                  </span>
                </div>
              </label>
            ))}
          </div>
        </div>

        {/* Multi Category Chips Collection Segment Panel UI */}
        <div>
          <label className="block text-sm font-semibold text-gray-800 mb-1">
            Course Category & Tags
          </label>
          <div className="space-y-3">
            <div>
              <span className="block text-xs font-medium text-gray-500 mb-1">
                Categories Matrix
              </span>
              <div className="flex flex-wrap gap-1.5 p-2 border border-gray-300 rounded-lg bg-gray-50">
                {selectedCategories.map((category) => {
                  const label =
                    CATEGORY_OPTIONS.find((option) => option.value === category)
                      ?.label || category;
                  return (
                    <span
                      key={category}
                      className="bg-white border text-gray-700 px-2 py-1 rounded text-xs flex items-center gap-1 font-medium"
                    >
                      {label}
                      <button
                        type="button"
                        aria-label={`Remove ${label} category`}
                        onClick={() => {
                          if (courseData.category === category) {
                            onUpdate({ category: "" });
                          } else {
                            onUpdate({
                              additionalCategories:
                                courseData.additionalCategories.filter(
                                  (item) => item !== category,
                                ),
                            });
                          }
                        }}
                        className="text-gray-400 hover:text-red-600"
                      >
                        <X size={12} />
                      </button>
                    </span>
                  );
                })}
                <select
                  aria-label="Add course category"
                  value={categoryInput}
                  onChange={(event) => setCategoryInput(event.target.value)}
                  className="min-w-32 bg-transparent text-xs outline-none"
                >
                  <option value="">Add category...</option>
                  {CATEGORY_OPTIONS.filter(
                    (option) => !selectedCategories.includes(option.value),
                  ).map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleAddCategory}
                  disabled={!categoryInput}
                  className="text-xs text-blue-600 disabled:text-gray-400"
                >
                  Add
                </button>
              </div>
            </div>
            <div>
              <span className="block text-xs font-medium text-gray-500 mb-1">
                Tags Feed
              </span>
              <div className="flex flex-wrap gap-1.5 p-2 border border-gray-300 rounded-lg bg-gray-50">
                {(courseData.additionalTags || []).map((tag) => (
                  <span
                    key={tag}
                    className="bg-white border text-gray-700 px-2 py-0.5 rounded text-xs flex items-center gap-1 font-medium"
                  >
                    {tag}
                    <button
                      type="button"
                      aria-label={`Remove ${tag} tag`}
                      onClick={() =>
                        onUpdate({
                          additionalTags: courseData.additionalTags.filter(
                            (item) => item !== tag,
                          ),
                        })
                      }
                      className="text-gray-400 hover:text-red-600"
                    >
                      <X size={12} />
                    </button>
                  </span>
                ))}
                <input
                  type="text"
                  value={tagInput}
                  onChange={(event) => setTagInput(event.target.value)}
                  onKeyDown={handleAddTag}
                  aria-label="Add course tag"
                  placeholder="Type a tag and press Enter"
                  className="min-w-40 flex-1 bg-transparent text-xs outline-none"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Course Core Evaluation Field Text Area Module block */}
        <div>
          <div className="flex justify-between items-center mb-1">
            <label className="text-sm font-semibold text-gray-800">
              Course Requirements
            </label>
            <span className="text-xs text-gray-400">
              {courseData.requirements?.length || 0}/500
            </span>
          </div>
          <textarea
            maxLength={500}
            rows={4}
            value={courseData.requirements}
            onChange={(e) => onUpdate({ requirements: e.target.value })}
            placeholder="Enter structural requirements metrics necessary before beginning operations..."
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none text-sm"
          />
        </div>
      </div>

      {/* Right Column Layout Configurations Meta Blocks Settings container widgets frame panel */}
      <div className="space-y-6">
        <div className="bg-white p-6 rounded-xl border border-gray-200 space-y-4 shadow-sm">
          {/* Internal Access Rules Level Visibility Parameters Dropdown Trigger Fields */}
          <div>
            <label className="block text-sm font-semibold text-gray-800 mb-1">
              Course Visibility
            </label>
            <div className="flex gap-4">
              {["Everyone", "Organization Members Only", "Specific Users"].map(
                (opt) => (
                  <label
                    key={opt}
                    className="flex items-center gap-1.5 text-xs font-medium text-gray-700 cursor-pointer"
                  >
                    <input
                      type="radio"
                      name="visOption"
                      checked={(courseData.accessVisibility || "Everyone") === opt}
                      onChange={() => onUpdate({ accessVisibility: opt })}
                      className="text-blue-600"
                    />
                    {opt}
                  </label>
                ),
              )}
            </div>
            {courseData.accessVisibility === "Specific Users" && (
              <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="mb-2 text-xs font-semibold text-slate-700">Allowed students</p>
                {studentsLoading && <p className="text-xs text-slate-500">Loading students...</p>}
                {studentsError && <p role="alert" className="text-xs text-red-600">{studentsError}</p>}
                {!studentsLoading && !studentsError && students.length === 0 && (
                  <p className="text-xs text-slate-500">No student accounts are available.</p>
                )}
                {students.length > 0 && (
                  <input
                    value={studentSearch}
                    onChange={(event) => setStudentSearch(event.target.value)}
                    placeholder="Search students..."
                    className="mb-2 w-full rounded-md border border-slate-200 px-2 py-1.5 text-xs"
                  />
                )}
                <div className="max-h-48 space-y-2 overflow-y-auto">
                  {students.filter((student) =>
                    `${student.name} ${student.email}`.toLowerCase().includes(studentSearch.trim().toLowerCase()),
                  ).map((student) => {
                    const selected = (courseData.allowedStudentIds || []).some(
                      (id) => Number(id) === Number(student.id),
                    );
                    return (
                      <label key={student.id} className="flex items-start gap-2 text-xs text-slate-700">
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => {
                            const current = courseData.allowedStudentIds || [];
                            const allowedStudentIds = selected
                              ? current.filter((id) => Number(id) !== Number(student.id))
                              : [...current, student.id];
                            onUpdate({ allowedStudentIds });
                          }}
                          className="mt-0.5"
                        />
                        <span><span className="block font-medium">{student.name}</span><span className="text-slate-500">{student.email}</span></span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {courseData.requireApproval && enrollmentRequests.length > 0 && (
            <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3">
              <p className="mb-2 text-xs font-semibold text-amber-900">Pending enrollment requests</p>
              <div className="space-y-2">
                {enrollmentRequests.map((request) => (
                  <div key={request.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-white p-2">
                    <div className="text-xs">
                      <p className="font-medium text-slate-800">{request.studentName}</p>
                      <p className="text-slate-500">{request.email}</p>
                    </div>
                    <div className="flex gap-2">
                      <button type="button" disabled={reviewingEnrollmentId === request.id} onClick={() => handleEnrollmentReview(request.id, "active")} className="rounded-md bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50">Approve</button>
                      <button type="button" disabled={reviewingEnrollmentId === request.id} onClick={() => handleEnrollmentReview(request.id, "rejected")} className="rounded-md border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-700 disabled:opacity-50">Reject</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Toggle Switches Panel Matrices Container elements block */}
          <div className="border-t border-gray-100 pt-4 space-y-3">
            {[
              {
                id: "allowSelfEnroll",
                label: "Allow learners to self-enroll",
                desc: "Enables automatic registration open logic pipeline.",
              },
              {
                id: "requireApproval",
                label: "Require approval for enrollment",
                desc: "Puts enrollment requests in an admin review queue.",
              },
              {
                id: "enableCertificate",
                label: "Enable certificate for this course",
                desc: "Awards standardized certification upon completion.",
              },
              {
                id: "downloadableCertificate",
                label: "Make certificate downloadable",
                desc: "Allows PDF extraction generation frameworks.",
              },
              {
                id: "enableDiscussion",
                label: "Discussion & Q&A Board",
                desc: "Enables real-time comment and forum sections.",
              },
              {
                id: "enableReviews",
                label: "Reviews & Ratings Visibility",
                desc: "Allows learners to leave public course feedback.",
              },
            ].map((toggle) => (
              <div
                key={toggle.id}
                className="flex items-center justify-between py-1"
              >
                <div className="pr-4">
                  <span className="block text-xs font-semibold text-gray-800">
                    {toggle.label}
                  </span>
                  <span className="block text-[11px] text-gray-400">
                    {toggle.desc}
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(courseData[toggle.id])}
                  aria-label={toggle.label}
                  onClick={() => handleToggle(toggle.id)}
                  className={`w-9 h-5 shrink-0 rounded-full transition-colors relative focus:outline-none ${courseData[toggle.id] ? "bg-blue-600" : "bg-gray-200"}`}
                >
                  <div
                    className={`w-3.5 h-3.5 bg-white rounded-full absolute top-0.5 transition-transform shadow-sm ${courseData[toggle.id] ? "right-0.5" : "left-0.5"}`}
                  />
                </button>
              </div>
            ))}
          </div>

          {/* Interactive Previews Content Drop Selection Menu Block area anchors */}
          <div className="border-t border-gray-100 pt-4">
            <label className="block text-sm font-semibold text-gray-800 mb-1">
              Course Preview
            </label>
            <select
              value={courseData.previewLectureId || ""}
              onChange={(event) =>
                onUpdate({ previewLectureId: event.target.value })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs font-semibold text-gray-700 bg-white"
            >
              <option value="">No preview lecture selected</option>
              {lectures.map((lecture) => (
                <option key={lecture.id} value={lecture.id}>
                  {lecture.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* SEO Management Control Panel Widget box parameters elements code block */}
        <div className="bg-white p-6 rounded-xl border border-gray-200 space-y-4 shadow-sm">
          <h3 className="text-xs font-bold text-gray-400 tracking-wider uppercase">
            SEO Settings
          </h3>
          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="text-xs font-semibold text-gray-700">
                Meta Title
              </label>
              <span className="text-[10px] text-gray-400">
                {courseData.metaTitle?.length || 0}/60
              </span>
            </div>
            <input
              type="text"
              maxLength={60}
              value={courseData.metaTitle}
              onChange={(e) => onUpdate({ metaTitle: e.target.value })}
              placeholder="Enter search engine optimized page title summary meta metric header..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
            />
          </div>
          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="text-xs font-semibold text-gray-700">
                Meta Description
              </label>
              <span className="text-[10px] text-gray-400">
                {courseData.metaDescription?.length || 0}/160
              </span>
            </div>
            <textarea
              maxLength={160}
              rows={2}
              value={courseData.metaDescription}
              onChange={(e) => onUpdate({ metaDescription: e.target.value })}
              placeholder="Enter comprehensive short search listing description indexing contextual parameters..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
            />
          </div>
        </div>
      </div>

      {/* Global Bottom Functional Actions Controls bar implementation element panels */}
      <div className="col-span-1 lg:col-span-2 bg-white border border-gray-200 p-4 rounded-xl flex justify-between items-center mt-6">
        <button
          onClick={onBack}
          className="px-4 py-2 border border-gray-300 hover:bg-gray-50 text-gray-700 font-medium rounded-lg text-sm transition-colors"
        >
          ← Back: Pricing
        </button>
        <button
          type="button"
          disabled={isSaving}
          className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg text-sm transition-colors shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
          onClick={handlePublishCourse}
        >
          {isSaving ? "Saving..." : "Review & Publish Course"}
        </button>
      </div>
    </div>
  );
}
