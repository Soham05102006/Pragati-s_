import { useEffect, useState } from "react";
import { Plus, X } from "lucide-react";
import toast from "react-hot-toast";

export default function DriveSettingsTab({ data, onSave, saving = false }) {
  const [score, setScore] = useState(Number(data?.minimumScore ?? 70));
  const [skills, setSkills] = useState(data?.requiredSkills || []);
  const [newSkill, setNewSkill] = useState("");

  useEffect(() => {
    setScore(Number(data?.minimumScore ?? 70));
    setSkills(data?.requiredSkills || []);
  }, [data]);

  const addSkill = () => {
    const value = newSkill.trim();
    if (!value) return;
    if (skills.some((skill) => skill.toLowerCase() === value.toLowerCase())) return toast.error("This skill is already added");
    setSkills((current) => [...current, value]);
    setNewSkill("");
  };

  const removeSkill = (skill) => setSkills((current) => current.filter((item) => item !== skill));

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <section className="rounded-xl border bg-white p-5">
        <div className="mb-5"><h2 className="text-lg font-semibold">Required Skills</h2><p className="text-sm text-gray-500">Skills saved for this recruitment drive.</p></div>
        <div className="mb-4 flex gap-2"><input value={newSkill} onChange={(event) => setNewSkill(event.target.value)} onKeyDown={(event) => event.key === "Enter" && (event.preventDefault(), addSkill())} placeholder="Add a skill" className="min-w-0 flex-1 rounded-lg border px-3 py-2 text-sm" /><button type="button" onClick={addSkill} className="flex items-center gap-1 rounded-lg border px-3 py-2 text-sm hover:bg-gray-50"><Plus size={16} /> Add</button></div>
        <div className="flex flex-wrap gap-2">{skills.length ? skills.map((skill) => <span key={skill} className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-2 text-sm text-blue-800">{skill}<button type="button" onClick={() => removeSkill(skill)} aria-label={`Remove ${skill}`}><X size={14} /></button></span>) : <p className="text-sm text-gray-500">No required skills added yet.</p>}</div>
      </section>
      <section className="flex flex-col justify-center rounded-xl border bg-white p-5">
        <h2 className="text-lg font-semibold">Minimum Readiness Score</h2><p className="mb-8 text-sm text-gray-500">Minimum score required for eligibility.</p>
        <div className="text-center"><span className="text-6xl font-bold text-blue-600">{score}%</span></div>
        <input type="range" min="0" max="100" value={score} onChange={(event) => setScore(Number(event.target.value))} className="mt-8 w-full" />
        <div className="mt-2 flex justify-between text-xs text-gray-400"><span>0%</span><span>100%</span></div>
        <button disabled={saving} onClick={() => onSave(skills, score)} className="mt-6 rounded-lg bg-blue-600 px-4 py-2.5 font-medium text-white hover:bg-blue-700 disabled:opacity-50">{saving ? "Saving…" : "Save Drive Settings"}</button>
      </section>
    </div>
  );
}
