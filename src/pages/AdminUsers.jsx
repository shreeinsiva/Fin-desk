
import { useEffect, useState } from 'react';
import {
  getAdminUsers,
  createAdminUser,
  updateAdminUser,
  updateAdminUserStatus,
  deleteAdminUser,
} from '../api.js';

const ROLES = ['admin', 'marketing', 'finance', 'operations'];

function getUserId(user) {
  return user.id ?? user._id;
}

function getUserList(result) {
  const payload = result?.data ?? result;

  if (Array.isArray(payload)) return payload;

  return (
    payload?.users ??
    payload?.items ??
    payload?.results ??
    result?.users ??
    (Array.isArray(result?.data) ? result.data : [])
  );
}

function getPagination(result, rows, page, limit) {
  const payload = result?.data ?? result;
  const meta = Array.isArray(payload)
    ? result
    : payload?.pagination ??
      payload?.meta ??
      result?.pagination ??
      result?.meta ??
      payload;

  const total = Number(meta?.total ?? meta?.totalCount ?? rows.length);
  const currentPage = Number(meta?.page ?? page);
  const pageLimit = Number(meta?.limit ?? limit);

  return {
    total,
    page: currentPage,
    totalPages: Number(
      meta?.totalPages ?? Math.max(1, Math.ceil(total / pageLimit))
    ),
  };
}

function formatDate(value) {
  if (!value) return '—';

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleDateString();
}

const emptyForm = {
  name: '',
  email: '',
  role: 'marketing',
  password: '',
};

