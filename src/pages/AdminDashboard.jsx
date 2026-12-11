import { useState } from 'react';
import Layout from '../components/Layout.jsx';
import FinanceTable from '../components/tables/FinanceTable.jsx';
import LoansTable from '../components/tables/LoansTable.jsx';
import MarketingTable from '../components/tables/MarketingTable.jsx';
import OperationsTable from '../components/tables/OperationsTable.jsx';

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
];

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState('loans');

  const currentTabMeta = TABS.find((t) => t.id === activeTab) || TABS[0];

  return (
    <Layout
      title="Admin Dashboard"
      subtitle="Unified oversight across loans, marketing, finance, and KYC operations."
    >
      <div className="mb-3 border-b border-stone-200 overflow-x-auto">
        <div
          role="tablist"
          aria-label="Admin sections"
          className="flex items-center gap-1 min-w-max"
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
                className={`relative px-4 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-emerald-700 ${
                  isSelected
                    ? 'text-stone-950 font-semibold'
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

      <p className="mb-3 text-xs sm:text-sm text-stone-600">{currentTabMeta.description}</p>

      <div
        role="tabpanel"
        id={`admin-panel-${activeTab}`}
        aria-labelledby={`admin-tab-${activeTab}`}
      >
        {activeTab === 'loans' && <LoansTable />}
        {activeTab === 'marketing' && <MarketingTable />}
        {activeTab === 'finance' && <FinanceTable />}
        {activeTab === 'operations' && <OperationsTable />}
      </div>
    </Layout>
  );
}
