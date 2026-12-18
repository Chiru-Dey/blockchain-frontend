import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ShieldCheck, QrCode, Lock } from "lucide-react";

export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100 flex flex-col">
      {/* Header */}
      <header className="p-6 flex justify-between items-center max-w-6xl mx-auto w-full">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-6 w-6 text-emerald-600" />
          <span className="font-bold text-xl text-slate-900">ChainVerify</span>
        </div>
        <div className="flex gap-4">
          <Button variant="ghost" asChild>
            <Link href="/login">Login</Link>
          </Button>
          <Button asChild>
            <Link href="/register">Get Started</Link>
          </Button>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-4xl text-center space-y-8">
          <h1 className="text-5xl md:text-6xl font-bold tracking-tight text-slate-900">
            Tamper-Evident <br />
            <span className="text-emerald-600">Supply Chain Verification</span>
          </h1>
          <p className="text-xl text-slate-600 max-w-2xl mx-auto">
            Anchor your product data to the Ethereum blockchain. If a hacker
            alters your database, the blockchain proves it instantly.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center pt-4">
            <Button
              size="lg"
              asChild
              className="bg-emerald-600 hover:bg-emerald-700">
              <Link href="/register">Start Verifying Products</Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link href="/dashboard">View Demo Dashboard</Link>
            </Button>
          </div>

          {/* Feature Grid */}
          <div className="grid md:grid-cols-3 gap-8 pt-16 text-left">
            <div className="space-y-3">
              <div className="h-10 w-10 rounded-lg bg-emerald-100 flex items-center justify-center">
                <Lock className="h-5 w-5 text-emerald-600" />
              </div>
              <h3 className="font-bold text-lg">Immutable Proof</h3>
              <p className="text-slate-600 text-sm">
                SHA-256 hashes anchored on Ethereum Sepolia. Mathematically
                impossible to forge.
              </p>
            </div>
            <div className="space-y-3">
              <div className="h-10 w-10 rounded-lg bg-blue-100 flex items-center justify-center">
                <QrCode className="h-5 w-5 text-blue-600" />
              </div>
              <h3 className="font-bold text-lg">Instant Consumer Verify</h3>
              <p className="text-slate-600 text-sm">
                Customers scan a QR code to instantly verify authenticity
                without logging in.
              </p>
            </div>
            <div className="space-y-3">
              <div className="h-10 w-10 rounded-lg bg-amber-100 flex items-center justify-center">
                <ShieldCheck className="h-5 w-5 text-amber-600" />
              </div>
              <h3 className="font-bold text-lg">Fraud Detection</h3>
              <p className="text-slate-600 text-sm">
                Automatically flags cloned QR codes, premature scans, and
                impossible geo-jumps.
              </p>
            </div>
          </div>
        </div>
      </main>

      <footer className="p-6 text-center text-sm text-slate-500">
        Built with Next.js, FastAPI, and Ethereum Sepolia.
      </footer>
    </div>
  );
}
