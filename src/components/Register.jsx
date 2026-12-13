import React, { useEffect, useState } from "react";
import { useNavigate, Link, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { User, Lock, ArrowLeft, UserPlus, Eye, EyeOff } from "lucide-react";
import toast from "react-hot-toast";
import { supabase } from "../lib/supabase";
import { generateReferralCode } from "../lib/helpers";
import { getResellerRef, saveResellerRef } from "../lib/resellerRef";
import { Button, Input, Label } from "./ui";

const LOGO_URL = "https://media.base44.com/images/public/6b1c2989db357b74cd66f946/ed4843d23e098e5a0294a7f4df8f6292_Firefly.png";

export default function Register() {
  const nav = useNavigate();
  const [form, setForm] = useState({ username: "", password: "", confirm_password: "" });
  const [showPwd, setShowPwd] = useState(true);
  const [busy, setBusy] = useState(false);
  const [usernameError, setUsernameError] = useState("");
  // Reseller whose shop link this registration came from — the new member is
  // locked to them (referrer_id) so their dashboard keeps that reseller's prices.
  const [searchParams] = useSearchParams();
  const refUsername = (searchParams.get("r") || getResellerRef() || "").trim();
  const [referrer, setReferrer] = useState(null);

  useEffect(() => {
    if (!refUsername) { setReferrer(null); return; }
    let cancelled = false;
    supabase.from("members").select("id,username").ilike("username", refUsername).limit(1)
      .then(({ data }) => { if (!cancelled) setReferrer(data?.[0] || null); });
    return () => { cancelled = true; };
  }, [refUsername]);

  // Returns true when the username is already taken
  async function checkUsername() {
    const name = form.username.trim();
    if (!name) { setUsernameError(""); return false; }
    const { data } = await supabase.from("members").select("id").ilike("username", name).limit(1);
    const taken = (data?.length || 0) > 0;
    setUsernameError(taken ? "That username is already taken. Please choose another." : "");
    return taken;
  }

  async function submit(e) {
    e.preventDefault();
    if (form.password !== form.confirm_password) {
      toast.error("Passwords do not match");
      return;
    }
    if (form.password.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }
    setBusy(true);
    try {
      if (await checkUsername()) {
        setBusy(false);
        return;
      }
      const { error } = await supabase.from("members").insert({
        username: form.username.trim(),
        password: form.password,
        full_name: form.username,
        referral_code: generateReferralCode(),
        status: "approved",
        role: "member",
        ...(referrer ? { referrer_id: referrer.id } : {}),
      });
      if (error) throw error;
      if (referrer) saveResellerRef(referrer.username);
      toast.success("Registration successful! You can now log in.");
      nav("/MemberLogin");
    } catch (err) {
      toast.error(err.message || "Registration failed");
    }
    setBusy(false);
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#e3ecf9] via-[#f2f7fd] to-[#d8e5f5] flex items-center justify-center p-6">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md">
        <Link to="/MemberLogin" className="inline-flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-4 font-medium">
          <ArrowLeft className="w-4 h-4" /> Back to Login
        </Link>
        <div className="bg-white rounded-3xl shadow-xl border border-gray-100 overflow-hidden">
          <div className="bg-gradient-to-r from-blue-600 to-indigo-600 p-8 text-center">
            <img src={LOGO_URL} alt="Konect" className="w-20 h-20 rounded-2xl mx-auto mb-4 object-cover shadow-lg" />
            <h1 className="text-2xl font-bold text-white">Konect Registration Form</h1>
          </div>
          <form onSubmit={submit} className="p-8 space-y-5">
            {referrer && (
              <p className="text-sm text-emerald-800 bg-emerald-50 border border-emerald-100 rounded-xl px-3 py-2">
                You're registering through <strong>@{referrer.username}</strong>'s link — your account stays connected to this reseller.
              </p>
            )}
            <div className="space-y-2">
              <Label>Username *</Label>
              <div className="relative">
                <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <Input value={form.username} onChange={e => { setForm({ ...form, username: e.target.value }); if (usernameError) setUsernameError(""); }} onBlur={checkUsername} placeholder="Choose a username" className={`pl-12 ${usernameError ? "border-red-400" : ""}`} focus="blue" required />
              </div>
              {usernameError && <p className="text-sm text-red-500 font-medium">{usernameError}</p>}
            </div>
            <div className="space-y-2">
              <Label>Password *</Label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <Input type={showPwd ? "text" : "password"} value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} placeholder="At least 6 characters" className="pl-12 pr-12" focus="blue" required />
                <button type="button" onClick={() => setShowPwd(!showPwd)} className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                  {showPwd ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Confirm Password *</Label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <Input type={showPwd ? "text" : "password"} value={form.confirm_password} onChange={e => setForm({ ...form, confirm_password: e.target.value })} placeholder="Re-enter your password" className="pl-12" focus="blue" required />
              </div>
            </div>
            <Button type="submit" disabled={busy} className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white h-12 rounded-xl font-bold">
              {busy ? "Submitting..." : "Submit Registration"} <UserPlus className="ml-2 w-5 h-5" />
            </Button>
            <p className="text-center text-gray-600">Already have an account? <Link to="/MemberLogin" className="text-blue-600 font-semibold hover:underline">Login here</Link></p>
            <a href="https://forms.gle/bMLvWgG2KGfYXzBz8" target="_blank" rel="noopener noreferrer">
              <Button type="button" className="w-full bg-yellow-400 hover:bg-yellow-500 text-gray-900 font-bold h-12 rounded-xl">
                Membership Terms & Conditions
              </Button>
            </a>
          </form>
        </div>
      </motion.div>
    </div>
  );
}
