import { useEffect, useState } from 'react';
import { Award, MessageCircle, Star } from 'lucide-react';
import {
  createCourseDiscussion,
  downloadCertificate,
  getCourseCertificate,
  getCourseDiscussions,
  getCourseReviews,
  saveCourseReview,
} from '../../services/studentCourse.service';

const errorMessage = (error) => error?.response?.data?.message || error?.message || 'Unable to load course activity.';

export default function CourseEngagement({ course }) {
  const [discussions, setDiscussions] = useState([]);
  const [reviews, setReviews] = useState({ averageRating: 0, reviewCount: 0, reviews: [] });
  const [certificate, setCertificate] = useState(null);
  const [discussionText, setDiscussionText] = useState('');
  const [reviewText, setReviewText] = useState('');
  const [rating, setRating] = useState(5);
  const [replyTo, setReplyTo] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const tasks = [];
        if (course.enableDiscussion) {
          tasks.push(getCourseDiscussions(course.id).then((data) => {
            if (active) setDiscussions(data);
          }));
        }
        if (course.enableReviews) {
          tasks.push(getCourseReviews(course.id).then((data) => {
            if (active) setReviews(data);
          }));
        }
        if (course.enableCertificate) {
          tasks.push(getCourseCertificate(course.id).then((data) => {
            if (active) setCertificate(data);
          }));
        }
        await Promise.all(tasks);
      } catch (loadError) {
        if (active) setError(errorMessage(loadError));
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [course.id, course.enableDiscussion, course.enableReviews, course.enableCertificate]);

  const submitDiscussion = async (event, parentId = null) => {
    event.preventDefault();
    const body = parentId ? replyText : discussionText;
    if (!body.trim()) return;
    setSaving(true);
    setError('');
    try {
      await createCourseDiscussion(course.id, { body, parentId });
      setDiscussionText('');
      setReplyText('');
      setReplyTo(null);
      setDiscussions(await getCourseDiscussions(course.id));
    } catch (submitError) {
      setError(errorMessage(submitError));
    } finally {
      setSaving(false);
    }
  };

  const submitReview = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await saveCourseReview(course.id, { rating, body: reviewText });
      setReviews(await getCourseReviews(course.id));
      setReviewText('');
    } catch (submitError) {
      setError(errorMessage(submitError));
    } finally {
      setSaving(false);
    }
  };

  const handleCertificateDownload = async () => {
    if (!certificate?.id) return;
    setSaving(true);
    setError('');
    try {
      const result = await downloadCertificate(certificate.id);
      if (result?.downloadUrl) {
        window.open(result.downloadUrl, '_blank', 'noopener,noreferrer');
      } else if (result?.blob) {
        const url = URL.createObjectURL(result.blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = result.filename || `${course.title}-certificate.pdf`;
        link.click();
        URL.revokeObjectURL(url);
      } else {
        throw new Error('Certificate download was not returned.');
      }
    } catch (downloadError) {
      setError(errorMessage(downloadError));
    } finally {
      setSaving(false);
    }
  };

  if (!course.enableDiscussion && !course.enableReviews && !course.enableCertificate) return null;

  return (
    <section className="mt-8 space-y-6">
      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      {course.enableCertificate && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-start gap-3">
            <Award className="mt-0.5 text-amber-500" size={20} />
            <div className="flex-1">
              <h2 className="font-semibold text-slate-900">Course certificate</h2>
              {certificate ? (
                <>
                  <p className="mt-1 text-sm text-slate-600">Issued: {certificate.certificateNumber}</p>
                  {certificate.downloadable && (
                    <button type="button" disabled={saving} onClick={handleCertificateDownload} className="mt-3 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                      Download certificate
                    </button>
                  )}
                  {!certificate.downloadable && <p className="mt-2 text-sm text-slate-500">The course certificate is not downloadable.</p>}
                </>
              ) : (
                <p className="mt-1 text-sm text-slate-600">Complete every published lesson to earn your certificate.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {course.enableDiscussion && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <MessageCircle className="text-blue-600" size={19} />
            <h2 className="font-semibold text-slate-900">Discussion &amp; Q&amp;A</h2>
          </div>
          <form onSubmit={submitDiscussion} className="flex flex-col gap-3 sm:flex-row">
            <textarea required maxLength={5000} value={discussionText} onChange={(event) => setDiscussionText(event.target.value)} placeholder="Ask a question or share an insight..." className="min-h-20 flex-1 rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-blue-500" />
            <button type="submit" disabled={saving} className="self-end rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Post</button>
          </form>
          <div className="mt-5 space-y-4">
            {discussions.length === 0 && <p className="text-sm text-slate-500">No discussions yet.</p>}
            {discussions.filter((item) => !item.parent_id).map((item) => (
              <article key={item.id} className="rounded-xl border border-slate-100 p-4">
                <p className="text-sm font-semibold text-slate-800">{item.author}</p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{item.body}</p>
                <button type="button" onClick={() => setReplyTo(replyTo === item.id ? null : item.id)} className="mt-2 text-xs font-semibold text-blue-700">Reply</button>
                {discussions.filter((reply) => Number(reply.parent_id) === Number(item.id)).map((reply) => (
                  <div key={reply.id} className="ml-4 mt-3 border-l-2 border-slate-100 pl-3">
                    <p className="text-xs font-semibold text-slate-700">{reply.author}</p>
                    <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{reply.body}</p>
                  </div>
                ))}
                {replyTo === item.id && (
                  <form onSubmit={(event) => submitDiscussion(event, item.id)} className="mt-3 flex gap-2">
                    <input required maxLength={5000} value={replyText} onChange={(event) => setReplyText(event.target.value)} placeholder="Write a reply..." className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                    <button type="submit" disabled={saving} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50">Reply</button>
                  </form>
                )}
              </article>
            ))}
          </div>
        </div>
      )}

      {course.enableReviews && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <Star className="text-amber-500" size={19} />
            <h2 className="font-semibold text-slate-900">Reviews &amp; ratings</h2>
            <span className="text-sm text-slate-500">{reviews.averageRating || 0} / 5 ({reviews.reviewCount})</span>
          </div>
          <form onSubmit={submitReview} className="grid gap-3 sm:grid-cols-[120px_1fr_auto]">
            <select value={rating} onChange={(event) => setRating(Number(event.target.value))} aria-label="Course rating" className="rounded-lg border border-slate-200 px-3 py-2 text-sm">
              {[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value} star{value === 1 ? '' : 's'}</option>)}
            </select>
            <input maxLength={2000} value={reviewText} onChange={(event) => setReviewText(event.target.value)} placeholder="Share your feedback..." className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
            <button type="submit" disabled={saving} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Save review</button>
          </form>
          <div className="mt-5 space-y-3">
            {reviews.reviews.map((review) => (
              <article key={review.id} className="border-t border-slate-100 pt-3">
                <p className="text-sm font-semibold text-slate-800">{review.author} <span className="ml-2 text-amber-600">{'★'.repeat(review.rating)}</span></p>
                {review.body && <p className="mt-1 text-sm text-slate-600">{review.body}</p>}
              </article>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
