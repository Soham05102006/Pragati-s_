import SubmissionRow from "./SubmissionRow";

export default function SubmissionTable({ submissions = [], loading = false, onReview }) {
  if (loading) return <div className="flex min-h-[260px] items-center justify-center rounded-xl border bg-white text-sm text-gray-500">Loading submissions…</div>;
  return <div className="min-h-[300px] overflow-x-auto rounded-xl border bg-white shadow-sm"><table className="w-full min-w-[760px]"><thead className="bg-gray-50"><tr className="text-left text-xs uppercase tracking-wide text-gray-500"><th className="px-4 py-4">Student / Team</th><th className="px-4 py-4">Activity</th><th className="px-4 py-4">Progress</th><th className="px-4 py-4">Status</th><th className="px-4 py-4">Late Penalty</th><th className="px-4 py-4 text-center">Action</th></tr></thead><tbody>{submissions.map((item) => <SubmissionRow key={item.id} {...item} onReview={() => onReview(item)} />)}{!submissions.length && <tr><td colSpan="6" className="px-4 py-12 text-center text-sm text-gray-500">No submissions found for your assigned hiring drives.</td></tr>}</tbody></table></div>;
}
