'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import useAuthStore from '@/store/authStore';
import PageHeader from '@/components/layout/PageHeader';
import StatusBadge from '@/components/ui/StatusBadge';
import { showToast } from '@/components/ui/Toast';
import { Mail, Phone, ShieldCheck, Save, RotateCcw } from 'lucide-react';

// The admin session endpoint doubles as the profile resource (GET to read,
// PATCH to update). Change this path if the backend exposes it elsewhere.
const PROFILE_ENDPOINT = '/auth/me';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ProfilePage() {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);

  const [profile, setProfile] = useState(user || null);
  const [form, setForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
  });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Pull the full account record once; the cached session only holds
  // id/name/email/role, so phone and dates may be missing until this returns.
  useEffect(() => {
    let active = true;
    api
      .get(PROFILE_ENDPOINT)
      .then(({ data }) => {
        if (!active) return;
        const next = data?.user || data;
        setProfile(next);
        setForm({
          name: next?.name || '',
          email: next?.email || '',
          phone: next?.phone || '',
        });
      })
      .catch(() => {
        // Keep the cached profile; the form is already populated from it.
      });
    return () => {
      active = false;
    };
  }, []);

  const update = (field) => (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const resetForm = () => {
    setForm({
      name: profile?.name || '',
      email: profile?.email || '',
      phone: profile?.phone || '',
    });
    setFormError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    const name = form.name.trim();
    const email = form.email.trim();

    if (!name) return setFormError('Name is required.');
    if (!email) return setFormError('Email is required.');
    if (!EMAIL_PATTERN.test(email)) return setFormError('Enter a valid email address.');

    setSaving(true);
    try {
      const { data } = await api.patch(PROFILE_ENDPOINT, { name, email, phone: form.phone.trim() });
      const updated = data?.user || data;
      const merged = { ...profile, ...updated, name, email, phone: form.phone.trim() };

      setProfile(merged);
      setUser({ ...user, ...merged });
      setForm({ name: merged.name || '', email: merged.email || '', phone: merged.phone || '' });
      showToast(data?.message || 'Profile updated successfully', 'success');
    } catch (err) {
      const message = err.response?.data?.message || err.message || 'Failed to update profile';
      setFormError(message);
      showToast(message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const initials =
    (profile?.name || profile?.email || 'A')
      .split(/[\s@.]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('') || 'A';

  const dirty =
    form.name !== (profile?.name || '') ||
    form.email !== (profile?.email || '') ||
    form.phone !== (profile?.phone || '');

  return (
    <div className="space-y-6">
      <PageHeader
        title="Profile"
        description="Your admin account details. Update your name, email or phone number."
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[320px_1fr]">
        {/* Summary card */}
        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-md">
          <div className="flex flex-col items-center text-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#002f34] shadow-sm">
              <span className="text-2xl font-black text-[#ffce32] tracking-tight">{initials}</span>
            </div>
            <h2 className="mt-3 text-lg font-black text-[#002f34] tracking-tight">
              {profile?.name || 'Admin'}
            </h2>
            <div className="mt-1">
              <StatusBadge status={profile?.role || 'admin'} />
            </div>
          </div>

          <div className="mt-5 space-y-3 border-t border-gray-100 pt-4 text-sm">
            <div className="flex items-center gap-2 text-gray-600">
              <Mail className="h-4 w-4 shrink-0 text-gray-400" />
              <span className="break-all">{profile?.email || '—'}</span>
            </div>
            <div className="flex items-center gap-2 text-gray-600">
              <Phone className="h-4 w-4 shrink-0 text-gray-400" />
              <span>{profile?.phone || 'No phone added'}</span>
            </div>
            <div className="flex items-center gap-2 text-gray-600">
              <ShieldCheck className="h-4 w-4 shrink-0 text-gray-400" />
              <span className="capitalize">{profile?.status || 'Active'} account</span>
            </div>
          </div>
        </div>

        {/* Edit form */}
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-gray-200 bg-white p-4 shadow-md sm:p-5"
        >
          <h2 className="text-sm font-black text-[#002f34] tracking-tight">Edit profile</h2>
          <p className="mt-0.5 text-xs font-medium text-gray-500">
            Your email is used to sign in to the admin panel.
          </p>

          {formError ? (
            <p
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700"
            >
              {formError}
            </p>
          ) : null}

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block sm:col-span-2">
              <span className="mb-1 block text-xs font-bold text-gray-600">Full name</span>
              <input
                type="text"
                value={form.name}
                onChange={update('name')}
                autoComplete="name"
                placeholder="Admin name"
                className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 outline-none transition focus:border-[#002f34] focus:ring-2 focus:ring-[#002f34]/15"
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-bold text-gray-600">Email address</span>
              <input
                type="email"
                value={form.email}
                onChange={update('email')}
                autoComplete="email"
                placeholder="admin@example.com"
                className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 outline-none transition focus:border-[#002f34] focus:ring-2 focus:ring-[#002f34]/15"
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-bold text-gray-600">Phone number</span>
              <input
                type="tel"
                value={form.phone}
                onChange={update('phone')}
                autoComplete="tel"
                placeholder="+92 300 0000000"
                className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 outline-none transition focus:border-[#002f34] focus:ring-2 focus:ring-[#002f34]/15"
              />
            </label>
          </div>

          <div className="mt-5 flex flex-col-reverse gap-2 border-t border-gray-100 pt-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={resetForm}
              disabled={!dirty || saving}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-bold text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
            <button
              type="submit"
              disabled={!dirty || saving}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#002f34] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#003d44] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : 'Save changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
