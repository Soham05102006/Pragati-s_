import { useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { registerStudentApi, loginStudentApi } from "./services/studentAuth.services";
import { loginApi } from "./services/auth.services";
import { signInStudentWithPassword, getFirebaseIdToken } from "../../firebase/studentFirebaseAuth";
import { useAuth } from "../../context/AuthContext";
import ThemeToggle from "../../components/common/ThemeToggle";

const initialForm = {
  collegeCode: "",
  studentCode: "",
  email: "",
  password: "",
  confirmPassword: "",
};

export default function StudentRegisterPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const set = (name, value) => setForm((prev) => ({ ...prev, [name]: value }));

  const submit = async (event) => {
    event.preventDefault();
    setError("");

    if (!form.collegeCode.trim()) return setError("Enter your alphanumeric College ID (e.g. UPTO-COL-1001).");
    if (!form.studentCode.trim()) return setError("Enter your Student ID issued by your college.");
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) return setError("Enter your registered email address.");
    if (form.password.length < 8 || !/[A-Z]/.test(form.password) || !/[0-9]/.test(form.password) || !/[^A-Za-z0-9]/.test(form.password)) {
      return setError("Password must be at least 8 characters with an uppercase letter, digit, and special character.");
    }
    if (form.password !== form.confirmPassword) return setError("Passwords do not match.");

    setSaving(true);
    try {
      const registered = await registerStudentApi({
        collegeCode: form.collegeCode.trim().toUpperCase(),
        studentCode: form.studentCode.trim().toUpperCase(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
      });

      if (!registered?.success) throw new Error(registered?.message || "Registration failed");

      try {
        await signInStudentWithPassword(form.email.trim().toLowerCase(), form.password);
        const idToken = await getFirebaseIdToken();
        const session = await loginStudentApi(idToken);
        if (!session?.success || !session?.accessToken) {
          throw new Error(session?.message || "Unable to start student session");
        }
        login("student", session.accessToken);
        toast.success("Account activated! Welcome to Pragati.");
        navigate("/student/dashboard", { replace: true });
      } catch {
        const fallback = await loginApi({
          email: form.email.trim().toLowerCase(),
          password: form.password,
        });
        if (fallback?.success && fallback?.token) {
          login("student", fallback.token);
          toast.success("Account activated! Welcome to Pragati.");
          navigate("/student/dashboard", { replace: true });
        } else {
          toast.success("Account activated! Please sign in to continue.");
          navigate("/student/login", { replace: true });
        }
      }
    } catch (requestError) {
      setError(requestError?.response?.data?.message || requestError?.message || "Registration failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0b0f19] flex items-center justify-center p-4 relative transition-colors duration-300">
      <ThemeToggle variant="floating" />
      <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 shadow-xl p-6 sm:p-8 transition-colors duration-300">
        <div className="mb-6">
          <p className="text-xs font-bold tracking-widest uppercase text-blue-600 dark:text-blue-400">Pragati Student</p>
          <h1 className="text-3xl font-black text-slate-900 dark:text-white mt-2">Activate your student account</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
            Enter your College ID, Student ID, and registered email created by your college.
          </p>
        </div>

        {error && <div className="mb-5 rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-400">{error}</div>}

        <form onSubmit={submit} className="space-y-4" noValidate>
          <Field label="College ID *" value={form.collegeCode} onChange={(v) => set("collegeCode", v.toUpperCase())} placeholder="e.g. UPTO-COL-1001" />
          <Field label="Student ID *" value={form.studentCode} onChange={(v) => set("studentCode", v.toUpperCase())} placeholder="e.g. STU-0001" />
          <Field label="Registered Email *" value={form.email} onChange={(v) => set("email", v)} placeholder="student@college.edu" type="email" />
          <Field label="Password *" value={form.password} onChange={(v) => set("password", v)} placeholder="At least 8 characters" type="password" />
          <Field label="Confirm Password *" value={form.confirmPassword} onChange={(v) => set("confirmPassword", v)} placeholder="Repeat password" type="password" />

          <button disabled={saving} className="w-full rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 disabled:opacity-60 transition-colors cursor-pointer">
            {saving ? "Verifying & activating…" : "Activate student account"}
          </button>
        </form>

        <div className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
          Already registered? <button className="font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer" onClick={() => navigate("/student/login")}>Sign in</button>
        </div>
      </div>
    </div>
  );
}

function Field({ label, value, onChange, placeholder, type = "text", inputMode }) {
  return (
    <label className="block">
      <span className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        type={type}
        inputMode={inputMode}
        placeholder={placeholder}
        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-900/40 transition-colors"
      />
    </label>
  );
}
