'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Select } from '@/components/ui/Select';
import {
  checkInLocationApi,
  type CheckInLocationCreateRequest,
  type CheckInLocationResponse,
} from '@/services/attendance';
import { toast } from '@/stores/useToastStore';
import { ApiError } from '@/types/api.types';

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500 dark:focus:border-[#22D3EE]/50';

export default function CheckInLocationsPage() {
  const [locations, setLocations] = useState<CheckInLocationResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState<'all' | 'active' | 'inactive'>('all');

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<CheckInLocationResponse | null>(null);
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);

  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [latitude, setLatitude] = useState('11.5564');
  const [longitude, setLongitude] = useState('104.9282');
  const [radiusMeters, setRadiusMeters] = useState('100');
  const [description, setDescription] = useState('');
  const [isDefault, setIsDefault] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    latitude?: string;
    longitude?: string;
    radiusMeters?: string;
  }>({});

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await checkInLocationApi.list({
        limit: 200,
        is_active:
          activeFilter === 'all' ? undefined : activeFilter === 'active',
      });
      setLocations(res.data ?? []);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load check-in locations.'
      );
    } finally {
      setLoading(false);
    }
  }, [activeFilter]);

  useEffect(() => {
    reload();
  }, [reload]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return locations;
    return locations.filter(
      (loc) =>
        loc.name.toLowerCase().includes(q) ||
        (loc.address ?? '').toLowerCase().includes(q) ||
        (loc.description ?? '').toLowerCase().includes(q)
    );
  }, [locations, search]);

  const activeCount = useMemo(
    () => locations.filter((l) => l.is_active).length,
    [locations]
  );

  function openCreate() {
    setEditing(null);
    setName('');
    setAddress('');
    setLatitude('11.5564');
    setLongitude('104.9282');
    setRadiusMeters('100');
    setDescription('');
    setIsDefault(locations.length === 0);
    setIsActive(true);
    setFieldErrors({});
    setShowModal(true);
  }

  function openEdit(item: CheckInLocationResponse) {
    setEditing(item);
    setName(item.name);
    setAddress(item.address ?? '');
    setLatitude(String(item.latitude));
    setLongitude(String(item.longitude));
    setRadiusMeters(String(item.radius_meters));
    setDescription(item.description ?? '');
    setIsDefault(item.is_default);
    setIsActive(item.is_active);
    setFieldErrors({});
    setShowModal(true);
  }

  function handleUseCurrentLocation() {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      toast.error('Geolocation unavailable', 'Your browser does not support GPS.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude.toFixed(6));
        setLongitude(pos.coords.longitude.toFixed(6));
        setFieldErrors((p) => ({
          ...p,
          latitude: undefined,
          longitude: undefined,
        }));
        setLocating(false);
        toast.success('Coordinates updated', 'Captured your current GPS position.');
      },
      (err) => {
        setLocating(false);
        toast.error('Location error', err.message || 'Unable to get GPS position.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const errs: typeof fieldErrors = {};
    if (!name.trim()) errs.name = 'Required';
    const lat = Number(latitude);
    const lng = Number(longitude);
    const rad = Number(radiusMeters);
    if (Number.isNaN(lat) || lat < -90 || lat > 90) {
      errs.latitude = 'Must be -90 to 90';
    }
    if (Number.isNaN(lng) || lng < -180 || lng > 180) {
      errs.longitude = 'Must be -180 to 180';
    }
    if (!Number.isInteger(rad) || rad < 10 || rad > 50000) {
      errs.radiusMeters = 'Must be 10–50000 m';
    }
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setSaving(true);
    const payload: CheckInLocationCreateRequest = {
      name: name.trim(),
      address: address.trim() || null,
      latitude: lat,
      longitude: lng,
      radius_meters: rad,
      is_default: isDefault,
      description: description.trim() || null,
      is_active: isActive,
    };

    try {
      if (editing) {
        await checkInLocationApi.update(editing.id, payload);
        toast.success('Location updated', payload.name);
      } else {
        await checkInLocationApi.create(payload);
        toast.success('Location created', payload.name);
      }
      setShowModal(false);
      await reload();
    } catch (err) {
      toast.error(
        'Save failed',
        err instanceof ApiError ? err.message : 'Unable to save check-in location.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(item: CheckInLocationResponse) {
    try {
      await checkInLocationApi.remove(item.id);
      toast.success('Location deleted', item.name);
      await reload();
    } catch (err) {
      toast.error(
        'Delete failed',
        err instanceof ApiError ? err.message : 'Unable to delete check-in location.'
      );
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
            Check-in Locations
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Configure office GPS geofences and allowed coordinates for attendance check-ins.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/attendance/settings"
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
          >
            ← Attendance Settings
          </Link>
          <button
            type="button"
            onClick={openCreate}
            className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90"
          >
            + Add Location
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Summary */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Locations
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-slate-900 dark:text-[#F1F5F9]">
            {locations.length}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Active Geofences
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {activeCount}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 dark:border-cyan-500/15 dark:bg-[#111C35]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Default Location
          </p>
          <p className="mt-1 truncate text-sm font-semibold text-primary dark:text-[#22D3EE]">
            {locations.find((l) => l.is_default)?.name ?? 'None'}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-cyan-500/15 dark:bg-[#111C35]">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search locations by name or address..."
          className="min-w-[220px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9] dark:placeholder:text-slate-500"
        />
        <div className="w-44">
          <Select
            ariaLabel="Filter by status"
            value={activeFilter}
            onChange={(val) =>
              setActiveFilter(val as 'all' | 'active' | 'inactive')
            }
            options={[
              { value: 'all', label: 'All statuses' },
              { value: 'active', label: 'Active only' },
              { value: 'inactive', label: 'Inactive only' },
            ]}
          />
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200/80 text-left text-sm dark:divide-white/[0.08]">
            <thead className="bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:bg-[#080F1F]/60 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3.5">Location</th>
                <th className="px-5 py-3.5">Coordinates</th>
                <th className="px-5 py-3.5">Radius</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
              {loading ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-10 text-center text-xs text-slate-500 dark:text-slate-400"
                  >
                    Loading check-in locations...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-10 text-center text-xs text-slate-500 dark:text-slate-400"
                  >
                    No check-in locations found. Click &quot;+ Add Location&quot; to create one.
                  </td>
                </tr>
              ) : (
                filtered.map((loc) => (
                  <tr
                    key={loc.id}
                    className="transition hover:bg-slate-50/70 dark:hover:bg-white/[0.03]"
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-slate-900 dark:text-[#F1F5F9]">
                          {loc.name}
                        </span>
                        {loc.is_default && (
                          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]">
                            Default
                          </span>
                        )}
                      </div>
                      {loc.address && (
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {loc.address}
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-600 dark:text-slate-300">
                      <a
                        href={`https://maps.google.com/?q=${loc.latitude},${loc.longitude}`}
                        target="_blank"
                        rel="noreferrer"
                        className="hover:text-primary hover:underline dark:hover:text-[#22D3EE]"
                      >
                        {loc.latitude.toFixed(6)}, {loc.longitude.toFixed(6)}
                      </a>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {loc.radius_meters} m
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          loc.is_active
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                            : 'bg-slate-100 text-slate-600 dark:bg-white/[0.08] dark:text-slate-300'
                        }`}
                      >
                        {loc.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(loc)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.08] dark:text-slate-200 dark:hover:bg-white/[0.06]"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(loc)}
                          className="rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-600 transition hover:bg-rose-50 dark:border-rose-500/30 dark:text-rose-400 dark:hover:bg-rose-500/10"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#080F1F]/60 p-4 backdrop-blur-xs"
          onClick={() => setShowModal(false)}
        >
          <form
            noValidate
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl space-y-5 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xl dark:border-cyan-500/20 dark:bg-[#111C35]"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-white/[0.08]">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                  {editing ? 'Edit Check-in Location' : 'New Check-in Location'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Fields marked with * are required.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-white/[0.08] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-primary px-5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-primary/90 disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Location'}
                </button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <label
                  className={`block text-xs font-medium ${
                    fieldErrors.name
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Location Name *
                  {fieldErrors.name && (
                    <span className="ml-1.5 font-normal">({fieldErrors.name})</span>
                  )}
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (fieldErrors.name) {
                      setFieldErrors((p) => ({ ...p, name: undefined }));
                    }
                  }}
                  placeholder="Head Office - Phnom Penh"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Address
                  </label>
                  <button
                    type="button"
                    disabled={locating}
                    onClick={handleUseCurrentLocation}
                    className="text-xs font-semibold text-primary hover:underline disabled:opacity-60 dark:text-[#22D3EE]"
                  >
                    {locating ? 'Locating...' : 'Use My Current GPS'}
                  </button>
                </div>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Street 271, Phnom Penh"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  className={`block text-xs font-medium ${
                    fieldErrors.latitude
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Latitude *
                  {fieldErrors.latitude && (
                    <span className="ml-1.5 font-normal">({fieldErrors.latitude})</span>
                  )}
                </label>
                <input
                  type="number"
                  step="any"
                  value={latitude}
                  onChange={(e) => {
                    setLatitude(e.target.value);
                    if (fieldErrors.latitude) {
                      setFieldErrors((p) => ({ ...p, latitude: undefined }));
                    }
                  }}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  className={`block text-xs font-medium ${
                    fieldErrors.longitude
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Longitude *
                  {fieldErrors.longitude && (
                    <span className="ml-1.5 font-normal">({fieldErrors.longitude})</span>
                  )}
                </label>
                <input
                  type="number"
                  step="any"
                  value={longitude}
                  onChange={(e) => {
                    setLongitude(e.target.value);
                    if (fieldErrors.longitude) {
                      setFieldErrors((p) => ({ ...p, longitude: undefined }));
                    }
                  }}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  className={`block text-xs font-medium ${
                    fieldErrors.radiusMeters
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Radius (meters) *
                  {fieldErrors.radiusMeters && (
                    <span className="ml-1.5 font-normal">({fieldErrors.radiusMeters})</span>
                  )}
                </label>
                <input
                  type="number"
                  min={10}
                  max={50000}
                  value={radiusMeters}
                  onChange={(e) => {
                    setRadiusMeters(e.target.value);
                    if (fieldErrors.radiusMeters) {
                      setFieldErrors((p) => ({ ...p, radiusMeters: undefined }));
                    }
                  }}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Description
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional notes..."
                  className={INPUT_CLASS}
                />
              </div>

              <div className="flex flex-wrap items-center gap-5 sm:col-span-2">
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={isDefault}
                    onChange={(e) => setIsDefault(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-primary"
                  />
                  Default office location
                </label>
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-primary"
                  />
                  Active
                </label>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
