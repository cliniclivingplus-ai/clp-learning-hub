"use client";
import { useState } from "react";
import { PencilSimple, Key, X, Trash, EnvelopeSimple, LinkSimple, Check } from "@phosphor-icons/react";
import Avatar from "@/components/ui/Avatar";
import CourseAccessPicker from "@/components/CourseAccessPicker";
import { categoryPillStyle } from "@/lib/categoryColor";

export type Person = {
  id: string;
  name: string;
  email: string;
  access_type: string;
  role: string;
  created_at: string;
};

/**
 * One person, with an inline panel for the things only an admin can change:
 * display name, sign-in email, access tier, role, and a password reset.
 */
export default function PersonRow({
  person,
  onChanged,
  actorRole,
  actorId,
  authoredCourses,
  categories,
}: {
  person: Person;
  onChanged: () => void;
  actorRole: string;
  actorId: string;
  /** Courses this person authored. Their name is the credit on that work. */
  authoredCourses: number;
  /** Categories they hold a live (active/completed) enrollment in. */
  categories?: string[];
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(person.name ?? "");
  const [email, setEmail] = useState(person.email ?? "");
  const [accessType, setAccessType] = useState(person.access_type);
  const [role, setRole] = useState(person.role);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [inviting, setInviting] = useState<"email" | "link" | null>(null);
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [deleted, setDeleted] = useState(false);

  // A second click rather than window.confirm() - some browsers and embedded
  // webviews block or silently auto-dismiss that dialog, which looks
  // identical to the button doing nothing. Arming resets on its own so a
  // stray click can never delete an account.
  const [armedForDelete, setArmedForDelete] = useState(false);
  const askToDelete = () => {
    if (armedForDelete) { setArmedForDelete(false); return true; }
    setArmedForDelete(true);
    setTimeout(() => setArmedForDelete(false), 4000);
    return false;
  };

  const inputStyle = {
    borderColor: "var(--border)",
    background: "var(--background)",
    color: "var(--foreground)",
  };

  // An admin renaming an instructor would re-credit their published work.
  const nameLocked = person.role === "instructor" && authoredCourses > 0;

  const saveProfile = async () => {
    setBusy(true);
    setMessage(null);

    // Role goes through its own endpoint, which refuses to strand an instructor's courses.
    if (role !== person.role) {
      const res = await fetch(`/api/patients/${person.id}/role`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setBusy(false);
        setMessage({ type: "err", text: data.message || "Could not change role" });
        return;
      }
    }

    const res = await fetch(`/api/patients/${person.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: nameLocked ? undefined : name, email, access_type: accessType }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);

    if (!res.ok) {
      setMessage({ type: "err", text: data.message || "Could not save" });
      return;
    }
    setMessage({ type: "ok", text: data.message || "Saved." });
    onChanged();
  };

  const sendInvite = async (mode: "email" | "link") => {
    setInviting(mode);
    setMessage(null);
    setInviteLink(null);
    setCopiedLink(false);

    const res = await fetch(`/api/patients/${person.id}/invite`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode }),
    });
    const data = await res.json().catch(() => ({}));
    setInviting(null);

    if (!res.ok) {
      setMessage({ type: "err", text: data.message || "Could not send login invitation." });
      return;
    }

    if (mode === "link" && data.loginUrl) {
      setInviteLink(data.loginUrl);
      try {
        await navigator.clipboard.writeText(data.loginUrl);
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 3000);
        setMessage({ type: "ok", text: `1-click login link copied to clipboard! Share it with ${person.name || person.email}.` });
      } catch {
        setMessage({ type: "ok", text: "1-click login link generated below — copy and share it directly." });
      }
      return;
    }

    setMessage({ type: "ok", text: `Login invitation email sent to ${person.email}.` });
  };

  const resetPassword = async () => {
    setBusy(true);
    setMessage(null);
    const res = await fetch(`/api/patients/${person.id}/password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    setBusy(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setMessage({ type: "err", text: data.message || "Could not reset password" });
      return;
    }
    setPassword("");
    setMessage({ type: "ok", text: `Password changed. Give it to ${person.name || person.email} directly.` });
  };

  const deleteAccount = async () => {
    if (!askToDelete()) return;
    setBusy(true);
    setMessage(null);
    const res = await fetch(`/api/patients/${person.id}`, { method: "DELETE" });
    setBusy(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setMessage({ type: "err", text: data.message || "Could not delete account" });
      return;
    }
    setDeleted(true);
    onChanged();
  };

  if (deleted) return null;

  return (
    <div className="card p-5">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="min-w-0 flex items-center gap-3.5">
          <Avatar name={person.name || person.email} size={48} />
          <div className="min-w-0">
          <p className="font-extrabold text-lg leading-snug" style={{ color: "var(--foreground)" }}>{person.name || "—"}</p>
          <p className="text-[13px] truncate" style={{ color: "var(--foreground-muted)" }}>{person.email}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span
            className="text-[13px] font-bold px-2 py-1 rounded-full"
            style={
              person.role === "instructor"
                ? { background: "var(--accent-teal-light)", color: "var(--accent-teal)" }
                : { background: "var(--card-secondary)", color: "var(--foreground-secondary)" }
            }
          >
            {person.role === "instructor" ? "Instructor" : "Learner"}
          </span>
          {person.role === "patient" && (
            <span
              className="text-[13px] font-bold px-2 py-1 rounded-full"
              style={
                person.access_type === "all_access"
                  ? { background: "var(--accent-indigo-light)", color: "var(--accent-indigo)" }
                  : person.access_type === "selected_courses"
                    ? { background: "var(--accent-blue-light)", color: "var(--accent-blue)" }
                    : { background: "var(--card-secondary)", color: "var(--foreground-secondary)" }
              }
            >
              {person.access_type === "all_access"
                ? "All Access"
                : person.access_type === "selected_courses"
                  ? "Selected Courses"
                  : "Single Course"}
            </span>
          )}
          {(categories ?? []).map((c) => (
            <span key={c} className="text-[13px] font-bold px-2 py-1 rounded-full" style={categoryPillStyle(c)}>
              {c}
            </span>
          ))}
          <span className="text-[13px] hidden sm:inline" style={{ color: "var(--foreground-muted)" }}>
            {new Date(person.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
          </span>
          <button
            onClick={() => { setOpen(!open); setMessage(null); }}
            className="text-[13px] font-bold inline-flex items-center gap-1.5 ml-1"
            style={{ color: "var(--primary)" }}
          >
            {open ? <><X size={13} weight="bold" /> Close</> : <><PencilSimple size={13} weight="bold" /> Manage</>}
          </button>
        </div>
      </div>

      {open && (
        <div className="mt-5 pt-5" style={{ borderTop: "1px solid var(--border-light)" }}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 max-w-3xl">
              <div className="space-y-3">
                <div>
                  <label className="block text-[13px] font-semibold mb-1.5" style={{ color: "var(--foreground)" }}>Name</label>
                  <input
                    value={name}
                    maxLength={100}
                    disabled={nameLocked}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border text-[15px] disabled:opacity-60 disabled:cursor-not-allowed"
                    style={inputStyle}
                  />
                  {nameLocked && (
                    <p className="text-[13px] mt-1" style={{ color: "var(--foreground-muted)" }}>
                      Credited on {authoredCourses} course{authoredCourses === 1 ? "" : "s"} they wrote, so only they can
                      change it, from their own profile.
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-[13px] font-semibold mb-1.5" style={{ color: "var(--foreground)" }}>Sign-in email</label>
                  <input value={email} type="email" onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border text-[15px]" style={inputStyle} />
                  <p className="text-[13px] mt-1" style={{ color: "var(--foreground-muted)" }}>
                    Changing this changes the address they sign in with.
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[13px] font-semibold mb-1.5" style={{ color: "var(--foreground)" }}>Role</label>
                    <select value={role} onChange={(e) => setRole(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border text-[15px]" style={inputStyle}>
                      <option value="patient">Learner</option>
                      <option value="instructor">Instructor</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[13px] font-semibold mb-1.5" style={{ color: "var(--foreground)" }}>Access</label>
                    <select value={accessType} onChange={(e) => setAccessType(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border text-[15px]" style={inputStyle}>
                      <option value="single_course">Single Course</option>
                      <option value="selected_courses">Selected Courses</option>
                      <option value="all_access">All Access</option>
                    </select>
                  </div>
                </div>
                <button onClick={saveProfile} disabled={busy}
                  className="text-[15px] font-bold px-4 py-2 rounded-xl disabled:opacity-60 primary-gradient">
                  {busy ? "Saving…" : "Save changes"}
                </button>

                {role === "patient" && (accessType === "selected_courses" || accessType === "single_course") && (
                  <div className="pt-4" style={{ borderTop: "1px solid var(--border-light)" }}>
                    <label className="block text-[13px] font-semibold mb-2" style={{ color: "var(--foreground)" }}>
                      {accessType === "single_course" ? "Course pass for this learner" : "Courses for this learner"}
                    </label>
                    <p className="text-[13px] mb-2.5" style={{ color: "var(--foreground-muted)" }}>
                      Assigning a course enrols them straight away, no approval needed - works independently of the
                      "Save changes" button above. They can still request any other course themselves, which goes to
                      your Enrollments queue as usual.
                      {accessType !== person.access_type && " Don't forget to also save the tier change above."}
                    </p>
                    <CourseAccessPicker
                      patientId={person.id}
                      actorRole={actorRole}
                      actorId={actorId}
                      maxSelectable={accessType === "single_course" ? 1 : undefined}
                    />
                  </div>
                )}
              </div>

              <div className="space-y-3 md:border-l md:pl-5" style={{ borderColor: "var(--border)" }}>
                <div className="pb-4" style={{ borderBottom: "1px solid var(--border-light)" }}>
                  <label className="block text-[13px] font-semibold mb-1.5" style={{ color: "var(--foreground)" }}>
                    Send login invitation
                  </label>
                  <p className="text-[13px] mb-2.5" style={{ color: "var(--foreground-muted)" }}>
                    Send a 1-click sign-in link to <strong>{person.email}</strong> or copy a link to share on WhatsApp.
                  </p>
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => sendInvite("email")}
                      disabled={busy || inviting !== null}
                      className="text-[13px] font-bold px-3.5 py-2 rounded-xl inline-flex items-center gap-1.5 disabled:opacity-60"
                      style={{ background: "var(--primary-light)", color: "var(--primary)" }}
                    >
                      <EnvelopeSimple size={14} weight="bold" />
                      {inviting === "email" ? "Sending…" : "Email login link"}
                    </button>
                    <button
                      type="button"
                      onClick={() => sendInvite("link")}
                      disabled={busy || inviting !== null}
                      className="text-[13px] font-bold px-3.5 py-2 rounded-xl border inline-flex items-center gap-1.5 disabled:opacity-60"
                      style={{ borderColor: "var(--border)", color: "var(--foreground-secondary)" }}
                    >
                      {copiedLink ? <Check size={14} weight="bold" /> : <LinkSimple size={14} weight="bold" />}
                      {inviting === "link" ? "Generating…" : copiedLink ? "Copied!" : "Copy 1-click link"}
                    </button>
                  </div>
                  {inviteLink && (
                    <input
                      type="text"
                      readOnly
                      value={inviteLink}
                      onFocus={(e) => e.currentTarget.select()}
                      className="w-full mt-2.5 px-3 py-1.5 rounded-lg border text-[12px] font-mono"
                      style={inputStyle}
                    />
                  )}
                </div>

                <div>
                  <label className="block text-[13px] font-semibold mb-1.5" style={{ color: "var(--foreground)" }}>
                    Set a new password
                  </label>
                  <input
                    type="text"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    autoComplete="off"
                    className="w-full px-3 py-2 rounded-lg border text-[15px] font-mono"
                    style={inputStyle}
                  />
                  <p className="text-[13px] mt-1" style={{ color: "var(--foreground-muted)" }}>
                    Shown in plain text so you can pass it on. They can change it from their profile.
                  </p>
                </div>
                <button onClick={resetPassword} disabled={busy || password.length < 8}
                  className="text-[15px] font-bold px-4 py-2 rounded-xl border inline-flex items-center gap-2 disabled:opacity-60"
                  style={{ borderColor: "var(--border)", color: "var(--foreground-secondary)" }}>
                  <Key size={14} weight="bold" /> Change password
                </button>

                <div className="pt-4 mt-2" style={{ borderTop: "1px solid var(--border-light)" }}>
                  <label className="block text-[13px] font-semibold mb-1.5" style={{ color: "var(--danger)" }}>Danger zone</label>
                  <p className="text-[13px] mb-2" style={{ color: "var(--foreground-muted)" }}>
                    Deletes the sign-in and every enrollment, request and piece of progress tied to it. Courses{" "}
                    {person.role === "instructor" ? "they wrote or were assigned to stay" : "they were enrolled in stay"}, unaffected.
                  </p>
                  <button onClick={deleteAccount} disabled={busy}
                    className="text-[15px] font-bold px-4 py-2 rounded-xl border inline-flex items-center gap-2 disabled:opacity-60"
                    style={
                      armedForDelete
                        ? { borderColor: "var(--danger)", background: "var(--danger)", color: "white" }
                        : { borderColor: "var(--danger)", color: "var(--danger)" }
                    }>
                    <Trash size={14} weight="bold" />
                    {armedForDelete ? "Confirm delete?" : "Delete account"}
                  </button>
                </div>
              </div>
            </div>

            {message && (
              <p className="text-[13px] mt-4" style={{ color: message.type === "ok" ? "var(--success)" : "var(--danger)" }}>
                {message.text}
              </p>
            )}
        </div>
      )}
    </div>
  );
}
