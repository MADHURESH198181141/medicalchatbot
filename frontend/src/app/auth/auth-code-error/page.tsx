"use client";
import { AlertCircle, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import Link from "next/link";
import { useEffect, useState } from "react";

export default function AuthErrorPage() {
    // Optional: Check if the URL has a weird hash (like in your screenshot)
    // If there is a hash with 'access_token', it actually worked, just via the wrong flow.
    const [actuallyWorked, setActuallyWorked] = useState(false);

    useEffect(() => {
        if (window.location.hash.includes("access_token")) {
            setActuallyWorked(true);
        }
    }, []);

    if (actuallyWorked) {
        return (
            <div className="flex h-screen items-center justify-center bg-slate-50">
                <Card className="w-full max-w-md p-8 text-center space-y-6 shadow-xl border-green-200 bg-green-50">
                    <div className="mx-auto bg-green-100 w-16 h-16 rounded-full flex items-center justify-center">
                        <ArrowRight className="text-green-600 w-8 h-8" />
                    </div>
                    <h1 className="text-2xl font-bold text-green-800">Actually... You are Logged In!</h1>
                    <p className="text-green-700">
                        The system got a bit confused, but your verification worked perfectly.
                    </p>
                    <Link href="/">
                        <Button className="w-full bg-green-600 hover:bg-green-700">Go to Chat</Button>
                    </Link>
                </Card>
            </div>
        );
    }

    return (
        <div className="flex h-screen items-center justify-center bg-slate-50">
            <Card className="w-full max-w-md p-8 text-center space-y-6 shadow-xl">
                <div className="mx-auto bg-red-100 w-16 h-16 rounded-full flex items-center justify-center">
                    <AlertCircle className="text-red-600 w-8 h-8" />
                </div>

                <h1 className="text-2xl font-bold text-slate-800">Verification Link Expired</h1>

                <p className="text-slate-500">
                    This link is invalid or has already been used.
                    <br />
                    Please try logging in again.
                </p>

                <Link href="/login">
                    <Button className="w-full bg-blue-600 hover:bg-blue-700">
                        Back to Login
                    </Button>
                </Link>
            </Card>
        </div>
    );
}
