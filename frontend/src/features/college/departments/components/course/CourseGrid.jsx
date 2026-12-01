import CourseCard from "./CourseCard";

const CourseGrid = ({
  courses = [],
  onView,
  onEdit,
  onDelete,
  darkMode,
}) => {
  if (!courses.length) {
    return (
      <div
        className={`lg:hidden rounded-xl border p-8 text-center ${
          darkMode
            ? "bg-[#2D2D2D] border-[#3D3D3D] text-gray-400"
            : "bg-white border-gray-200 text-gray-500"
        }`}
      >
        No Courses Available
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 lg:hidden">
      {courses.map((course) => (
        <CourseCard
          key={course.id ?? course.courseCode ?? course.courseName}
          course={course}
          onView={onView}
          onEdit={onEdit}
          onDelete={onDelete}
          darkMode={darkMode}
        />
      ))}
    </div>
  );
};

export default CourseGrid;

