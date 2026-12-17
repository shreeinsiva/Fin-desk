import { useState } from 'react';
import Layout from '../components/Layout.jsx';
import FinanceTable from '../components/tables/FinanceTable.jsx';
import LoansTable from '../components/tables/LoansTable.jsx';
import MarketingTable from '../components/tables/MarketingTable.jsx';
import OperationsTable from '../components/tables/OperationsTable.jsx';
import AdminUsers from './AdminUsers.jsx';
import AdminPermissions from './AdminPermissions.jsx';
import AuditLogs from './AuditLogs.jsx';

const TABS = [
  {
    id: 'loans',
    label: 'Loans',
    description: 'All loan applications across live and dummy environments.',
  },
  {
    id: 'marketing',
    label: 'Marketing',
    description: 'Registered customer profiles visible to the Marketing team.',
  },
  {
    id: 'finance',
    label: 'Finance',
    description: 'Disbursement and repayment transactions with masked account numbers.',
  },
  {
    id: 'operations',
    label: 'Operations',
    description: 'Customer KYC records with masked Aadhaar and PAN identifiers.',
  },
  {
    id: 'employees',
    label: 'Employees',
    description: 'Manage employee accounts, profiles, roles and account status.',
  },
  {
  id: 'permissions',
  label: 'Permissions',
  description: 'Control Marketing, Finance and Operations module access.',
},
{
  id: 'audit',
  label: 'Audit Logs',
  description: 'Track employee, permission, loan and KYC changes.',
},
];

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState('loans');

  const currentTabMeta = TABS.find((t) => t.id === activeTab) || TABS[0];

  return (
    <Layout
      title="Admin Dashboard"
      subtitle="Unified oversight across loans, marketing, finance, KYC and employees."
    >
      <div className="mb-3 overflow-x-auto border-b border-stone-200">
        <div
          role="tablist"
          aria-label="Admin sections"
          className="flex min-w-max items-center gap-1"
        >
          {TABS.map((tab) => {
            const isSelected = activeTab === tab.id;

            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`admin-tab-${tab.id}`}
                aria-selected={isSelected}
                aria-controls={`admin-panel-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`relative shrink-0 whitespace-nowrap px-4 py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-emerald-700 ${
                  isSelected
                    ? 'font-semibold text-stone-950'
                    : 'text-stone-600 hover:text-stone-950'
                }`}
              >
                {tab.label}

                {isSelected && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-[#0e241e]"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      <p className="mb-3 text-xs text-stone-600 sm:text-sm">
        {currentTabMeta.description}
      </p>

      <div
        role="tabpanel"
        id={`admin-panel-${activeTab}`}
        aria-labelledby={`admin-tab-${activeTab}`}
      >
        {activeTab === 'loans' && <LoansTable />}
        {activeTab === 'marketing' && <MarketingTable />}
        {activeTab === 'finance' && <FinanceTable />}
        {activeTab === 'operations' && <OperationsTable />}
        {activeTab === 'employees' && <AdminUsers />}
        {activeTab === 'permissions' && <AdminPermissions />}
        {activeTab === 'audit' && <AuditLogs />}
      </div>
    </Layout>
  );
}
