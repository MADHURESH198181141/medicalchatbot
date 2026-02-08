"use client";
import { useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Mail, CheckCircle } from "lucide-react";
import Link from "next/link";

export default function Signup() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false); // New state for Success Screen
  const [errorMsg, setErrorMsg] = useState("");

  const handleSignup = async () => {
    setLoading(true);
    setErrorMsg("");

    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        // This tells Supabase where to send them after they click the link
        emailRedirectTo: `${location.origin}/auth/callback`,
      },
    });

    if (error) {
      setErrorMsg(error.message);
      setLoading(false);
    } else {
      // Show Success Screen instead of redirecting
      setSuccess(true);
      setLoading(false);
    }
  };

  // 1. SUCCESS SCREEN (After clicking Sign Up)
  if (success) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50">
        <div className="w-full max-w-sm bg-white p-8 rounded-xl shadow-lg text-center space-y-4">
          <div className="mx-auto bg-green-100 w-16 h-16 rounded-full flex items-center justify-center">
            <Mail className="text-green-600 w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold text-slate-800">Check your inbox</h1>
          <p className="text-slate-500 text-sm">
            We sent a verification link to <strong>{email}</strong>.
            <br />
            Please click the link to activate your account.
          </p>
          <div className="pt-4">
            <Link href="/login">
              <Button variant="outline" className="w-full">Back to Login</Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // 2. SIGNUP FORM
  return (
    <div className="flex h-screen items-center justify-center bg-slate-50">
      <div className="w-full max-w-sm bg-white p-6 rounded-xl shadow-lg space-y-4">
        <h1 className="text-2xl font-bold text-center">Create Account</h1>

        {errorMsg && (
          <div className="bg-red-50 text-red-600 p-3 rounded text-sm text-center">
            {errorMsg}
          </div>
        )}

        <Input
          placeholder="Email"
          type="email"
          onChange={(e) => setEmail(e.target.value)}
        />
        <Input
          type="password"
          placeholder="Password"
          onChange={(e) => setPassword(e.target.value)}
        />

        <Button
          className="w-full bg-teal-600 hover:bg-teal-700"
          onClick={handleSignup}
          disabled={loading}
        >
          {loading ? "Sending Email..." : "Sign Up"}
        </Button>

        <div className="text-center text-sm">
          Already verified? <Link href="/login" className="text-blue-600 underline">Log in</Link>
        </div>
      </div>
    </div>
  );
}