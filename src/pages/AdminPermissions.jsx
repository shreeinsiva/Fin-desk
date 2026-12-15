
import { useEffect, useState } from 'react';
import {
  getAdminRolePermissions,
  updateAdminRolePermission,
} from '../api.js';

const ROLE_LABELS = {
  marketing: 'Marketing',
  finance: 'Finance',
  operations: 'Operations',
};

export default function AdminPermissions() {
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingRole, setSavingRole] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;

    async function loadPermissions() {
      try {
        const result = await getAdminRolePermissions();

        if (active) {
          setPermissions(
            Array.isArray(result?.data) ? result.data : []
          );
        }
      } catch (err) {
        if (active) {
          setError(err.message || 'Unable to load permissions.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadPermissions();

    return () => {
      active = false;
    };
  }, []);

  function changePermission(role, enabled) {
    setPermissions((current) =>
      current.map((item) =>
        item.role === role ? { ...item, enabled } : item
      )
    );

    setNotice('');
    setError('');
  }

  async function savePermission(item) {
    setSavingRole(item.role);
    setError('');
    setNotice('');

    try {
      const result = await updateAdminRolePermission(
        item.role,
        { enabled: item.enabled }
      );

      setNotice(
        `${ROLE_LABELS[item.role]} module access ${item.enabled ? 'enabled' : 'disabled'}.`
      );
    } catch (err) {
      setError(err.message || 'Unable to update permissions.');

      // Reload the original saved settings after a failed save.
      try {
        const result = await getAdminRolePermissions();
        setPermissions(
          Array.isArray(result?.data) ? result.data : []
        );
      } catch {
        // Keep the original error visible.
      }
    } finally {
      setSavingRole('');
    }
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-stone-950">
          Role & Permission Management
        </h2>
        <p className="mt-1 text-sm text-stone-600">
          Control business-module access for each employee role.
        </p>
      </div>

      {notice && (
        <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
          {notice}
        </p>
      )}

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="rounded-xl border border-stone-200 bg-white">
        <div className="border-b border-stone-200 px-4 py-3">
          <h3 className="font-semibold text-stone-900">
            Module access
          </h3>
        </div>

        {loading ? (
          <p className="p-6 text-sm text-stone-500">
            Loading permissions...
          </p>
        ) : permissions.length === 0 ? (
          <p className="p-6 text-sm text-stone-500">
            No permission settings found.
          </p>
        ) : (
          <div className="divide-y divide-stone-100">
            {permissions.map((item) => (
              <div
                key={item.role}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-medium text-stone-900">
                    {ROLE_LABELS[item.role]}
                  </p>
                  <p className="text-sm text-stone-500">
                    Module: {ROLE_LABELS[item.module]}
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-2 text-sm text-stone-700">
                    <input
                      type="checkbox"
                      checked={item.enabled}
                      disabled={savingRole === item.role}
                      onChange={(event) =>
                        changePermission(item.role, event.target.checked)
                      }
                      className="h-4 w-4 accent-emerald-800"
                    />
                    {item.enabled ? 'Access enabled' : 'Access disabled'}
                  </label>

                  <button
                    type="button"
                    disabled={savingRole === item.role}
                    onClick={() => savePermission(item)}
                    className="rounded-lg bg-[#0e241e] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    {savingRole === item.role ? 'Saving...' : 'Save'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-lg border border-stone-200 bg-stone-50 p-4 text-sm text-stone-600">
        <p className="font-semibold text-stone-800">Admin protection</p>
        <p className="mt-1">
          Admin always retains full access. Admin permissions cannot be
          disabled from this screen.
        </p>
      </div>
    </section>
  );
}