export default function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    totalPages: 1,
  });
  const [reloadKey, setReloadKey] = useState(0);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadUsers() {
      setLoading(true);
      setError('');

      try {
        const result = await getAdminUsers({
          page,
          limit: 10,
          search,
          role: roleFilter,
          status: statusFilter,
          signal: controller.signal,
        });

        if (!active) return;

        const rows = getUserList(result);

        setUsers(rows);
        setPagination(getPagination(result, rows, page, 10));
      } catch (err) {
        if (!active || err.name === 'AbortError') return;
        setError(err.message || 'Unable to load employees.');
      } finally {
        if (active) setLoading(false);
      }
    }

    loadUsers();

    return () => {
      active = false;
      controller.abort();
    };
  }, [page, search, roleFilter, statusFilter, reloadKey]);

  function refreshUsers() {
    setReloadKey((value) => value + 1);
  }

  function openCreateForm() {
    setEditingId(null);
    setForm(emptyForm);
    setFormError('');
    setFormOpen(true);
  }

  function openEditForm(user) {
    setEditingId(getUserId(user));
    setForm({
      name: user.name ?? '',
      email: user.email ?? '',
      role: user.role ?? 'marketing',
      password: '',
    });
    setFormError('');
    setFormOpen(true);
  }

  function closeForm() {
    if (saving) return;
    setFormOpen(false);
    setEditingId(null);
    setForm(emptyForm);
    setFormError('');
  }

  function handleFormChange(event) {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');
    setNotice('');

    const name = form.name.trim();
    const email = form.email.trim().toLowerCase();

    if (!name || !email) {
      setFormError('Name and email are required.');
      return;
    }

    if (!ROLES.includes(form.role)) {
      setFormError('Please select a valid role.');
      return;
    }

    if (!editingId && form.password.length < 12) {
      setFormError('The initial password must be at least 12 characters.');
      return;
    }

    setSaving(true);

    try {
      if (editingId) {
        await updateAdminUser(editingId, {
          name,
          email,
          role: form.role,
        });
        setNotice('Employee details updated successfully.');
      } else {
        await createAdminUser({
          name,
          email,
          role: form.role,
          password: form.password,
        });
        setNotice('Employee created successfully.');
      }

      closeForm();
      refreshUsers();
    } catch (err) {
      setFormError(err.message || 'Unable to save employee.');
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(user) {
    const id = getUserId(user);
    if (!id) return;

    const currentStatus = user.status === 'inactive' ? 'inactive' : 'active';
    const nextStatus = currentStatus === 'active' ? 'inactive' : 'active';

    const confirmed = window.confirm(
      `${nextStatus === 'inactive' ? 'Deactivate' : 'Activate'} ${user.name}?`
    );

    if (!confirmed) return;

    setError('');
    setNotice('');

    try {
      await updateAdminUserStatus(id, { status: nextStatus });
      setNotice(
        `${user.name} has been ${nextStatus === 'active' ? 'activated' : 'deactivated'}.`
      );
      refreshUsers();
    } catch (err) {
      setError(err.message || 'Unable to update employee status.');
    }
  }
  async function handleDeleteUser(user) {
  const id = getUserId(user);

  if (!id) return;

  if (user.status !== 'inactive') {
    setError('Deactivate the employee before deleting the account.');
    return;
  }

  const confirmed = window.confirm(
    `PERMANENTLY DELETE ${user.name}? This cannot be undone.`
  );

  if (!confirmed) return;

  setError('');
  setNotice('');

  try {
    await deleteAdminUser(id);

    setNotice(`${user.name} was permanently deleted.`);

    if (users.length === 1 && page > 1) {
      setPage((current) => current - 1);
    } else {
      refreshUsers();
    }
  } catch (err) {
    setError(err.message || 'Unable to delete employee.');
  }
}

  return (
    <section className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-stone-950">
            Employee Management
          </h2>
          <p className="text-sm text-stone-600">
            Add employees, manage profiles, assign roles and account status.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="rounded-lg bg-[#0e241e] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#193c31]"
        >
          + Add Employee
        </button>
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

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <input
          type="search"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
          placeholder="Search name or email..."
          className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm"
          aria-label="Search employees"
        />

        <select
          value={roleFilter}
          onChange={(event) => {
            setRoleFilter(event.target.value);
            setPage(1);
          }}
          className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm"
          aria-label="Filter by role"
        >
          <option value="all">All roles</option>
          {ROLES.map((role) => (
            <option key={role} value={role}>
              {role.charAt(0).toUpperCase() + role.slice(1)}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(event) => {
            setStatusFilter(event.target.value);
            setPage(1);
          }}
          className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm"
          aria-label="Filter by account status"
        >
          <option value="all">All account statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
            <tr>
              <th className="px-4 py-3">Employee</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Created</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-stone-100">
            {loading && (
              <tr>
                <td colSpan="5" className="px-4 py-8 text-center text-stone-500">
                  Loading employees...
                </td>
              </tr>
            )}

            {!loading && users.length === 0 && (
              <tr>
                <td colSpan="5" className="px-4 py-8 text-center text-stone-500">
                  No employees found.
                </td>
              </tr>
            )}

            {!loading && users.map((user) => {
              const status = user.status === 'inactive' ? 'inactive' : 'active';

              return (
                <tr key={getUserId(user)} className="hover:bg-stone-50">
                  <td className="px-4 py-3">
                    <p className="font-medium text-stone-900">{user.name}</p>
                    <p className="text-xs text-stone-500">{user.email}</p>
                  </td>

                  <td className="px-4 py-3 capitalize text-stone-700">
                    {user.role}
                  </td>

                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
                        status === 'active'
                          ? 'bg-emerald-50 text-emerald-800'
                          : 'bg-stone-100 text-stone-600'
                      }`}
                    >
                      {status}
                    </span>
                  </td>

                  <td className="px-4 py-3 text-stone-600">
                    {formatDate(user.createdAt)}
                  </td>

                  
<td className="px-4 py-3">
  <div className="flex justify-end gap-2">
    <button
      type="button"
      onClick={() => openEditForm(user)}
      className="rounded-md border border-stone-300 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100"
    >
      Edit
    </button>

    <button
      type="button"
      onClick={() => handleStatusChange(user)}
      className={`rounded-md border px-3 py-1.5 text-xs font-medium ${
        status === 'active'
          ? 'border-red-200 text-red-700 hover:bg-red-50'
          : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
      }`}
    >
      {status === 'active' ? 'Deactivate' : 'Activate'}
    </button>

    {status === 'inactive' && (
      <button
        type="button"
        onClick={() => handleDeleteUser(user)}
        className="rounded-md border border-red-300 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
      >
        Delete Permanently
      </button>
    )}
  </div>
</td>

</tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <p className="text-sm text-stone-500">
          {pagination.total} employee(s) found · Page {page} of {pagination.totalPages}
        </p>

        <div className="flex gap-2">
          <button
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => setPage((current) => current - 1)}
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm disabled:opacity-40"
          >
            Previous
          </button>

          <button
            type="button"
            disabled={page >= pagination.totalPages || loading}
            onClick={() => setPage((current) => current + 1)}
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>

      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeForm();
          }}
        >
          <form
            onSubmit={handleSubmit}
            role="dialog"
            aria-modal="true"
            aria-labelledby="employee-form-title"
            className="w-full max-w-lg space-y-4 rounded-xl bg-white p-6 shadow-xl"
          >
            <div>
              <h3 id="employee-form-title" className="text-lg font-semibold text-stone-950">
                {editingId ? 'Edit Employee' : 'Add Employee'}
              </h3>
              <p className="mt-1 text-sm text-stone-500">
                {editingId
                  ? 'Update employee details and assigned role.'
                  : 'Create an employee account and set its initial password.'}
              </p>
            </div>

            {formError && (
              <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                {formError}
              </p>
            )}

            <label className="block space-y-1">
              <span className="text-sm font-medium text-stone-700">Full name</span>
              <input
                name="name"
                value={form.name}
                onChange={handleFormChange}
                required
                maxLength={100}
                className="w-full rounded-lg border border-stone-300 px-3 py-2.5 text-sm"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-sm font-medium text-stone-700">Email</span>
              <input
                name="email"
                type="email"
                value={form.email}
                onChange={handleFormChange}
                required
                maxLength={254}
                className="w-full rounded-lg border border-stone-300 px-3 py-2.5 text-sm"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-sm font-medium text-stone-700">Role</span>
              <select
                name="role"
                value={form.role}
                onChange={handleFormChange}
                className="w-full rounded-lg border border-stone-300 px-3 py-2.5 text-sm"
              >
                {ROLES.map((role) => (
                  <option key={role} value={role}>
                    {role.charAt(0).toUpperCase() + role.slice(1)}
                  </option>
                ))}
              </select>
            </label>

            {!editingId && (
              <label className="block space-y-1">
                <span className="text-sm font-medium text-stone-700">
                  Initial password
                </span>
                <input
                  name="password"
                  type="password"
                  value={form.password}
                  onChange={handleFormChange}
                  required
                  minLength={12}
                  maxLength={128}
                  autoComplete="new-password"
                  className="w-full rounded-lg border border-stone-300 px-3 py-2.5 text-sm"
                />
                <span className="text-xs text-stone-500">
                  Use at least 12 characters.
                </span>
              </label>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={closeForm}
                disabled={saving}
                className="rounded-lg border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-[#0e241e] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Employee'}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
