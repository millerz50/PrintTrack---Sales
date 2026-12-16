'use client';

import React, { useState } from 'react';
import { Share2, Send, Copy, Check, CheckCircle2, UserPlus, Link2, AlertCircle } from 'lucide-react';
import { CompanyInfo } from '@/services/storage';
import { submitPublicReferralAction } from '@/app/actions/referrals';

interface ReferralProgramSectionProps {
  company: CompanyInfo;
}

export function ReferralProgramSection({ company }: ReferralProgramSectionProps) {
  const [mode, setMode] = useState<'submit' | 'link'>('submit');

  // Refer someone directly
  const [referrerName, setReferrerName] = useState('');
  const [referrerPhone, setReferrerPhone] = useState('');
  const [referredName, setReferredName] = useState('');
  const [referredPhone, setReferredPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedRef, setSubmittedRef] = useState<{
    referrerName: string;
    referredName: string;
  } | null>(null);

  // Share personal link
  const [linkName, setLinkName] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  const slug = linkName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://www.mibs.co.zw';
  const generatedLink = slug ? `${origin}/quote?ref=${encodeURIComponent(slug)}` : '';

  const whatsappPhone = company.phone?.split('/')[0]?.replace(/[^0-9]/g, '') || '263777923262';

  const handleSubmitReferral = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!referrerName.trim() || !referredName.trim() || !referredPhone.trim()) {
      setErrorMsg('Please fill in your name, your contact’s name, and their phone number.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await submitPublicReferralAction({
        referrerName: referrerName.trim(),
        referrerPhone: referrerPhone.trim() || undefined,
        referredName: referredName.trim(),
        referredPhone: referredPhone.trim(),
        notes: notes.trim() || undefined,
      });

      if (!res.success) {
        setErrorMsg(res.error || 'Could not submit referral. Please try again.');
        return;
      }

      setSubmittedRef({
        referrerName: referrerName.trim(),
        referredName: referredName.trim(),
      });
      setReferredName('');
      setReferredPhone('');
      setNotes('');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Submission failed. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyLink = () => {
    if (!generatedLink || typeof navigator === 'undefined') return;
    navigator.clipboard.writeText(generatedLink);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  return (
    <section id="refer" className="py-16 bg-slate-50 border-t border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left: Straightforward Explanation */}
          <div className="lg:col-span-5 space-y-4 text-left">
            <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-700">
              Client Referrals
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight">
              Know Someone Who Needs Printing or Binding?
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Refer a school, business, church, or friend to {company.name}. Send us their contact directly or share your personal referral link so our team knows you sent them.
            </p>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5 text-xs text-slate-600">
              <div className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 font-bold flex items-center justify-center shrink-0 text-[11px]">
                  1
                </span>
                <span>Submit their name &amp; number here, or share your referral link.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 font-bold flex items-center justify-center shrink-0 text-[11px]">
                  2
                </span>
                <span>Our Mount Darwin desk contacts them with pricing and handles the print job.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 font-bold flex items-center justify-center shrink-0 text-[11px]">
                  3
                </span>
                <span>Your referral is recorded against the quote and receipt in our register.</span>
              </div>
            </div>
          </div>

          {/* Right: Simple Tabbed Card */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="grid grid-cols-2 border-b border-slate-200 bg-slate-50/70">
              <button
                type="button"
                onClick={() => setMode('submit')}
                className={`py-3.5 px-4 text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                  mode === 'submit'
                    ? 'bg-white text-slate-950 border-b-2 border-emerald-600'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <UserPlus className="w-4 h-4 text-emerald-600" />
                <span>Refer Someone Now</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('link')}
                className={`py-3.5 px-4 text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                  mode === 'link'
                    ? 'bg-white text-slate-950 border-b-2 border-emerald-600'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Link2 className="w-4 h-4 text-emerald-600" />
                <span>Share Your Link</span>
              </button>
            </div>

            {mode === 'submit' ? (
              submittedRef ? (
                <div className="p-6 sm:p-8 text-center space-y-4">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-lg font-bold text-slate-950">Referral Recorded</h3>
                    <p className="text-xs text-slate-600 max-w-md mx-auto">
                      Thank you, <span className="font-semibold text-slate-900">{submittedRef.referrerName}</span>. We have logged <span className="font-semibold text-slate-900">{submittedRef.referredName}</span> in our referral register and will reach out promptly.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                    <a
                      href={`https://wa.me/${whatsappPhone}?text=${encodeURIComponent(
                        `Hello ${company.name}, I just referred ${submittedRef.referredName} on your website. My name is ${submittedRef.referrerName}.`
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl transition flex items-center gap-1.5"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Notify on WhatsApp</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => setSubmittedRef(null)}
                      className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-xl transition cursor-pointer"
                    >
                      Refer Another Client
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmitReferral} className="p-5 sm:p-6 space-y-4 text-left">
                  {errorMsg && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Your Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={referrerName}
                        onChange={(e) => setReferrerName(e.target.value)}
                        placeholder="e.g. Tatenda Moyo"
                        className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Your Phone / WhatsApp
                      </label>
                      <input
                        type="text"
                        value={referrerPhone}
                        onChange={(e) => setReferrerPhone(e.target.value)}
                        placeholder="+263 77 ..."
                        className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Person / School / Business Referred *
                      </label>
                      <input
                        type="text"
                        required
                        value={referredName}
                        onChange={(e) => setReferredName(e.target.value)}
                        placeholder="e.g. St. Albert’s High School"
                        className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Their Phone / WhatsApp *
                      </label>
                      <input
                        type="text"
                        required
                        value={referredPhone}
                        onChange={(e) => setReferredPhone(e.target.value)}
                        placeholder="+263 77 ..."
                        className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      What Printing or Design Do They Need? (Optional)
                    </label>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="e.g. 100 syllabus modules, t-shirts, or banner"
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-3 px-4 bg-[#0A2240] hover:bg-slate-900 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Send className="w-4 h-4 text-emerald-400" />
                    <span>{isSubmitting ? 'Saving Referral...' : 'Submit Referral'}</span>
                  </button>
                </form>
              )
            ) : (
              <div className="p-5 sm:p-6 space-y-4 text-left">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Enter Your Name to Create Your Referral Link
                  </label>
                  <input
                    type="text"
                    value={linkName}
                    onChange={(e) => setLinkName(e.target.value)}
                    placeholder="e.g. Tatenda Moyo"
                    className="w-full px-3 py-2.5 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                {generatedLink ? (
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Your Shareable Quote Link
                    </p>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        value={generatedLink}
                        className="flex-1 px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg text-slate-800"
                      />
                      <button
                        type="button"
                        onClick={handleCopyLink}
                        className="px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition flex items-center gap-1.5 cursor-pointer shrink-0"
                      >
                        {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedLink ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(
                        `Need printing, binding, or t-shirts in Mount Darwin? Request a quote from ${company.name} using my referral link: ${generatedLink}`
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition flex items-center justify-center gap-2"
                    >
                      <Share2 className="w-4 h-4" />
                      <span>Share Link on WhatsApp</span>
                    </a>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-4">
                    Type your name above to get a link you can send to friends or institutions. Any quote submitted through your link is automatically credited to you.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
