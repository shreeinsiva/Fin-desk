import Layout from '../components/Layout.jsx';
import FinanceTable from '../components/tables/FinanceTable.jsx';

export default function FinancePage() {
  return (
    <Layout
      title="Finance Transactions"
      subtitle="Ledger of customer transactions with masked bank account details."
    >
      <FinanceTable />
    </Layout>
  );
}
